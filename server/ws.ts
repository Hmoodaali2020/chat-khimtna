import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import { canViewUserReports, getUserWithPermissions, verifyTokenToUser } from './auth.ts';
import { db } from './db.ts';

interface ConnectedClient {
  ws: WebSocket;
  userId: number | null;
  username: string;
  displayName: string;
  isSiteOwner: number;
  roomId: number | null;
}

const clients = new Set<ConnectedClient>();
const recentJoinAnnounce = new Map<string, number>();

export function getOnlineUserIds(): number[] {
  const ids = new Set<number>();
  for (const c of clients) {
    if (c.userId) ids.add(c.userId);
  }
  return Array.from(ids);
}

export function getUserActiveRoomIds(userId: number): number[] {
  const rooms = new Set<number>();
  for (const c of clients) {
    if (c.userId === userId && c.roomId) rooms.add(c.roomId);
  }
  return Array.from(rooms);
}

export function getRoomOnlineCount(roomId: number): number {
  const ids = new Set<number>();
  for (const c of clients) {
    if (c.userId && c.roomId === roomId) ids.add(c.userId);
  }
  return ids.size;
}

export interface OnlineRoomMemberPayload {
  id: number;
  public_id: number;
  username: string;
  display_name: string;
  avatar_url: string;
  has_diamond_frame: number;
  active_profile_frame: string;
  active_flag_code: string;
  profile_tier: string;
  is_site_owner: number;
  role_name: string;
  role_color: string;
  role_sort_order: number;
  role_badge_label: string;
  role_distinct_style: string;
  is_room_owner: number;
  room_permissions: string[];
  room_mod_rank_name: string | null;
  room_mod_rank_color: string | null;
  room_mod_expires_at: number | null;
  role_permissions: string[];
  reports_count?: number;
}

export interface VoiceBroadcastSnapshot {
  is_enabled: number;
  is_live: number;
  broadcaster_user_id: number | null;
  broadcaster_name: string | null;
  broadcaster_avatar: string | null;
  broadcaster_is_owner: number;
  title: string;
  mime_type: string;
  started_at: number | null;
  listeners_count: number;
}

const MAX_AUDIO_CHUNK_CHARS = 180_000; // ~135KB base64 audio packet guard
let broadcasterDisconnectTimer: ReturnType<typeof setTimeout> | null = null;
let lastBroadcastHeaderChunk: { mimeType: string; data: string; broadcasterId: number; startedAt: number } | null = null;

export function isAuthorizedBroadcaster(userId: number, isSiteOwner: boolean): boolean {
  if (isSiteOwner) return true;
  const row = db.prepare(`SELECT 1 FROM VoiceBroadcasters WHERE user_id = ?`).get(userId);
  return Boolean(row);
}

export function getVoiceBroadcastSnapshot(): VoiceBroadcastSnapshot {
  const row = db
    .prepare(
      `SELECT vbs.is_enabled, vbs.is_live, vbs.broadcaster_user_id, vbs.title, vbs.mime_type, vbs.started_at,
              p.display_name as broadcaster_name, p.avatar_url as broadcaster_avatar,
              COALESCE(u.is_site_owner, 0) as broadcaster_is_owner
       FROM VoiceBroadcastState vbs
       LEFT JOIN Users u ON u.id = vbs.broadcaster_user_id
       LEFT JOIN Profiles p ON p.user_id = vbs.broadcaster_user_id
       WHERE vbs.id = 1`
    )
    .get() as Omit<VoiceBroadcastSnapshot, 'listeners_count'> | undefined;
  let listenersCount = 0;
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) listenersCount++;
  }
  return (
    row
      ? { ...row, listeners_count: listenersCount }
      : {
          is_enabled: 1,
          is_live: 0,
          broadcaster_user_id: null,
          broadcaster_name: null,
          broadcaster_avatar: null,
          broadcaster_is_owner: 0,
          title: '',
          mime_type: 'audio/webm;codecs=opus',
          started_at: null,
          listeners_count: listenersCount,
        }
  );
}

export function stopVoiceBroadcast(reason = 'انتهى البث الصوتي المباشر'): void {
  if (broadcasterDisconnectTimer) {
    clearTimeout(broadcasterDisconnectTimer);
    broadcasterDisconnectTimer = null;
  }
  lastBroadcastHeaderChunk = null;
  db.prepare(
    `UPDATE VoiceBroadcastState SET is_live = 0, broadcaster_user_id = NULL, started_at = NULL, updated_at = ? WHERE id = 1`
  ).run(Date.now());
  broadcastAll('broadcast:state', { ...getVoiceBroadcastSnapshot(), reason });
}

export function getRoomOnlineUsers(roomId: number, includeReports = false): OnlineRoomMemberPayload[] {
  const seen = new Set<number>();
  const now = Date.now();
  const roomOwnerRow = db.prepare(`SELECT owner_id FROM Rooms WHERE id = ?`).get(roomId) as { owner_id: number | null } | undefined;
  const roomOwnerId = roomOwnerRow?.owner_id || null;
  const list: OnlineRoomMemberPayload[] = [];
  for (const c of clients) {
    if (c.roomId === roomId && c.userId && !seen.has(c.userId)) {
      seen.add(c.userId);
      const row = db
        .prepare(
          `SELECT u.id, COALESCE(u.public_id, u.id) as public_id, u.username, u.is_site_owner,
                  p.display_name, p.avatar_url, p.has_diamond_frame, p.active_profile_frame, p.active_flag_code, p.profile_tier, p.privacy_show_online,
            (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
            (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color,
            (SELECT r.sort_order FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_sort_order,
            (SELECT COALESCE(r.badge_label, '') FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_badge_label,
            (SELECT COALESCE(r.distinct_style, 'gold') FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_distinct_style,
            (SELECT COUNT(*) FROM Reports rep WHERE rep.target_user_id = u.id) as reports_count
           FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`
        )
        .get(c.userId) as
        | {
            id: number;
            public_id: number;
            username: string;
            is_site_owner: number;
            display_name: string;
            avatar_url: string;
            has_diamond_frame: number;
            active_profile_frame: string | null;
            active_flag_code: string | null;
            profile_tier: string | null;
            privacy_show_online: number;
            role_name: string | null;
            role_color: string | null;
            role_sort_order: number | null;
            role_badge_label: string | null;
            role_distinct_style: string | null;
            reports_count: number;
          }
        | undefined;
      if (row && row.privacy_show_online !== 0) {
        const roomMod = db
          .prepare(
            `SELECT permissions_json, rank_name, rank_color, expires_at
             FROM RoomModerators
             WHERE room_id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > ?)`
          )
          .get(roomId, row.id, now) as
          | {
              permissions_json: string;
              rank_name: string | null;
              rank_color: string | null;
              expires_at: number | null;
            }
          | undefined;
        let roomPermissions: string[] = [];
        if (roomMod?.permissions_json) {
          try {
            const parsed = JSON.parse(roomMod.permissions_json);
            if (Array.isArray(parsed)) roomPermissions = parsed.map(String);
          } catch {
            roomPermissions = [];
          }
        }
        const rolePermsRows = db
          .prepare(
            `SELECT DISTINCT rp.permission_key
             FROM RolePermissions rp
             INNER JOIN UserRoles ur ON ur.role_id = rp.role_id
             WHERE ur.user_id = ?`
          )
          .all(row.id) as Array<{ permission_key: string }>;

        const memberPayload: OnlineRoomMemberPayload = {
          id: row.id,
          public_id: row.public_id,
          username: row.username,
          display_name: row.display_name,
          avatar_url: row.avatar_url,
          has_diamond_frame: row.has_diamond_frame || 0,
          active_profile_frame: row.active_profile_frame || '',
          active_flag_code: row.active_flag_code || '',
          profile_tier: row.profile_tier || 'none',
          is_site_owner: row.is_site_owner || 0,
          role_name: row.role_name || 'عضو عادي',
          role_color: row.role_color || '#D9C3A3',
          role_sort_order: row.is_site_owner === 1 ? -1 : (row.role_sort_order ?? 9999),
          role_badge_label: row.role_badge_label || '',
          role_distinct_style: row.role_distinct_style || 'gold',
          is_room_owner: roomOwnerId === row.id ? 1 : 0,
          room_permissions: roomPermissions,
          room_mod_rank_name: roomMod?.rank_name || null,
          room_mod_rank_color: roomMod?.rank_color || null,
          room_mod_expires_at: roomMod?.expires_at ?? null,
          role_permissions: rolePermsRows.map((p) => p.permission_key),
        };
        if (includeReports) {
          memberPayload.reports_count = Number(row.reports_count || 0);
        }
        list.push(memberPayload);
      }
    }
  }
  // Sort strictly from highest rank to lowest; Site Owner is ALWAYS pinned at index 0
  list.sort((a, b) => {
    if (a.is_site_owner !== b.is_site_owner) return b.is_site_owner - a.is_site_owner;
    if (a.role_sort_order !== b.role_sort_order) return a.role_sort_order - b.role_sort_order;
    if (a.is_room_owner !== b.is_room_owner) return b.is_room_owner - a.is_room_owner;
    const aIsMod = a.room_permissions.length > 0 ? 1 : 0;
    const bIsMod = b.room_permissions.length > 0 ? 1 : 0;
    if (aIsMod !== bIsMod) return bIsMod - aIsMod;
    return a.display_name.localeCompare(b.display_name, 'ar');
  });
  return list;
}

export function broadcastAll(event: string, payload: unknown): void {
  const data = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(data);
    }
  }
}

export function broadcastRoom(roomId: number, event: string, payload: unknown): void {
  const data = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c.roomId === roomId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(data);
    }
  }
}

export function sendToUser(userId: number, event: string, payload: unknown): void {
  const data = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(data);
    }
  }
}

export function emitRoomSystemMessage(roomId: number, content: string, effectKey: string, frameCss?: string | null) {
  const now = Date.now();
  const info = db
    .prepare(
      `INSERT INTO Messages (room_id, user_id, content, message_type, effect_key, frame_css, created_at)
       VALUES (?, NULL, ?, 'system', ?, ?, ?)`
    )
    .run(roomId, content, effectKey, frameCss || null, now);
  const msgObj = {
    id: Number(info.lastInsertRowid),
    room_id: roomId,
    user_id: null,
    content,
    message_type: 'system',
    effect_key: effectKey,
    frame_css: frameCss || null,
    is_pinned: 0,
    is_edited: 0,
    created_at: now,
  };
  broadcastRoom(roomId, 'message:new', msgObj);
  return msgObj;
}

function hasOtherSocketInRoom(userId: number, roomId: number, excludeClient: ConnectedClient): boolean {
  for (const c of clients) {
    if (c !== excludeClient && c.userId === userId && c.roomId === roomId) {
      return true;
    }
  }
  return false;
}

export function broadcastRoomPresence(roomId: number): void {
  const withReports = getRoomOnlineUsers(roomId, true);
  const withoutReports = withReports.map(({ reports_count: _omit, ...rest }) => rest);
  const staffPayload = JSON.stringify({ event: 'room:presence', payload: { roomId, users: withReports } });
  const publicPayload = JSON.stringify({ event: 'room:presence', payload: { roomId, users: withoutReports } });
  for (const c of clients) {
    if (c.roomId !== roomId || c.ws.readyState !== WebSocket.OPEN) continue;
    const viewer = c.userId ? getUserWithPermissions(c.userId) : null;
    c.ws.send(canViewUserReports(viewer, roomId) ? staffPayload : publicPayload);
  }
}

function announceRoomLeave(client: ConnectedClient, prevRoom: number) {
  broadcastRoomPresence(prevRoom);
  if (!client.userId) return;
  if (hasOtherSocketInRoom(client.userId, prevRoom, client)) return;
  const prof = db
    .prepare(`SELECT p.display_name, p.privacy_show_online FROM Profiles p WHERE p.user_id = ?`)
    .get(client.userId) as { display_name: string; privacy_show_online: number } | undefined;
  if (!prof || prof.privacy_show_online === 0) return;

  emitRoomSystemMessage(prevRoom, `🚪 غادر ${prof.display_name} الغرفة`, 'leave_event');
  broadcastRoom(prevRoom, 'room:sound_event', {
    kind: 'leave',
    roomId: prevRoom,
    userId: client.userId,
    displayName: prof.display_name,
  });
}

function announceRoomJoin(client: ConnectedClient, roomId: number) {
  broadcastRoomPresence(roomId);
  if (!client.userId) return;

  const dedupKey = `${client.userId}:${roomId}`;
  const lastAt = recentJoinAnnounce.get(dedupKey) || 0;
  const now = Date.now();
  if (now - lastAt < 8000) return;
  recentJoinAnnounce.set(dedupKey, now);

  const userRow = db
    .prepare(
      `SELECT u.is_site_owner, p.display_name, p.avatar_url, p.privacy_show_online,
              p.active_entry_pack_key, p.custom_welcome_message
       FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`
    )
    .get(client.userId) as
    | {
        is_site_owner: number;
        display_name: string;
        avatar_url: string;
        privacy_show_online: number;
        active_entry_pack_key: string | null;
        custom_welcome_message: string | null;
      }
    | undefined;
  if (!userRow) return;

  const roomRow = db.prepare(`SELECT name, is_private FROM Rooms WHERE id = ?`).get(roomId) as
    | { name: string; is_private: number }
    | undefined;
  const roomName = roomRow?.name || `الغرفة #${roomId}`;

  if (userRow.is_site_owner === 1) {
    const customSuffix = userRow.custom_welcome_message?.trim() ? ` — «${userRow.custom_welcome_message.trim()}»` : '';
    const royalText = `👑 تشريف ملكي مهيب: حلّ (${userRow.display_name}) ضيفاً مكرّماً في غرفة ${roomName}${customSuffix}`;
    const kingImage = '/images/sheikh-owner.jpg';
    const msgObj = emitRoomSystemMessage(roomId, royalText, 'owner_grand_entry');
    broadcastRoom(roomId, 'room:sound_event', {
      kind: 'owner_enter',
      roomId,
      userId: client.userId,
      displayName: userRow.display_name,
    });
    if (roomRow?.is_private === 0) {
      broadcastAll('owner:entered', {
        roomId,
        roomName,
        ownerName: userRow.display_name,
        ownerAvatar: userRow.avatar_url || kingImage,
        kingImage,
        message: msgObj,
      });
    } else {
      broadcastRoom(roomId, 'owner:entered', {
        roomId,
        roomName,
        ownerName: userRow.display_name,
        ownerAvatar: userRow.avatar_url || kingImage,
        kingImage,
        message: msgObj,
      });
    }
    return;
  }

  if (userRow.privacy_show_online === 0) return;

  // Check if user has an active subscription (grants custom welcome message)
  const activeSub = db
    .prepare(
      `SELECT 1 FROM UserSubscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ? LIMIT 1`
    )
    .get(client.userId, now);
  const cleanWelcome = activeSub && userRow.custom_welcome_message ? userRow.custom_welcome_message.trim().slice(0, 160) : '';

  // Check if user has an owned & equipped Entry Message Pack
  let entryPack: { template_text: string; frame_css: string; icon: string } | undefined;
  if (userRow.active_entry_pack_key) {
    entryPack = db
      .prepare(
        `SELECT ep.template_text, ep.frame_css, ep.icon
         FROM EntryMessagePacks ep
         INNER JOIN UserEntryMessagePacks uep ON uep.pack_key = ep.pack_key AND uep.user_id = ?
         WHERE ep.pack_key = ? AND ep.is_active = 1
         LIMIT 1`
      )
      .get(client.userId, userRow.active_entry_pack_key) as
      | { template_text: string; frame_css: string; icon: string }
      | undefined;
  }

  if (entryPack) {
    const rendered = entryPack.template_text.replaceAll('{name}', userRow.display_name);
    const fullText = cleanWelcome ? `${rendered}\n✨ ${cleanWelcome}` : rendered;
    emitRoomSystemMessage(roomId, fullText, 'entry_pack_event', entryPack.frame_css);
  } else if (cleanWelcome) {
    emitRoomSystemMessage(roomId, `🌟 ${userRow.display_name}: ${cleanWelcome}`, 'vip_welcome_event', 'chat-frame-sapphire');
  } else {
    emitRoomSystemMessage(roomId, `✨ دخل ${userRow.display_name} إلى الغرفة`, 'join_event');
  }

  broadcastRoom(roomId, 'room:sound_event', {
    kind: 'join',
    roomId,
    userId: client.userId,
    displayName: userRow.display_name,
  });
}

export function initWebSocketServer(
  server: Server,
  getInitialRadioSnapshot?: () => unknown
): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 262_144 });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      userId: null,
      username: 'زائر',
      displayName: 'زائر',
      isSiteOwner: 0,
      roomId: null,
    };
    clients.add(client);

    // Send live voice broadcast and synchronized radio snapshots immediately upon connection
    try {
      ws.send(JSON.stringify({ event: 'broadcast:state', payload: getVoiceBroadcastSnapshot() }));
      if (getInitialRadioSnapshot) {
        ws.send(JSON.stringify({ event: 'radio:state', payload: getInitialRadioSnapshot() }));
      }
    } catch {
      // ignore send errors on opening socket
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { event?: string; payload?: Record<string, unknown> };
        if (!msg.event) return;

        if (msg.event === 'auth') {
          const token = typeof msg.payload?.token === 'string' ? msg.payload.token : null;
          const user = verifyTokenToUser(token);
          if (user) {
            if (user.is_site_owner === 1) {
              // Disconnect any previous Site Owner WS socket so only one active session exists
              for (const other of clients) {
                if (other !== client && other.userId === user.id) {
                  if (other.ws.readyState === WebSocket.OPEN) {
                    other.ws.send(
                      JSON.stringify({
                        event: 'account:kicked',
                        payload: { reason: 'تم تسجيل دخول حساب المالك من جلسة أخرى' },
                      })
                    );
                  }
                  other.userId = null;
                  other.roomId = null;
                }
              }
            }
            client.userId = user.id;
            client.username = user.username;
            client.isSiteOwner = user.is_site_owner;
            if (broadcasterDisconnectTimer) {
              const snap = getVoiceBroadcastSnapshot();
              if (snap.is_live === 1 && snap.broadcaster_user_id === user.id) {
                clearTimeout(broadcasterDisconnectTimer);
                broadcasterDisconnectTimer = null;
              }
            }
            const prof = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(user.id) as
              | { display_name: string }
              | undefined;
            client.displayName = prof?.display_name || user.username;
            ws.send(JSON.stringify({ event: 'auth:ok', payload: { userId: user.id } }));
            broadcastAll('presence:global', { onlineCount: getOnlineUserIds().length });
          }
          return;
        }

        if (msg.event === 'room:join') {
          if (!client.userId) {
            ws.send(JSON.stringify({ event: 'room:join_denied', payload: { error: 'يرجى تسجيل الدخول أولاً' } }));
            return;
          }
          const roomId = Number(msg.payload?.roomId);
          if (!Number.isSafeInteger(roomId) || roomId <= 0) return;

          const uRow = db.prepare(`SELECT status, is_site_owner FROM Users WHERE id = ?`).get(client.userId) as
            | { status: string; is_site_owner: number }
            | undefined;
          if (!uRow || uRow.status === 'banned') {
            ws.send(JSON.stringify({ event: 'room:join_denied', payload: { roomId, error: 'الحساب غير مصرح له' } }));
            return;
          }

          const roomRow = db.prepare(`SELECT is_private, owner_id FROM Rooms WHERE id = ?`).get(roomId) as
            | { is_private: number; owner_id: number | null }
            | undefined;
          if (!roomRow) {
            ws.send(JSON.stringify({ event: 'room:join_denied', payload: { roomId, error: 'الغرفة غير موجودة' } }));
            return;
          }

          const rmRow = db.prepare(`SELECT is_allowed, is_banned FROM RoomMembers WHERE room_id = ? AND user_id = ?`).get(
            roomId,
            client.userId
          ) as { is_allowed: number; is_banned: number } | undefined;
          if (rmRow?.is_banned === 1 && uRow.is_site_owner !== 1) {
            ws.send(JSON.stringify({ event: 'room:join_denied', payload: { roomId, error: 'أنت محظور من هذه الغرفة' } }));
            return;
          }

          if (roomRow.is_private === 1 && uRow.is_site_owner !== 1 && roomRow.owner_id !== client.userId) {
            const isMod = db
              .prepare(
                `SELECT 1 FROM RoomModerators WHERE room_id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > ?)`
              )
              .get(roomId, client.userId, Date.now());
            const canManageAll = db
              .prepare(
                `SELECT 1 FROM RolePermissions rp INNER JOIN UserRoles ur ON ur.role_id = rp.role_id WHERE ur.user_id = ? AND rp.permission_key = 'rooms.manage_all'`
              )
              .get(client.userId);
            if (rmRow?.is_allowed !== 1 && !isMod && !canManageAll) {
              ws.send(JSON.stringify({ event: 'room:join_denied', payload: { roomId, error: 'هذه الغرفة خاصة وتتطلب دعوة' } }));
              return;
            }
          }

          const prevRoom = client.roomId;
          if (prevRoom === roomId) {
            broadcastRoomPresence(roomId);
            return;
          }
          client.roomId = roomId;
          if (prevRoom && prevRoom !== roomId) {
            announceRoomLeave(client, prevRoom);
          }
          announceRoomJoin(client, roomId);
          return;
        }

        if (msg.event === 'room:leave') {
          const prevRoom = client.roomId;
          client.roomId = null;
          if (prevRoom) {
            announceRoomLeave(client, prevRoom);
          }
          return;
        }

        if (msg.event === 'typing' && client.userId && client.roomId) {
          broadcastRoom(client.roomId, 'room:typing', {
            roomId: client.roomId,
            userId: client.userId,
            displayName: client.displayName,
            isTyping: Boolean(msg.payload?.isTyping),
          });
          return;
        }

        // Global Live Voice Broadcast Audio Relay (strictly verified against active broadcaster in DB)
        if (msg.event === 'broadcast:audio_chunk') {
          if (!client.userId) return;
          const chunkData = typeof msg.payload?.data === 'string' ? msg.payload.data : '';
          const mimeType = typeof msg.payload?.mimeType === 'string' ? msg.payload.mimeType : 'audio/webm;codecs=opus';
          const isInit = Boolean(msg.payload?.isInit);
          if (!chunkData || chunkData.length > MAX_AUDIO_CHUNK_CHARS) return;

          const snap = getVoiceBroadcastSnapshot();
          if (snap.is_enabled !== 1 || snap.is_live !== 1 || snap.broadcaster_user_id !== client.userId) {
            ws.send(JSON.stringify({ event: 'broadcast:denied', payload: { error: 'غير مصرح بإرسال البث الصوتي' } }));
            return;
          }
          if (!isAuthorizedBroadcaster(client.userId, client.isSiteOwner === 1)) {
            stopVoiceBroadcast('تم إيقاف البث لعدم وجود تفويض');
            return;
          }

          if (isInit || !lastBroadcastHeaderChunk || lastBroadcastHeaderChunk.startedAt !== snap.started_at) {
            lastBroadcastHeaderChunk = {
              mimeType,
              data: chunkData,
              broadcasterId: client.userId,
              startedAt: snap.started_at || Date.now(),
            };
          }

          const out = JSON.stringify({
            event: 'broadcast:audio_chunk',
            payload: {
              data: chunkData,
              mimeType,
              isInit,
              broadcasterId: client.userId,
              ts: Date.now(),
            },
          });
          for (const other of clients) {
            if (other !== client && other.ws.readyState === WebSocket.OPEN && other.ws.bufferedAmount < 512_000) {
              other.ws.send(out);
            }
          }
          return;
        }

        if (msg.event === 'broadcast:request_init') {
          const snap = getVoiceBroadcastSnapshot();
          if (snap.is_live === 1 && lastBroadcastHeaderChunk && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'broadcast:audio_chunk',
                payload: {
                  data: lastBroadcastHeaderChunk.data,
                  mimeType: lastBroadcastHeaderChunk.mimeType,
                  isInit: true,
                  broadcasterId: lastBroadcastHeaderChunk.broadcasterId,
                  ts: Date.now(),
                },
              })
            );
          }
          return;
        }
        if (msg.event === 'radio:ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'radio:pong',
                payload: {
                  clientTs: Number(msg.payload?.clientTs) || Date.now(),
                  serverNowMs: Date.now(),
                },
              })
            );
          }
          return;
        }
      } catch {
        // Ignore malformed websocket frames
      }
    });

    ws.on('close', () => {
      const prevRoom = client.roomId;
      const closedUserId = client.userId;
      client.roomId = null;
      clients.delete(client);
      if (prevRoom) {
        announceRoomLeave(client, prevRoom);
      }
      if (closedUserId) {
        const snap = getVoiceBroadcastSnapshot();
        if (snap.is_live === 1 && snap.broadcaster_user_id === closedUserId) {
          const hasOtherSocket = Array.from(clients).some((c) => c.userId === closedUserId);
          if (!hasOtherSocket && !broadcasterDisconnectTimer) {
            broadcasterDisconnectTimer = setTimeout(() => {
              broadcasterDisconnectTimer = null;
              const stillActive = Array.from(clients).some((c) => c.userId === closedUserId);
              const latest = getVoiceBroadcastSnapshot();
              if (!stillActive && latest.is_live === 1 && latest.broadcaster_user_id === closedUserId) {
                stopVoiceBroadcast('انقطع اتصال المذيع فتم إيقاف البث الصوتي المباشر');
              }
            }, 5000);
          }
        }
      }
      broadcastAll('presence:global', { onlineCount: getOnlineUserIds().length });
    });
  });

  return wss;
}
