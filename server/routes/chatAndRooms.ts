import { Router } from 'express';
import { db } from '../db.ts';
import {
  type AuthedRequest,
  canViewUserReports,
  getModeratorDurationLimits,
  getRoomModeratorPermissions,
  hasPermission,
  optionalAuth,
  requireAuth,
  sanitizeSafeUrl,
} from '../auth.ts';
import { addXpAndCheckLevel, advanceTaskProgress, createNotification, evaluateBadges } from '../engine.ts';
import { getUserChatPerks, getUsersChatPerksMap } from '../storeBundles.ts';
import { broadcastRoom, broadcastRoomPresence, emitRoomSystemMessage, getRoomOnlineUsers, sendToUser } from '../ws.ts';

const router = Router();
const lastChatMessageAt = new Map<number, number>();
const lastRoomMessageAt = new Map<string, number>();
const CHAT_RATE_LIMIT_MS = 1500;

function canAccessRoom(roomId: number, userId: number | null, isSiteOwner: number): boolean {
  const room = db.prepare(`SELECT is_private, owner_id FROM Rooms WHERE id = ?`).get(roomId) as
    | { is_private: number; owner_id: number | null }
    | undefined;
  if (!room) return false;
  if (room.is_private === 0) return true;
  if (!userId) return false;
  if (isSiteOwner === 1 || room.owner_id === userId) return true;
  const member = db
    .prepare(`SELECT is_allowed, is_banned FROM RoomMembers WHERE room_id = ? AND user_id = ?`)
    .get(roomId, userId) as { is_allowed: number; is_banned: number } | undefined;
  if (member && member.is_allowed === 1 && member.is_banned === 0) return true;
  const mod = db
    .prepare(
      `SELECT 1 FROM RoomModerators WHERE room_id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > ?)`
    )
    .get(roomId, userId, Date.now());
  return Boolean(mod);
}

router.get('/rooms', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const isOwner = req.authUser?.is_site_owner === 1;
  const now = Date.now();
  const rooms = db
    .prepare(
      `SELECT r.*, p.display_name as owner_name,
              (SELECT COUNT(*) FROM Messages m WHERE m.room_id = r.id AND m.is_deleted = 0) as message_count,
              (SELECT COUNT(*) FROM RoomModerators rm WHERE rm.room_id = r.id AND (rm.expires_at IS NULL OR rm.expires_at > ?)) as moderators_count
       FROM Rooms r
       LEFT JOIN Profiles p ON p.user_id = r.owner_id
       ORDER BY r.is_private ASC, r.id ASC`
    )
    .all(now) as Array<Record<string, unknown>>;

  const visible = rooms
    .filter((r) => canAccessRoom(Number(r.id), uid, isOwner ? 1 : 0))
    .map((r) => ({
      ...r,
      online_count: getRoomOnlineUsers(Number(r.id)).length,
      moderators_count: Number(r.moderators_count || 0),
    }));

  res.json({ rooms: visible });
});

router.post('/rooms', requireAuth, (req: AuthedRequest, res) => {
  const { name, description, category, color, is_private, owner_id, flag, background_preset } = req.body as {
    name?: string;
    description?: string;
    category?: string;
    color?: string;
    is_private?: boolean;
    owner_id?: number;
    flag?: string;
    background_preset?: string;
  };
  if (!name || !name.trim()) {
    res.status(400).json({ error: 'اسم الغرفة مطلوب' });
    return;
  }

  const wantsPrivate = Boolean(is_private);
  if (wantsPrivate && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'إنشاء الغرف الخاصة حصري لمالك الموقع فقط' });
    return;
  }
  if (!wantsPrivate && !hasPermission(req.authUser!, 'rooms.create_public')) {
    res.status(403).json({ error: 'ليست لديك صلاحية إنشاء غرفة عامة' });
    return;
  }

  const assignedOwner = wantsPrivate && owner_id ? Number(owner_id) : req.authUser!.id;
  const cleanPreset = typeof background_preset === 'string' ? background_preset.trim().slice(0, 40) : '';
  const info = db
    .prepare(
      `INSERT INTO Rooms (name, description, category, color, is_private, owner_id, image_url, flag, background_preset, background_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      name.trim(),
      (description || '').trim(),
      category || (wantsPrivate ? 'المجالس الخاصة' : 'السوالف العامة'),
      color || '#D4AF37',
      wantsPrivate ? 1 : 0,
      assignedOwner,
      '/src/assets/images/hero_starry_tent_1796823663362.jpg',
      typeof flag === 'string' ? flag.trim().slice(0, 12) : '',
      cleanPreset
    );
  const roomId = Number(info.lastInsertRowid);
  db.prepare(`INSERT OR IGNORE INTO RoomMembers (room_id, user_id, is_allowed) VALUES (?, ?, 1)`).run(
    roomId,
    assignedOwner
  );
  res.status(201).json({ room: db.prepare(`SELECT * FROM Rooms WHERE id = ?`).get(roomId) });
});

router.get('/rooms/:id', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const uid = req.authUser!.id;
  if (!canAccessRoom(roomId, uid, req.authUser!.is_site_owner)) {
    res.status(403).json({ error: 'هذه الغرفة خاصة ولا تملك إذن الدخول إليها' });
    return;
  }

  const member = db.prepare(`SELECT * FROM RoomMembers WHERE room_id = ? AND user_id = ?`).get(roomId, uid) as
    | { is_banned: number; is_muted: number; muted_until: number | null }
    | undefined;
  if (member?.is_banned === 1) {
    res.status(403).json({ error: 'تم حظرك من دخول هذه الغرفة' });
    return;
  }

  if (req.authUser!.is_site_owner !== 1) {
    const activeKick = db
      .prepare(`SELECT expires_at, reason FROM RoomKicks WHERE room_id = ? AND user_id = ?`)
      .get(roomId, uid) as { expires_at: number; reason: string } | undefined;
    if (activeKick) {
      if (activeKick.expires_at > Date.now()) {
        const minsLeft = Math.max(1, Math.ceil((activeKick.expires_at - Date.now()) / 60000));
        res.status(403).json({
          error: `تم طردك من هذه الغرفة مؤقتاً — يمكنك العودة بعد ${minsLeft} دقيقة${activeKick.reason ? ` (${activeKick.reason})` : ''}`,
        });
        return;
      }
      db.prepare(`DELETE FROM RoomKicks WHERE room_id = ? AND user_id = ?`).run(roomId, uid);
    }
  }

  db.prepare(`INSERT OR IGNORE INTO RoomMembers (room_id, user_id, is_allowed) VALUES (?, ?, 1)`).run(roomId, uid);
  advanceTaskProgress(uid, 'room_join', 1);
  evaluateBadges(uid);

  const room = db
    .prepare(
      `SELECT r.*, p.display_name as owner_name FROM Rooms r LEFT JOIN Profiles p ON p.user_id = r.owner_id WHERE r.id = ?`
    )
    .get(roomId) as Record<string, unknown> | undefined;
  const pinned = db
    .prepare(
      `SELECT m.*, p.display_name, u.username FROM Messages m LEFT JOIN Users u ON u.id = m.user_id LEFT JOIN Profiles p ON p.user_id = u.id
       WHERE m.room_id = ? AND m.is_pinned = 1 AND m.is_deleted = 0 ORDER BY m.created_at DESC LIMIT 5`
    )
    .all(roomId);
  const moderators = db
    .prepare(
      `SELECT rm.*, u.username, p.display_name, p.avatar_url, p.profile_tier
       FROM RoomModerators rm
       INNER JOIN Users u ON u.id = rm.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE rm.room_id = ? AND (rm.expires_at IS NULL OR rm.expires_at > ?)`
    )
    .all(roomId, Date.now());
  const myRoomPerms = getRoomModeratorPermissions(roomId, uid);
  const myModLimits = getModeratorDurationLimits(uid, roomId);
  const includeReports = canViewUserReports(req.authUser, roomId);

  res.json({
    room: room ? { ...room, moderators_count: moderators.length } : null,
    pinned,
    moderators,
    myRoomPerms,
    myModLimits,
    onlineUsers: getRoomOnlineUsers(roomId, includeReports),
  });
});

router.get('/rooms/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const uid = req.authUser!.id;
  if (!canAccessRoom(roomId, uid, req.authUser!.is_site_owner)) {
    res.status(403).json({ error: 'غير مصرح بالوصول لسجل هذه الغرفة' });
    return;
  }

  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 5));
  const now = Date.now();
  const messages = db
    .prepare(
      `SELECT m.*,
              u.username, u.is_site_owner, COALESCE(u.public_id, u.id) as public_id,
              p.display_name, p.avatar_url, p.has_diamond_frame, p.active_profile_frame, p.profile_tier, p.active_flag_code,
              p.font_color as sender_font_color, p.font_family as sender_font_family, p.font_size as sender_font_size,
              l.color as level_color, l.name as level_name, l.frame_style as level_frame,
              me.css_class as effect_css, me.name as effect_name,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color,
              (SELECT r.badge_label FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_badge_label,
              (SELECT r.distinct_style FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_distinct_style,
              (SELECT rm.rank_name FROM RoomModerators rm WHERE rm.room_id = m.room_id AND rm.user_id = m.user_id AND (rm.expires_at IS NULL OR rm.expires_at > ?) LIMIT 1) as room_mod_rank_name,
              (SELECT rm.rank_color FROM RoomModerators rm WHERE rm.room_id = m.room_id AND rm.user_id = m.user_id AND (rm.expires_at IS NULL OR rm.expires_at > ?) LIMIT 1) as room_mod_rank_color,
              rm_orig.content as reply_content, rp.display_name as reply_author
       FROM Messages m
       LEFT JOIN Users u ON u.id = m.user_id
       LEFT JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN UserExperience ue ON ue.user_id = u.id
       LEFT JOIN Levels l ON l.id = ue.current_level_id
       LEFT JOIN MessageEffects me ON me.key = m.effect_key
       LEFT JOIN Messages rm_orig ON rm_orig.id = m.reply_to_id
       LEFT JOIN Profiles rp ON rp.user_id = rm_orig.user_id
       WHERE m.room_id = ? AND m.is_deleted = 0
         AND (m.user_id IS NULL OR m.user_id NOT IN (SELECT blocked_id FROM Blocks WHERE blocker_id = ?))
       ORDER BY m.created_at DESC LIMIT ?`
    )
    .all(now, now, roomId, uid, limit)
    .reverse() as Array<Record<string, unknown>>;

  const perksMap = getUsersChatPerksMap(messages.map((m) => Number(m.user_id || 0)));
  const enriched = messages.map((m) => ({
    ...m,
    sender_chat_perks: m.user_id ? perksMap.get(Number(m.user_id)) || [] : [],
  }));

  res.json({ messages: enriched });
});

router.post('/rooms/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const uid = req.authUser!.id;
  if (!canAccessRoom(roomId, uid, req.authUser!.is_site_owner)) {
    res.status(403).json({ error: 'غير مصرح بإرسال رسائل في هذه الغرفة' });
    return;
  }

  if (req.authUser!.is_muted === 1 && (!req.authUser!.muted_until || req.authUser!.muted_until > Date.now())) {
    res.status(403).json({ error: 'أنت مكتوم حالياً على مستوى المنصة' });
    return;
  }

  const rm = db.prepare(`SELECT is_muted, muted_until, is_banned FROM RoomMembers WHERE room_id = ? AND user_id = ?`).get(
    roomId,
    uid
  ) as { is_muted: number; muted_until: number | null; is_banned: number } | undefined;
  if (rm?.is_banned === 1) {
    res.status(403).json({ error: 'أنت محظور من هذه الغرفة' });
    return;
  }
  if (rm?.is_muted === 1 && (!rm.muted_until || rm.muted_until > Date.now())) {
    res.status(403).json({ error: 'تم كتمك في هذه الغرفة' });
    return;
  }

  const roomMeta = db.prepare(`SELECT is_locked, slow_mode_seconds FROM Rooms WHERE id = ?`).get(roomId) as
    | { is_locked: number; slow_mode_seconds: number }
    | undefined;
  const senderRoomPerms = getRoomModeratorPermissions(roomId, uid);
  const isStaffInRoom = req.authUser!.is_site_owner === 1 || senderRoomPerms.length > 0;

  if (!isStaffInRoom) {
    const activeKick = db
      .prepare(`SELECT expires_at FROM RoomKicks WHERE room_id = ? AND user_id = ?`)
      .get(roomId, uid) as { expires_at: number } | undefined;
    if (activeKick && activeKick.expires_at > Date.now()) {
      const minsLeft = Math.max(1, Math.ceil((activeKick.expires_at - Date.now()) / 60000));
      res.status(403).json({ error: `تم طردك مؤقتاً من الغرفة (المتبقي ${minsLeft} دقيقة)` });
      return;
    }
    if (roomMeta?.is_locked === 1) {
      res.status(403).json({ error: 'الغرفة مقفلة حالياً من قِبل الإدارة — الكتابة متاحة للمشرفين فقط' });
      return;
    }
  }

  const { content, message_type, sticker_url, reply_to_id, effect_key, phrase_id, frame_css } = req.body as {
    content?: string;
    message_type?: string;
    sticker_url?: string;
    reply_to_id?: number;
    effect_key?: string;
    phrase_id?: number;
    frame_css?: string;
  };
  let cleanContent = (content || '').trim();
  let verifiedFrameCss: string | null = null;

  if (typeof frame_css === 'string' && frame_css.trim()) {
    const requestedFrame = frame_css.trim();
    const ownedChatFrame = db
      .prepare(
        `SELECT cf.css_class
         FROM ChatFrames cf
         INNER JOIN UserChatFrames ucf ON ucf.frame_key = cf.frame_key AND ucf.user_id = ?
         WHERE (cf.css_class = ? OR cf.frame_key = ?) AND cf.is_active = 1
         LIMIT 1`
      )
      .get(uid, requestedFrame, requestedFrame) as { css_class: string } | undefined;

    if (ownedChatFrame) {
      verifiedFrameCss = ownedChatFrame.css_class;
    } else {
      const ownedPackFrame = db
        .prepare(
          `SELECT pp.frame_css
           FROM PhrasePacks pp
           INNER JOIN UserPhrasePacks upp ON upp.pack_id = pp.id AND upp.user_id = ?
           WHERE pp.frame_css = ? AND pp.is_active = 1
           LIMIT 1`
        )
        .get(uid, requestedFrame) as { frame_css: string } | undefined;
      if (ownedPackFrame) {
        verifiedFrameCss = ownedPackFrame.frame_css;
      } else {
        res.status(403).json({ error: 'هذا الإطار مقفول — يجب شراؤه من المتجر أولاً لتفعيله في الدردشة' });
        return;
      }
    }
  }

  // Verify Ready Phrase Pack ownership strictly from UserPhrasePacks
  if (phrase_id) {
    const ownedPhrase = db
      .prepare(
        `SELECT rp.phrase_text, rp.smiley, pp.frame_css
         FROM ReadyPhrases rp
         INNER JOIN PhrasePacks pp ON pp.id = rp.pack_id
         INNER JOIN UserPhrasePacks upp ON upp.pack_id = pp.id AND upp.user_id = ?
         WHERE rp.id = ? AND pp.is_active = 1`
      )
      .get(uid, Number(phrase_id)) as { phrase_text: string; smiley: string; frame_css: string } | undefined;
    if (!ownedPhrase) {
      res.status(403).json({ error: 'يجب شراء حزمة الرسائل الجاهزة من المتجر لاستخدام هذه العبارة وإطارها' });
      return;
    }
    cleanContent = `${ownedPhrase.phrase_text} ${ownedPhrase.smiley}`.trim();
    verifiedFrameCss = ownedPhrase.frame_css;
  }

  const safeStickerUrl = sanitizeSafeUrl(sticker_url, true) || null;
  if (!cleanContent && !safeStickerUrl) {
    res.status(400).json({ error: 'محتوى الرسالة مطلوب' });
    return;
  }

  // Enforce 1 message per 1.5 seconds per user anti-spam cooldown
  const nowMs = Date.now();
  const prevMsgAt = lastChatMessageAt.get(uid) || 0;
  const elapsedSinceLast = nowMs - prevMsgAt;
  if (elapsedSinceLast < CHAT_RATE_LIMIT_MS) {
    const retryAfterMs = CHAT_RATE_LIMIT_MS - elapsedSinceLast;
    res.status(429).json({
      error: 'مهلاً! يمكنك إرسال رسالة واحدة كل 1.5 ثانية لمنع التكرار.',
      retryAfterMs,
    });
    return;
  }
  // Room slow mode (bypassed for Site Owner & room moderators)
  const slowSec = Math.max(0, Number(roomMeta?.slow_mode_seconds || 0));
  if (!isStaffInRoom && slowSec > 0) {
    const rmKey = `${roomId}:${uid}`;
    const prevRoomAt = lastRoomMessageAt.get(rmKey) || 0;
    const elapsedRoom = nowMs - prevRoomAt;
    const waitMs = Math.round(slowSec * 1000);
    if (elapsedRoom < waitMs) {
      const remMs = waitMs - elapsedRoom;
      const label = remMs < 10000 ? (remMs / 1000).toFixed(1) : String(Math.ceil(remMs / 1000));
      res.status(429).json({
        error: `الوضع البطيء مفعّل في الغرفة — انتظر ${label} ثانية قبل الرسالة التالية.`,
        retryAfterMs: remMs,
      });
      return;
    }
    lastRoomMessageAt.set(rmKey, nowMs);
  }
  lastChatMessageAt.set(uid, nowMs);

  // Server verifies that the user actually owns the requested exclusive MessageEffect
  let verifiedEffectKey: string | null = null;
  if (effect_key) {
    const ownedEffect = db
      .prepare(
        `SELECT effect_key FROM UserMessageEffects WHERE user_id = ? AND effect_key = ? AND (expires_at IS NULL OR expires_at > ?)`
      )
      .get(uid, effect_key, Date.now()) as { effect_key: string } | undefined;
    if (ownedEffect) verifiedEffectKey = ownedEffect.effect_key;
  } else {
    const defaultEffect = db
      .prepare(
        `SELECT effect_key FROM UserMessageEffects WHERE user_id = ? AND is_default = 1 AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`
      )
      .get(uid, Date.now()) as { effect_key: string } | undefined;
    if (defaultEffect) verifiedEffectKey = defaultEffect.effect_key;
  }

  const info = db
    .prepare(
      `INSERT INTO Messages (room_id, user_id, content, message_type, sticker_url, reply_to_id, effect_key, frame_css)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      roomId,
      uid,
      cleanContent.slice(0, 2000),
      message_type === 'sticker' ? 'sticker' : 'text',
      safeStickerUrl,
      reply_to_id ? Number(reply_to_id) : null,
      verifiedEffectKey,
      verifiedFrameCss
    );
  const msgId = Number(info.lastInsertRowid);

  // Detect @mentions and send notifications
  const mentionMatches = cleanContent.match(/@([a-zA-Z0-9_\u0600-\u06FF]+)/g);
  if (mentionMatches) {
    const senderProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as {
      display_name: string;
    };
    for (const m of mentionMatches.slice(0, 5)) {
      const targetUsername = m.slice(1);
      const targetUser = db.prepare(`SELECT id FROM Users WHERE username = ?`).get(targetUsername) as
        | { id: number }
        | undefined;
      if (targetUser && targetUser.id !== uid) {
        createNotification(
          targetUser.id,
          'mention',
          'إشارة جديدة لك',
          `أشار إليك ${senderProf.display_name} في الدردشة`,
          `chat:${roomId}`,
          roomId
        );
      }
    }
  }

  const senderPerks = getUserChatPerks(uid);
  addXpAndCheckLevel(uid, senderPerks.includes('double_xp_aura') ? 8 : 6);
  advanceTaskProgress(uid, 'message', 1);
  evaluateBadges(uid);

  const hydrateNow = Date.now();
  const hydrated = db
    .prepare(
      `SELECT m.*,
              u.username, u.is_site_owner, COALESCE(u.public_id, u.id) as public_id,
              p.display_name, p.avatar_url, p.has_diamond_frame, p.active_profile_frame, p.profile_tier, p.active_flag_code,
              p.font_color as sender_font_color, p.font_family as sender_font_family, p.font_size as sender_font_size,
              l.color as level_color, l.name as level_name, l.frame_style as level_frame,
              me.css_class as effect_css, me.name as effect_name,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color,
              (SELECT r.badge_label FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_badge_label,
              (SELECT r.distinct_style FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_distinct_style,
              (SELECT rm.rank_name FROM RoomModerators rm WHERE rm.room_id = m.room_id AND rm.user_id = m.user_id AND (rm.expires_at IS NULL OR rm.expires_at > ?) LIMIT 1) as room_mod_rank_name,
              (SELECT rm.rank_color FROM RoomModerators rm WHERE rm.room_id = m.room_id AND rm.user_id = m.user_id AND (rm.expires_at IS NULL OR rm.expires_at > ?) LIMIT 1) as room_mod_rank_color,
              rm_orig.content as reply_content, rp.display_name as reply_author
       FROM Messages m
       LEFT JOIN Users u ON u.id = m.user_id
       LEFT JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN UserExperience ue ON ue.user_id = u.id
       LEFT JOIN Levels l ON l.id = ue.current_level_id
       LEFT JOIN MessageEffects me ON me.key = m.effect_key
       LEFT JOIN Messages rm_orig ON rm_orig.id = m.reply_to_id
       LEFT JOIN Profiles rp ON rp.user_id = rm_orig.user_id
       WHERE m.id = ?`
    )
    .get(hydrateNow, hydrateNow, msgId) as Record<string, unknown>;

  const hydratedWithPerks = {
    ...hydrated,
    sender_chat_perks: senderPerks,
  };

  broadcastRoom(roomId, 'message:new', hydratedWithPerks);
  res.status(201).json({ message: hydratedWithPerks });
});

router.patch('/rooms/:roomId/messages/:msgId', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.roomId);
  const msgId = Number(req.params.msgId);
  const { content, is_pinned } = req.body as { content?: string; is_pinned?: boolean };

  const msg = db.prepare(`SELECT * FROM Messages WHERE id = ? AND room_id = ?`).get(msgId, roomId) as
    | { id: number; user_id: number | null; content: string; is_pinned: number }
    | undefined;
  if (!msg) {
    res.status(404).json({ error: 'الرسالة غير موجودة' });
    return;
  }

  const roomPerms = getRoomModeratorPermissions(roomId, req.authUser!.id);
  const msgAuthor = msg.user_id
    ? (db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(msg.user_id) as { is_site_owner: number } | undefined)
    : undefined;

  if (typeof content === 'string') {
    if (msgAuthor?.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
      res.status(403).json({ error: 'لا يمكن تعديل رسائل شيخ الخيمه / مالك الموقع' });
      return;
    }
    if (msg.user_id !== req.authUser!.id && !hasPermission(req.authUser!, 'messages.delete')) {
      res.status(403).json({ error: 'لا تملك صلاحية تعديل هذه الرسالة' });
      return;
    }
    db.prepare(`UPDATE Messages SET content = ?, is_edited = 1, edited_at = ? WHERE id = ?`).run(
      content.trim().slice(0, 2000),
      Date.now(),
      msgId
    );
    broadcastRoom(roomId, 'message:updated', { id: msgId, content: content.trim(), is_edited: 1 });
  }

  if (typeof is_pinned === 'boolean') {
    if (!roomPerms.includes('room.pin_messages') && !hasPermission(req.authUser!, 'messages.pin')) {
      res.status(403).json({ error: 'لا تملك صلاحية تثبيت الرسائل' });
      return;
    }
    db.prepare(`UPDATE Messages SET is_pinned = ? WHERE id = ?`).run(is_pinned ? 1 : 0, msgId);
    broadcastRoom(roomId, 'message:pinned', { id: msgId, is_pinned: is_pinned ? 1 : 0 });
    const actorProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(req.authUser!.id) as
      | { display_name: string }
      | undefined;
    const actorName = actorProf?.display_name || req.authUser!.username;
    emitRoomSystemMessage(
      roomId,
      is_pinned ? `📌 قام المشرف (${actorName}) بتثبيت رسالة في الغرفة` : `📌 ألغى المشرف (${actorName}) تثبيت رسالة في الغرفة`,
      'mod_action'
    );
  }

  res.json({ ok: true });
});

router.delete('/rooms/:roomId/messages/:msgId', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.roomId);
  const msgId = Number(req.params.msgId);
  const msg = db.prepare(`SELECT user_id FROM Messages WHERE id = ? AND room_id = ?`).get(msgId, roomId) as
    | { user_id: number | null }
    | undefined;
  if (!msg) {
    res.status(404).json({ error: 'الرسالة غير موجودة' });
    return;
  }
  const msgAuthor = msg.user_id
    ? (db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(msg.user_id) as { is_site_owner: number } | undefined)
    : undefined;
  if (msgAuthor?.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن لأي مشرف حذف رسالة مالك الموقع' });
    return;
  }
  const roomPerms = getRoomModeratorPermissions(roomId, req.authUser!.id);
  if (
    msg.user_id !== req.authUser!.id &&
    !roomPerms.includes('room.delete_messages') &&
    !hasPermission(req.authUser!, 'messages.delete')
  ) {
    res.status(403).json({ error: 'لا تملك صلاحية حذف هذه الرسالة' });
    return;
  }
  db.prepare(`UPDATE Messages SET is_deleted = 1 WHERE id = ?`).run(msgId);
  if (msg.user_id !== req.authUser!.id) {
    db.prepare(
      `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason) VALUES ('delete_message', ?, ?, ?, 'حذف رسالة')`
    ).run(msg.user_id, req.authUser!.id, roomId);
    const actorProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(req.authUser!.id) as
      | { display_name: string }
      | undefined;
    emitRoomSystemMessage(
      roomId,
      `🛡️ حذف المشرف (${actorProf?.display_name || req.authUser!.username}) رسالة داخل الغرفة`,
      'mod_action'
    );
  }
  broadcastRoom(roomId, 'message:deleted', { id: msgId });
  res.json({ ok: true });
});

// Room Moderation, Announcements, Invites, Moderators
router.post('/rooms/:id/moderation', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const { action, targetUserId, durationMinutes, reason, announcement, slowModeSeconds } = req.body as {
    action:
      | 'mute'
      | 'unmute'
      | 'kick'
      | 'ban'
      | 'unban'
      | 'site_ban'
      | 'warn'
      | 'announcement'
      | 'clear_chat'
      | 'lock_room'
      | 'unlock_room'
      | 'slow_mode';
    targetUserId?: number;
    durationMinutes?: number;
    reason?: string;
    announcement?: string;
    slowModeSeconds?: number;
  };
  const perms = getRoomModeratorPermissions(roomId, req.authUser!.id);
  const limits = getModeratorDurationLimits(req.authUser!.id, roomId);
  const actorProfTop = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(req.authUser!.id) as
    | { display_name: string }
    | undefined;
  const actorNameTop = actorProfTop?.display_name || req.authUser!.username;

  if (action === 'announcement') {
    if (!perms.includes('room.post_announcements')) {
      res.status(403).json({ error: 'لا تملك صلاحية نشر إعلان في الغرفة' });
      return;
    }
    const cleanAnn = (announcement || '').trim();
    db.prepare(`UPDATE Rooms SET announcement = ? WHERE id = ?`).run(cleanAnn, roomId);
    broadcastRoom(roomId, 'room:announcement', { roomId, announcement: cleanAnn });
    emitRoomSystemMessage(
      roomId,
      `📢 نشر المشرف (${actorNameTop}) إعلان الغرفة: ${cleanAnn || 'تحديث الإعلان'}`,
      'mod_action'
    );
    res.json({ ok: true });
    return;
  }

  if (action === 'clear_chat') {
    if (!perms.includes('room.delete_messages') && !perms.includes('room.clear_chat') && !hasPermission(req.authUser!, 'messages.delete')) {
      res.status(403).json({ error: 'لا تملك صلاحية مسح نص الغرفة' });
      return;
    }
    db.prepare(`UPDATE Messages SET is_deleted = 1 WHERE room_id = ? AND is_pinned = 0`).run(roomId);
    db.prepare(
      `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason) VALUES ('room_clear_chat', NULL, ?, ?, 'مسح نص الدردشة')`
    ).run(req.authUser!.id, roomId);
    broadcastRoom(roomId, 'room:cleared', { roomId, actorName: actorNameTop });
    emitRoomSystemMessage(roomId, `🧹 قام المشرف (${actorNameTop}) بمسح نص الدردشة`, 'mod_action');
    res.json({ ok: true });
    return;
  }

  if (action === 'lock_room' || action === 'unlock_room') {
    if (!perms.includes('room.manage_members') && !perms.includes('room.lock') && !hasPermission(req.authUser!, 'rooms.manage')) {
      res.status(403).json({ error: 'لا تملك صلاحية قفل أو فتح الغرفة' });
      return;
    }
    const nextLocked = action === 'lock_room' ? 1 : 0;
    db.prepare(`UPDATE Rooms SET is_locked = ? WHERE id = ?`).run(nextLocked, roomId);
    const updated = db.prepare(`SELECT is_locked, slow_mode_seconds FROM Rooms WHERE id = ?`).get(roomId);
    broadcastRoom(roomId, 'room:settings', { roomId, ...(updated as Record<string, unknown>) });
    emitRoomSystemMessage(
      roomId,
      nextLocked === 1
        ? `🔒 قام المشرف (${actorNameTop}) بقفل الكتابة في الغرفة مؤقتاً`
        : `🔓 قام المشرف (${actorNameTop}) بفتح الكتابة في الغرفة`,
      'mod_action'
    );
    db.prepare(
      `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason) VALUES (?, NULL, ?, ?, ?)`
    ).run(`room_${action}`, req.authUser!.id, roomId, nextLocked === 1 ? 'قفل الغرفة' : 'فتح الغرفة');
    res.json({ ok: true, is_locked: nextLocked });
    return;
  }

  if (action === 'slow_mode') {
    if (!perms.includes('room.manage_members') && !perms.includes('room.slow_mode') && !hasPermission(req.authUser!, 'rooms.manage')) {
      res.status(403).json({ error: 'لا تملك صلاحية تعديل الوضع البطيء' });
      return;
    }
    const rawSec = Number(slowModeSeconds ?? durationMinutes ?? 0) || 0;
    const sec = Math.round(Math.max(0, Math.min(300, rawSec)) * 10) / 10;
    db.prepare(`UPDATE Rooms SET slow_mode_seconds = ? WHERE id = ?`).run(sec, roomId);
    const updated = db.prepare(`SELECT is_locked, slow_mode_seconds FROM Rooms WHERE id = ?`).get(roomId);
    broadcastRoom(roomId, 'room:settings', { roomId, ...(updated as Record<string, unknown>) });
    emitRoomSystemMessage(
      roomId,
      sec > 0
        ? `⏱️ فعّل المشرف (${actorNameTop}) الوضع البطيء: رسالة كل ${sec} ثانية`
        : `⏱️ أوقف المشرف (${actorNameTop}) الوضع البطيء في الغرفة`,
      'mod_action'
    );
    res.json({ ok: true, slow_mode_seconds: sec });
    return;
  }

  const tid = Number(targetUserId);
  if (!tid) {
    res.status(400).json({ error: 'المستخدم المستهدف غير محدد' });
    return;
  }
  const targetUser = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(tid) as
    | { is_site_owner: number }
    | undefined;
  if (targetUser?.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن لأي مشرف اتخاذ إجراء إشرافي بحق مالك الموقع' });
    return;
  }
  const dur = Math.max(0, Math.floor(Number(durationMinutes) || 0));
  const cleanReason = (reason || '').trim();
  const targetProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(tid) as
    | { display_name: string }
    | undefined;
  const actorName = actorNameTop;
  const targetName = targetProf?.display_name || `عضو #${tid}`;

  const enforceDurationCap = (kind: 'kick' | 'ban' | 'mute', requestedMin: number): number | null => {
    if (limits.unlimited) return requestedMin;
    const cap =
      kind === 'kick' ? limits.maxKickMinutes : kind === 'ban' ? limits.maxBanMinutes : limits.maxMuteMinutes;
    const label = kind === 'kick' ? 'الطرد' : kind === 'ban' ? 'الحظر' : 'الكتم';
    if (cap <= 0) {
      return requestedMin; // 0 configured on role means unlimited
    }
    if (requestedMin === 0 || requestedMin > cap) {
      res.status(403).json({
        error: `الحد الأقصى المسموح لرتبتك في ${label} هو ${cap} دقيقة فقط`,
        maxAllowedMinutes: cap,
      });
      return null;
    }
    return requestedMin;
  };

  let effectiveDur = dur;

  if (action === 'warn') {
    if (
      perms.length === 0 &&
      !hasPermission(req.authUser!, 'users.warn') &&
      !hasPermission(req.authUser!, 'users.mute') &&
      !hasPermission(req.authUser!, 'users.manage')
    ) {
      res.status(403).json({ error: 'لا تملك صلاحية توجيه تنبيه إشرافي' });
      return;
    }
    const warnText = cleanReason || 'يرجى الالتزام بآداب الحديث وقوانين المجلس.';
    db.prepare(`INSERT INTO UserWarnings (user_id, room_id, actor_user_id, reason) VALUES (?, ?, ?, ?)`).run(
      tid,
      roomId,
      req.authUser!.id,
      warnText
    );
    createNotification(tid, 'warning', 'تنبيه إشرافي في الغرفة', warnText, `chat:${roomId}`, roomId);
    sendToUser(tid, 'user:warning', { roomId, reason: warnText, actorName });
    broadcastRoom(roomId, 'room:warning', { roomId, userId: tid, reason: warnText });
    emitRoomSystemMessage(
      roomId,
      `⚠️ وجّه المشرف (${actorName}) تنبيهاً إلى (${targetName}) · ${warnText}`,
      'mod_action'
    );
  } else if (action === 'mute' || action === 'unmute') {
    if (!perms.includes('room.mute_members')) {
      res.status(403).json({ error: 'لا تملك صلاحية كتم الأعضاء' });
      return;
    }
    if (action === 'mute') {
      const checked = enforceDurationCap('mute', dur);
      if (checked === null) return;
      effectiveDur = checked;
    }
    const expiresAt = action === 'mute' && effectiveDur > 0 ? Date.now() + effectiveDur * 60000 : null;
    db.prepare(`INSERT OR IGNORE INTO RoomMembers (room_id, user_id) VALUES (?, ?)`).run(roomId, tid);
    db.prepare(`UPDATE RoomMembers SET is_muted = ?, muted_until = ? WHERE room_id = ? AND user_id = ?`).run(
      action === 'mute' ? 1 : 0,
      expiresAt,
      roomId,
      tid
    );
    createNotification(
      tid,
      'moderation',
      action === 'mute' ? 'تم كتمك في الغرفة' : 'تم فك الكتم عنك',
      action === 'mute'
        ? `المدة: ${effectiveDur > 0 ? `${effectiveDur} دقيقة` : 'دائم'}${cleanReason ? ` · السبب: ${cleanReason}` : ''}`
        : 'يمكنك المشاركة في الغرفة الآن.',
      `chat:${roomId}`,
      roomId
    );
    emitRoomSystemMessage(
      roomId,
      action === 'mute'
        ? `🔇 قام المشرف (${actorName}) بكتم (${targetName}) ${effectiveDur > 0 ? `لمدة ${effectiveDur} دقيقة` : 'بشكل دائم'}${cleanReason ? ` · ${cleanReason}` : ''}`
        : `🔊 قام المشرف (${actorName}) بفك الكتم عن (${targetName})`,
      'mod_action'
    );
  } else if (action === 'kick') {
    if (!perms.includes('room.kick_members')) {
      res.status(403).json({ error: 'لا تملك صلاحية طرد الأعضاء' });
      return;
    }
    const requestedKick = dur > 0 ? dur : limits.unlimited ? 5 : Math.min(5, limits.maxKickMinutes || 5);
    const checked = enforceDurationCap('kick', requestedKick);
    if (checked === null) return;
    effectiveDur = checked;
    const kickUntil = Date.now() + Math.max(1, effectiveDur) * 60000;
    db.prepare(
      `INSERT INTO RoomKicks (room_id, user_id, kicked_by, reason, expires_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(room_id, user_id) DO UPDATE SET kicked_by = excluded.kicked_by, reason = excluded.reason, expires_at = excluded.expires_at, created_at = (unixepoch() * 1000)`
    ).run(roomId, tid, req.authUser!.id, cleanReason, kickUntil);
    db.prepare(`DELETE FROM RoomMembers WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
    broadcastRoom(roomId, 'room:kicked', { roomId, userId: tid, durationMinutes: effectiveDur, reason: cleanReason });
    createNotification(
      tid,
      'moderation',
      `تم طردك من الغرفة لمدة ${effectiveDur} دقيقة`,
      cleanReason || 'إجراء إشرافي من إدارة الغرفة',
      'rooms',
      roomId
    );
    emitRoomSystemMessage(
      roomId,
      `🚪 قام المشرف (${actorName}) بطرد (${targetName}) من الغرفة لمدة ${effectiveDur} دقيقة${cleanReason ? ` · ${cleanReason}` : ''}`,
      'mod_action'
    );
  } else if (action === 'ban' || action === 'unban') {
    if (!perms.includes('room.ban_members')) {
      res.status(403).json({ error: 'لا تملك صلاحية حظر الأعضاء' });
      return;
    }
    if (action === 'ban') {
      const checked = enforceDurationCap('ban', dur);
      if (checked === null) return;
      effectiveDur = checked;
      if (effectiveDur > 0) {
        const banUntil = Date.now() + effectiveDur * 60000;
        db.prepare(
          `INSERT INTO RoomKicks (room_id, user_id, kicked_by, reason, expires_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(room_id, user_id) DO UPDATE SET kicked_by = excluded.kicked_by, reason = excluded.reason, expires_at = excluded.expires_at`
        ).run(roomId, tid, req.authUser!.id, cleanReason || 'حظر مؤقت من الغرفة', banUntil);
      } else {
        db.prepare(`INSERT OR IGNORE INTO RoomMembers (room_id, user_id) VALUES (?, ?)`).run(roomId, tid);
        db.prepare(`UPDATE RoomMembers SET is_banned = 1 WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
      }
      broadcastRoom(roomId, 'room:kicked', { roomId, userId: tid, durationMinutes: effectiveDur, reason: cleanReason });
    } else {
      db.prepare(`DELETE FROM RoomKicks WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
      db.prepare(`UPDATE RoomMembers SET is_banned = 0 WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
    }
    createNotification(
      tid,
      'moderation',
      action === 'ban'
        ? `تم حظرك من الغرفة${effectiveDur > 0 ? ` لمدة ${effectiveDur} دقيقة` : ' نهائياً'}`
        : 'تم فك الحظر عنك في الغرفة',
      cleanReason || (action === 'ban' ? 'إجراء إشرافي' : 'يمكنك دخول الغرفة مجدداً'),
      action === 'ban' ? 'rooms' : `chat:${roomId}`,
      roomId
    );
    emitRoomSystemMessage(
      roomId,
      action === 'ban'
        ? `⛔ قام المشرف (${actorName}) بحظر (${targetName}) من الغرفة ${effectiveDur > 0 ? `لمدة ${effectiveDur} دقيقة` : 'بشكل دائم'}${cleanReason ? ` · ${cleanReason}` : ''}`
        : `✅ قام المشرف (${actorName}) بفك الحظر عن (${targetName})`,
      'mod_action'
    );
  } else if (action === 'site_ban') {
    if (!hasPermission(req.authUser!, 'users.ban') && req.authUser!.is_site_owner !== 1) {
      res.status(403).json({ error: 'لا تملك صلاحية الحظر من الموقع بالكامل' });
      return;
    }
    const checked = enforceDurationCap('ban', dur);
    if (checked === null) return;
    effectiveDur = checked;
    const bannedUntil = effectiveDur > 0 ? Date.now() + effectiveDur * 60000 : null;
    db.prepare(`UPDATE Users SET status = 'banned', banned_until = ? WHERE id = ?`).run(bannedUntil, tid);
    db.prepare(`DELETE FROM Sessions WHERE user_id = ?`).run(tid);
    sendToUser(tid, 'account:kicked', {
      reason: `تم حظرك من الموقع ${effectiveDur > 0 ? `لمدة ${effectiveDur} دقيقة` : 'نهائياً'}${cleanReason ? ` · السبب: ${cleanReason}` : ''}`,
    });
    emitRoomSystemMessage(
      roomId,
      `🚫 قام المشرف (${actorName}) بحظر (${targetName}) من الموقع ${effectiveDur > 0 ? `لمدة ${effectiveDur} دقيقة` : 'نهائياً'}${cleanReason ? ` · ${cleanReason}` : ''}`,
      'mod_action'
    );
  }

  const expiresAtLog = effectiveDur > 0 ? Date.now() + effectiveDur * 60000 : null;
  db.prepare(
    `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason, duration_minutes, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(`room_${action}`, tid, req.authUser!.id, roomId, cleanReason, effectiveDur, expiresAtLog);

  res.json({ ok: true, durationMinutes: effectiveDur });
});

router.post('/rooms/:id/moderators', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const { userId, permissions, rankName, rankColor, durationDays, roleId, max_kick_minutes, max_ban_minutes, max_mute_minutes } = req.body as {
    userId?: number;
    permissions?: string[];
    rankName?: string;
    rankColor?: string;
    durationDays?: number;
    roleId?: number;
    max_kick_minutes?: number | null;
    max_ban_minutes?: number | null;
    max_mute_minutes?: number | null;
  };
  const room = db.prepare(`SELECT owner_id FROM Rooms WHERE id = ?`).get(roomId) as { owner_id: number | null } | undefined;
  if (!room) {
    res.status(404).json({ error: 'الغرفة غير موجودة' });
    return;
  }
  const canAssign =
    req.authUser!.is_site_owner === 1 ||
    room.owner_id === req.authUser!.id ||
    hasPermission(req.authUser!, 'rooms.manage_all');
  if (!canAssign) {
    res.status(403).json({ error: 'مالك الغرفة أو الإدارة المخولة فقط تملك صلاحية تعيين المشرفين' });
    return;
  }
  const tid = Number(userId);
  if (!tid) {
    res.status(400).json({ error: 'معرّف المستخدم مطلوب' });
    return;
  }
  const targetUser = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(tid) as
    | { is_site_owner: number }
    | undefined;
  if (!targetUser) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  if (targetUser.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن تعديل صلاحيات مالك الموقع' });
    return;
  }

  let resolvedRankName = typeof rankName === 'string' && rankName.trim() ? rankName.trim().slice(0, 40) : '';
  let resolvedRankColor =
    typeof rankColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rankColor.trim()) ? rankColor.trim() : '';
  let resolvedPerms = Array.isArray(permissions) ? permissions : [];

  if (roleId) {
    const presetRole = db.prepare(`SELECT id, name, color FROM Roles WHERE id = ?`).get(Number(roleId)) as
      | { id: number; name: string; color: string }
      | undefined;
    if (!presetRole) {
      res.status(404).json({ error: 'الرتبة المختارة غير موجودة' });
      return;
    }
    if (presetRole.name === 'مالك الموقع' && req.authUser!.is_site_owner !== 1) {
      res.status(403).json({ error: 'لا يمكن تعيين رتبة مالك الموقع' });
      return;
    }
    if (!resolvedRankName) resolvedRankName = presetRole.name;
    if (!resolvedRankColor) resolvedRankColor = presetRole.color;

    if (resolvedPerms.length === 0) {
      const rolePerms = db
        .prepare(`SELECT permission_key FROM RolePermissions WHERE role_id = ?`)
        .all(presetRole.id) as Array<{ permission_key: string }>;
      const mapped = new Set<string>();
      for (const { permission_key } of rolePerms) {
        if (permission_key === 'admin.panel' || permission_key === 'rooms.manage_all') {
          mapped.add('room.delete_messages');
          mapped.add('room.mute_members');
          mapped.add('room.kick_members');
          mapped.add('room.ban_members');
          mapped.add('room.pin_messages');
          mapped.add('room.post_announcements');
          mapped.add('room.manage_members');
          mapped.add('room.view_reports');
        }
        if (permission_key === 'messages.delete') mapped.add('room.delete_messages');
        if (permission_key === 'messages.pin') mapped.add('room.pin_messages');
        if (permission_key === 'users.mute') mapped.add('room.mute_members');
        if (permission_key === 'users.kick') mapped.add('room.kick_members');
        if (permission_key === 'users.ban') mapped.add('room.ban_members');
        if (permission_key === 'users.manage') mapped.add('room.manage_members');
        if (permission_key === 'reports.view') mapped.add('room.view_reports');
        if (permission_key === 'rooms.manage') {
          mapped.add('room.post_announcements');
          mapped.add('room.manage_members');
        }
        if (permission_key.startsWith('room.')) mapped.add(permission_key);
      }
      resolvedPerms = Array.from(mapped);
    }
  }

  const cleanRankName = resolvedRankName || 'مشرف غرفة';
  const cleanRankColor = resolvedRankColor || '#06B6D4';
  const durDays = Math.max(0, Math.min(3650, Number(durationDays ?? 30) || 0));
  const expiresAt = durDays > 0 ? Date.now() + durDays * 86400000 : null;

  if (resolvedPerms.length === 0 && !roleId) {
    db.prepare(`DELETE FROM RoomModerators WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
  } else {
    const capKick = typeof max_kick_minutes === 'number' ? Math.max(0, Math.floor(max_kick_minutes)) : null;
    const capBan = typeof max_ban_minutes === 'number' ? Math.max(0, Math.floor(max_ban_minutes)) : null;
    const capMute = typeof max_mute_minutes === 'number' ? Math.max(0, Math.floor(max_mute_minutes)) : null;
    db.prepare(
      `INSERT INTO RoomModerators (room_id, user_id, permissions_json, rank_name, rank_color, duration_days, expires_at, assigned_by, max_kick_minutes, max_ban_minutes, max_mute_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(room_id, user_id) DO UPDATE SET
         permissions_json = excluded.permissions_json,
         rank_name = excluded.rank_name,
         rank_color = excluded.rank_color,
         duration_days = excluded.duration_days,
         expires_at = excluded.expires_at,
         assigned_by = excluded.assigned_by,
         max_kick_minutes = COALESCE(excluded.max_kick_minutes, RoomModerators.max_kick_minutes),
         max_ban_minutes = COALESCE(excluded.max_ban_minutes, RoomModerators.max_ban_minutes),
         max_mute_minutes = COALESCE(excluded.max_mute_minutes, RoomModerators.max_mute_minutes)`
    ).run(roomId, tid, JSON.stringify(resolvedPerms), cleanRankName, cleanRankColor, durDays, expiresAt, req.authUser!.id, capKick, capBan, capMute);
    const durText = durDays > 0 ? `لمدة ${durDays} يوم` : 'دائمة';
    createNotification(
      tid,
      'system',
      `تعيين رتبة ${cleanRankName}`,
      `تم تعيينك برتبة (${cleanRankName}) في الغرفة بصلاحية ${durText}.`,
      `chat:${roomId}`,
      roomId
    );
  }
  broadcastRoomPresence(roomId);
  res.json({ ok: true });
});

router.post('/rooms/:id/invites', requireAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const { userId, allow } = req.body as { userId?: number; allow?: boolean };
  const room = db.prepare(`SELECT name, owner_id FROM Rooms WHERE id = ?`).get(roomId) as
    | { name: string; owner_id: number | null }
    | undefined;
  if (!room) {
    res.status(404).json({ error: 'الغرفة غير موجودة' });
    return;
  }
  const perms = getRoomModeratorPermissions(roomId, req.authUser!.id);
  if (req.authUser!.is_site_owner !== 1 && room.owner_id !== req.authUser!.id && !perms.includes('room.manage_members')) {
    res.status(403).json({ error: 'لا تملك صلاحية إدارة دعوات الغرفة' });
    return;
  }
  const tid = Number(userId);
  if (allow === false) {
    db.prepare(`DELETE FROM RoomMembers WHERE room_id = ? AND user_id = ?`).run(roomId, tid);
  } else {
    db.prepare(
      `INSERT INTO RoomMembers (room_id, user_id, is_allowed) VALUES (?, ?, 1)
       ON CONFLICT(room_id, user_id) DO UPDATE SET is_allowed = 1, is_banned = 0`
    ).run(roomId, tid);
    db.prepare(`INSERT INTO RoomInvites (room_id, invited_user_id, invited_by, status) VALUES (?, ?, ?, 'accepted')`).run(
      roomId,
      tid,
      req.authUser!.id
    );
    createNotification(tid, 'room_invite', 'دعوة غرفة خاصة', `تمت دعوتك للانضمام إلى "${room.name}"`, `chat:${roomId}`, roomId);
  }
  res.json({ ok: true });
});

// Reports
router.post('/reports', requireAuth, (req: AuthedRequest, res) => {
  const { targetUserId, messageId, roomId, reason } = req.body as {
    targetUserId?: number;
    messageId?: number;
    roomId?: number;
    reason?: string;
  };
  if (!reason || !reason.trim()) {
    res.status(400).json({ error: 'سبب البلاغ مطلوب' });
    return;
  }
  db.prepare(
    `INSERT INTO Reports (reporter_id, target_user_id, message_id, room_id, reason) VALUES (?, ?, ?, ?, ?)`
  ).run(req.authUser!.id, targetUserId || null, messageId || null, roomId || null, reason.trim());
  res.status(201).json({ ok: true });
});

export default router;
