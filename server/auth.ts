import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

export function createSession(userId: number): string {
  const row = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(userId) as
    | { is_site_owner: number }
    | undefined;
  if (row?.is_site_owner === 1) {
    // Strictly allow only one active Site Owner session at a time
    db.prepare(`DELETE FROM Sessions WHERE user_id = ?`).run(userId);
  }
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
  db.prepare(`INSERT INTO Sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`).run(
    tokenHash,
    userId,
    expiresAt
  );
  return rawToken;
}

export function revokeSession(rawToken: string): void {
  const tokenHash = hashToken(rawToken);
  db.prepare(`DELETE FROM Sessions WHERE token_hash = ?`).run(tokenHash);
}

export interface AuthUser {
  id: number;
  public_id: number;
  username: string;
  email: string;
  email_verified: number;
  login_email_verify: number;
  status: string;
  is_site_owner: number;
  is_muted: number;
  muted_until: number | null;
  total_stay_seconds: number;
  permissions: string[];
  roles: Array<{
    id: number;
    name: string;
    color: string;
    icon: string;
    sort_order: number;
    max_kick_minutes?: number;
    max_ban_minutes?: number;
    max_mute_minutes?: number;
    badge_label?: string;
    distinct_style?: string;
  }>;
}

export function getUserWithPermissions(userId: number): AuthUser | null {
  const user = db
    .prepare(
      `SELECT id, COALESCE(public_id, id) as public_id, username, email, email_verified, login_email_verify, status, is_site_owner, is_muted, muted_until, total_stay_seconds
       FROM Users WHERE id = ?`
    )
    .get(userId) as Omit<AuthUser, 'permissions' | 'roles'> | undefined;

  if (!user) return null;

  const roles = db
    .prepare(
      `SELECT r.id, r.name, r.color, r.icon, r.sort_order,
              COALESCE(r.max_kick_minutes, 30) as max_kick_minutes,
              COALESCE(r.max_ban_minutes, 60) as max_ban_minutes,
              COALESCE(r.max_mute_minutes, 30) as max_mute_minutes,
              COALESCE(r.badge_label, '') as badge_label,
              COALESCE(r.distinct_style, 'gold') as distinct_style
       FROM Roles r
       INNER JOIN UserRoles ur ON ur.role_id = r.id
       WHERE ur.user_id = ?
       ORDER BY r.sort_order ASC`
    )
    .all(userId) as AuthUser['roles'];

  let permissions: string[] = [];
  if (user.is_site_owner === 1) {
    const allPerms = db.prepare(`SELECT key FROM Permissions`).all() as Array<{ key: string }>;
    permissions = allPerms.map((p) => p.key);
  } else if (roles.length > 0) {
    const roleIds = roles.map((r) => r.id);
    const placeholders = roleIds.map(() => '?').join(',');
    const rows = db
      .prepare(`SELECT DISTINCT permission_key FROM RolePermissions WHERE role_id IN (${placeholders})`)
      .all(...roleIds) as Array<{ permission_key: string }>;
    permissions = rows.map((r) => r.permission_key);
  }

  return { ...user, roles, permissions };
}

export function verifyTokenToUser(rawToken: string | undefined | null): AuthUser | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(`SELECT user_id, expires_at FROM Sessions WHERE token_hash = ?`)
    .get(tokenHash) as { user_id: number; expires_at: number } | undefined;

  if (!row || row.expires_at < Date.now()) {
    if (row) db.prepare(`DELETE FROM Sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  const user = getUserWithPermissions(row.user_id);
  if (!user) return null;
  if (user.status === 'banned') {
    const bRow = db.prepare(`SELECT banned_until FROM Users WHERE id = ?`).get(user.id) as { banned_until: number | null } | undefined;
    if (bRow?.banned_until && bRow.banned_until <= Date.now()) {
      db.prepare(`UPDATE Users SET status = 'active', banned_until = NULL WHERE id = ?`).run(user.id);
      user.status = 'active';
    } else {
      return null;
    }
  }
  return user;
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    return token || null;
  }
  return null;
}

export function sha256Hex(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeSafeUrl(raw: unknown, allowRelative = true): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  // Reject control chars / whitespace injection
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return '';
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

interface RateBucketEntry {
  count: number;
  resetAt: number;
}
const rateBuckets = new Map<string, RateBucketEntry>();

export function checkRateLimit(bucket: string, key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const compositeKey = `${bucket}:${key}`;
  const entry = rateBuckets.get(compositeKey);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(compositeKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimit(bucket: string, key: string): void {
  rateBuckets.delete(`${bucket}:${key}`);
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    const user = verifyTokenToUser(token);
    if (user) {
      req.authUser = user;
      req.authToken = token;
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const user = verifyTokenToUser(token);
  if (!user) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة' });
    return;
  }
  req.authUser = user;
  req.authToken = token!;
  next();
}

export function requireSiteOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  const verifyOwner = () => {
    if (!req.authUser || req.authUser.is_site_owner !== 1) {
      res.status(403).json({ error: 'هذه الصلاحية حصرية لمالك الموقع فقط' });
      return;
    }
    next();
  };
  if (!req.authUser) {
    requireAuth(req, res, verifyOwner);
    return;
  }
  verifyOwner();
}

export function hasPermission(user: AuthUser, permKey: string): boolean {
  if (user.is_site_owner === 1) return true;
  return user.permissions.includes(permKey);
}

export function requirePermission(permKey: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'غير مصرح' });
      return;
    }
    if (!hasPermission(req.authUser, permKey)) {
      res.status(403).json({ error: 'ليست لديك الصلاحية الكافية لتنفيذ هذا الإجراء' });
      return;
    }
    next();
  };
}

export function getRoomModeratorPermissions(roomId: number, userId: number): string[] {
  const user = getUserWithPermissions(userId);
  if (!user) return [];
  if (user.is_site_owner === 1 || hasPermission(user, 'rooms.manage_all')) {
    return [
      'room.delete_messages',
      'room.clear_chat',
      'room.mute_members',
      'room.kick_members',
      'room.ban_members',
      'room.pin_messages',
      'room.warn_members',
      'room.slow_mode',
      'room.lock_room',
      'room.post_announcements',
      'room.manage_members',
      'room.view_reports',
      'room.manage_competitions',
    ];
  }
  const perms = new Set<string>();
  if (hasPermission(user, 'messages.delete')) perms.add('room.delete_messages');
  if (hasPermission(user, 'rooms.clear_chat')) perms.add('room.clear_chat');
  if (hasPermission(user, 'users.mute')) perms.add('room.mute_members');
  if (hasPermission(user, 'users.kick')) perms.add('room.kick_members');
  if (hasPermission(user, 'users.ban')) perms.add('room.ban_members');
  if (hasPermission(user, 'rooms.pin_messages')) perms.add('room.pin_messages');
  if (hasPermission(user, 'users.warn')) perms.add('room.warn_members');
  if (hasPermission(user, 'rooms.slow_mode')) perms.add('room.slow_mode');
  if (hasPermission(user, 'rooms.lock')) perms.add('room.lock_room');
  if (hasPermission(user, 'reports.view')) perms.add('room.view_reports');

  const room = db.prepare(`SELECT owner_id FROM Rooms WHERE id = ?`).get(roomId) as
    | { owner_id: number | null }
    | undefined;
  if (room && room.owner_id === userId) {
    for (const k of [
      'room.delete_messages',
      'room.clear_chat',
      'room.mute_members',
      'room.kick_members',
      'room.ban_members',
      'room.pin_messages',
      'room.warn_members',
      'room.slow_mode',
      'room.lock_room',
      'room.post_announcements',
      'room.manage_members',
      'room.view_reports',
      'room.manage_competitions',
      'room.assign_moderators',
      'room.edit_settings',
    ]) {
      perms.add(k);
    }
    return Array.from(perms);
  }
  const mod = db
    .prepare(
      `SELECT permissions_json FROM RoomModerators WHERE room_id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > ?)`
    )
    .get(roomId, userId, Date.now()) as { permissions_json: string } | undefined;
  if (mod) {
    try {
      const parsed = JSON.parse(mod.permissions_json);
      if (Array.isArray(parsed)) {
        for (const p of parsed) if (typeof p === 'string') perms.add(p);
      }
    } catch {
      // ignore malformed json
    }
  }
  return Array.from(perms);
}

export interface ModeratorDurationLimits {
  unlimited: boolean;
  maxKickMinutes: number;
  maxBanMinutes: number;
  maxMuteMinutes: number;
}

export function getModeratorDurationLimits(userId: number, roomId?: number): ModeratorDurationLimits {
  const user = getUserWithPermissions(userId);
  if (!user) return { unlimited: false, maxKickMinutes: 0, maxBanMinutes: 0, maxMuteMinutes: 0 };
  if (user.is_site_owner === 1) {
    return { unlimited: true, maxKickMinutes: 0, maxBanMinutes: 0, maxMuteMinutes: 0 };
  }
  const primary = user.roles[0];
  let maxKick = primary?.max_kick_minutes ?? 30;
  let maxBan = primary?.max_ban_minutes ?? 60;
  let maxMute = primary?.max_mute_minutes ?? 30;

  if (roomId) {
    const rm = db
      .prepare(
        `SELECT max_kick_minutes, max_ban_minutes, max_mute_minutes
         FROM RoomModerators
         WHERE room_id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > ?)`
      )
      .get(roomId, userId, Date.now()) as
      | { max_kick_minutes: number | null; max_ban_minutes: number | null; max_mute_minutes: number | null }
      | undefined;
    if (rm) {
      if (typeof rm.max_kick_minutes === 'number') maxKick = Math.max(maxKick, rm.max_kick_minutes);
      if (typeof rm.max_ban_minutes === 'number') maxBan = Math.max(maxBan, rm.max_ban_minutes);
      if (typeof rm.max_mute_minutes === 'number') maxMute = Math.max(maxMute, rm.max_mute_minutes);
    }
  }
  return { unlimited: false, maxKickMinutes: maxKick, maxBanMinutes: maxBan, maxMuteMinutes: maxMute };
}

export function canViewUserReports(user: AuthUser | null | undefined, roomId?: number): boolean {
  if (!user) return false;
  if (user.is_site_owner === 1) return true;
  if (hasPermission(user, 'reports.view') || hasPermission(user, 'reports.manage') || hasPermission(user, 'admin.panel')) {
    return true;
  }
  if (roomId) {
    const roomPerms = getRoomModeratorPermissions(roomId, user.id);
    if (roomPerms.length > 0) return true;
  } else {
    const hasAnyRoomMod = db
      .prepare(`SELECT 1 FROM RoomModerators WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`)
      .get(user.id, Date.now());
    if (hasAnyRoomMod) return true;
  }
  return false;
}

export const RADIO_MOD_PERMISSIONS = [
  'radio.control',
  'radio.upload',
  'radio.edit',
  'radio.delete',
  'radio.schedule',
] as const;

export function getRadioModeratorPermissions(userId: number): string[] {
  const user = getUserWithPermissions(userId);
  if (!user) return [];
  if (user.is_site_owner === 1 || hasPermission(user, 'radio.manage')) {
    return [...RADIO_MOD_PERMISSIONS];
  }
  const perms = new Set<string>();
  for (const key of RADIO_MOD_PERMISSIONS) {
    if (user.permissions.includes(key)) {
      perms.add(key);
    }
  }
  const row = db
    .prepare(`SELECT permissions_json FROM RadioModerators WHERE user_id = ?`)
    .get(userId) as { permissions_json: string } | undefined;
  if (row) {
    try {
      const parsed = JSON.parse(row.permissions_json);
      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (typeof p === 'string' && (RADIO_MOD_PERMISSIONS as readonly string[]).includes(p)) {
            perms.add(p);
          }
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }
  return Array.from(perms);
}

export function hasRadioPermission(user: AuthUser, permKey: string): boolean {
  if (user.is_site_owner === 1 || hasPermission(user, 'radio.manage')) return true;
  return getRadioModeratorPermissions(user.id).includes(permKey);
}

export function requireRadioPermission(permKey: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'غير مصرح' });
      return;
    }
    if (!hasRadioPermission(req.authUser, permKey)) {
      res.status(403).json({ error: 'ليست لديك صلاحية إدارة الراديو لهذا الإجراء' });
      return;
    }
    next();
  };
}

