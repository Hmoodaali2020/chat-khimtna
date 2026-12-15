import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import Database from 'better-sqlite3';
import { Router } from 'express';
import { dataDir, db, dbPath, mediaUploadsDir } from '../db.ts';
import {
  type AuthedRequest,
  getModeratorDurationLimits,
  hasPermission,
  requireAuth,
  requirePermission,
  requireSiteOwner,
  sanitizeSafeUrl,
} from '../auth.ts';
import { addXpAndCheckLevel, createNotification, evaluateBadges } from '../engine.ts';
import { broadcastAll, broadcastRoom, emitRoomSystemMessage, getOnlineUserIds, getRoomOnlineCount, getUserActiveRoomIds, sendToUser } from '../ws.ts';
import { DEFAULT_HOME_CONTENT, getHomeContentConfig } from './authAndUsers.ts';
import { isValidSiteThemePair, resolveSiteTheme } from '../../src/constants/siteThemes.ts';
import { fulfillFirstTenPackageForUser, fulfillJodCoinPackageForUser } from '../storeBundles.ts';
import { parsePerksJson } from '../../src/constants/chatPerks.ts';

const router = Router();

const cmsMediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, mediaUploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png';
      cb(null, `cms_${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
    cb(null, ok);
  },
});

const dbRestoreUpload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 150 * 1024 * 1024 },
});

router.use(requireAuth);

function getActorManageableRoleIds(actor: NonNullable<AuthedRequest['authUser']>): Set<number> | null {
  if (actor.is_site_owner === 1) return null; // Unrestricted (except Site Owner lock)
  const actorMin = db
    .prepare(
      `SELECT MIN(r.sort_order) as m FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = ?`
    )
    .get(actor.id) as { m: number | null } | undefined;
  const minOrder = actorMin?.m ?? 9999;
  const rows = db
    .prepare(
      `SELECT DISTINCT rmt.target_role_id as id
       FROM RoleManageableTargets rmt
       INNER JOIN UserRoles ur ON ur.role_id = rmt.manager_role_id
       INNER JOIN Roles tr ON tr.id = rmt.target_role_id
       WHERE ur.user_id = ? AND tr.name != 'مالك الموقع' AND tr.sort_order > ?`
    )
    .all(actor.id, minOrder) as Array<{ id: number }>;
  return new Set(rows.map((r) => r.id));
}

// Overview KPIs & interactive chart data (Daily / Weekly / Monthly)
router.get('/overview', requirePermission('admin.panel'), (req, res) => {
  const period = req.query.period === 'weekly' || req.query.period === 'monthly' ? req.query.period : 'daily';
  const now = Date.now();
  const dayMs = 86400000;
  const count = (sql: string, ...args: unknown[]) =>
    (db.prepare(sql).get(...args) as { c: number }).c;

  const stats = {
    totalUsers: count(`SELECT COUNT(*) as c FROM Users`),
    onlineUsers: getOnlineUserIds().length,
    totalRooms: count(`SELECT COUNT(*) as c FROM Rooms`),
    totalMessages: count(`SELECT COUNT(*) as c FROM Messages WHERE is_deleted = 0`),
    totalGiftsSent: count(`SELECT COUNT(*) as c FROM GiftTransactions`),
    totalCoinsCirculating: (db.prepare(`SELECT COALESCE(SUM(balance), 0) as c FROM Wallets`).get() as { c: number }).c,
    platformCommission: (db.prepare(`SELECT balance FROM PlatformWallet WHERE id = 1`).get() as { balance: number } | undefined)?.balance || 0,
    newUsersToday: count(`SELECT COUNT(*) as c FROM Users WHERE created_at >= ?`, now - dayMs),
    activeSubscriptions: count(`SELECT COUNT(*) as c FROM UserSubscriptions WHERE status = 'active' AND ends_at > ?`, now),
    totalCompetitions: count(`SELECT COUNT(*) as c FROM Competitions`),
    totalBadgesAwarded: count(`SELECT COUNT(*) as c FROM UserBadges`),
    totalStayHours: Math.round(
      ((db.prepare(`SELECT COALESCE(SUM(total_stay_seconds), 0) as c FROM Users`).get() as { c: number }).c || 0) / 3600
    ),
    radioTracksCount: count(`SELECT COUNT(*) as c FROM RadioTracks`),
    openReportsCount: count(`SELECT COUNT(*) as c FROM Reports WHERE status = 'open'`),
  };

  const chartDays: Array<{ label: string; messages: number; gifts: number; registrations: number }> = [];
  if (period === 'daily') {
    for (let i = 6; i >= 0; i--) {
      const start = new Date(now - i * dayMs);
      start.setUTCHours(0, 0, 0, 0);
      const sMs = start.getTime();
      const eMs = sMs + dayMs;
      chartDays.push({
        label: `${start.getUTCMonth() + 1}/${start.getUTCDate()}`,
        messages: count(`SELECT COUNT(*) as c FROM Messages WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        gifts: count(`SELECT COUNT(*) as c FROM GiftTransactions WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        registrations: count(`SELECT COUNT(*) as c FROM Users WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
      });
    }
  } else if (period === 'weekly') {
    for (let w = 3; w >= 0; w--) {
      const eMs = now - w * 7 * dayMs;
      const sMs = eMs - 7 * dayMs;
      chartDays.push({
        label: `أسبوع ${4 - w}`,
        messages: count(`SELECT COUNT(*) as c FROM Messages WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        gifts: count(`SELECT COUNT(*) as c FROM GiftTransactions WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        registrations: count(`SELECT COUNT(*) as c FROM Users WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
      });
    }
  } else {
    for (let m = 5; m >= 0; m--) {
      const eMs = now - m * 30 * dayMs;
      const sMs = eMs - 30 * dayMs;
      const dt = new Date(eMs);
      chartDays.push({
        label: `${dt.getUTCMonth() + 1}/${dt.getUTCFullYear() % 100}`,
        messages: count(`SELECT COUNT(*) as c FROM Messages WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        gifts: count(`SELECT COUNT(*) as c FROM GiftTransactions WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
        registrations: count(`SELECT COUNT(*) as c FROM Users WHERE created_at >= ? AND created_at < ?`, sMs, eMs),
      });
    }
  }

  const moderatorActivity = db
    .prepare(
      `SELECT u.id, u.username, p.display_name, r.name as role_name, r.color as role_color,
              (SELECT COUNT(*) FROM ModerationLogs ml WHERE ml.actor_user_id = u.id) as actions_count,
              (SELECT COUNT(*) FROM Messages m WHERE m.user_id = u.id AND m.is_deleted = 0) as messages_count
       FROM Users u
       INNER JOIN Profiles p ON p.user_id = u.id
       INNER JOIN UserRoles ur ON ur.user_id = u.id
       INNER JOIN Roles r ON r.id = ur.role_id
       WHERE r.name != 'عضو عادي'
       GROUP BY u.id
       ORDER BY actions_count DESC, messages_count DESC
       LIMIT 15`
    )
    .all();

  res.json({ stats, chartDays, period, moderatorActivity });
});

// Users Management
router.get('/users', requirePermission('users.view'), (req, res) => {
  const q = typeof req.query.q === 'string' ? `%${req.query.q.trim()}%` : '%';
  const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;
  const rows = db
    .prepare(
      `SELECT u.id, COALESCE(u.public_id, u.id) as public_id, u.username, u.email, u.email_verified, u.status, u.banned_until, u.is_site_owner, u.is_muted, u.muted_until,
              u.total_stay_seconds, u.last_active_at, u.created_at,
              p.display_name, p.avatar_url, p.bio, p.active_flag_code,
              w.balance, w.total_earned, w.total_spent,
              ue.xp, ue.current_level_id, l.name as level_name, l.color as level_color,
              (SELECT COUNT(*) FROM Reports rep WHERE rep.target_user_id = u.id) as reports_count,
              (SELECT COUNT(*) FROM UserWarnings uw WHERE uw.user_id = u.id) as warnings_count,
              (SELECT r.id FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as primary_role_id,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as primary_role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as primary_role_color
       FROM Users u
       INNER JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN Wallets w ON w.user_id = u.id
       LEFT JOIN UserExperience ue ON ue.user_id = u.id
       LEFT JOIN Levels l ON l.id = ue.current_level_id
       WHERE (u.username LIKE ? OR u.email LIKE ? OR p.display_name LIKE ? OR CAST(COALESCE(u.public_id, u.id) AS TEXT) LIKE ?)
         AND (? IS NULL OR u.status = ?)
       ORDER BY u.id DESC LIMIT 200`
    )
    .all(q, q, q, q, status, status) as Array<Record<string, unknown>>;
  const onlineSet = new Set(getOnlineUserIds());
  res.json({ users: rows.map((u) => ({ ...u, is_online: onlineSet.has(Number(u.id)) })) });
});

router.get('/users/:id/details', requirePermission('users.view'), (req, res) => {
  const uid = Number(req.params.id);
  const badges = db
    .prepare(`SELECT b.*, ub.awarded_at FROM UserBadges ub INNER JOIN Badges b ON b.id = ub.badge_id WHERE ub.user_id = ?`)
    .all(uid);
  const effects = db
    .prepare(
      `SELECT ume.*, me.name, me.css_class FROM UserMessageEffects ume INNER JOIN MessageEffects me ON me.key = ume.effect_key WHERE ume.user_id = ?`
    )
    .all(uid);
  const walletTx = db
    .prepare(`SELECT * FROM WalletTransactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`)
    .all(uid);
  const modLogs = db
    .prepare(
      `SELECT ml.*, ap.display_name as actor_name, r.name as room_name FROM ModerationLogs ml
       LEFT JOIN Profiles ap ON ap.user_id = ml.actor_user_id
       LEFT JOIN Rooms r ON r.id = ml.room_id
       WHERE ml.target_user_id = ? ORDER BY ml.created_at DESC LIMIT 40`
    )
    .all(uid);
  const giftTx = db
    .prepare(
      `SELECT gt.*, g.name as gift_name, g.icon as gift_icon, sp.display_name as sender_name, rp.display_name as receiver_name
       FROM GiftTransactions gt
       INNER JOIN Gifts g ON g.id = gt.gift_id
       LEFT JOIN Profiles sp ON sp.user_id = gt.sender_id
       LEFT JOIN Profiles rp ON rp.user_id = gt.receiver_id
       WHERE gt.sender_id = ? OR gt.receiver_id = ? ORDER BY gt.created_at DESC LIMIT 40`
    )
    .all(uid, uid);
  const activityLogs = db
    .prepare(`SELECT * FROM ActivityLogs WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`)
    .all(uid);
  const reports = db
    .prepare(
      `SELECT r.*, rp.display_name as reporter_name FROM Reports r LEFT JOIN Profiles rp ON rp.user_id = r.reporter_id WHERE r.target_user_id = ? ORDER BY r.created_at DESC LIMIT 30`
    )
    .all(uid);

  res.json({ badges, effects, walletTx, modLogs, giftTx, activityLogs, reports });
});

router.patch('/users/:id', requirePermission('users.manage'), (req: AuthedRequest, res) => {
  const uid = Number(req.params.id);
  const target = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(uid) as { is_site_owner: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  if (target.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن لأي مشرف تعديل حساب مالك الموقع' });
    return;
  }

  const {
    username,
    email,
    email_verified,
    public_id,
    display_name,
    bio,
    status_text,
    level_id,
    role_id,
    coin_delta,
    coinsDelta,
    set_balance,
    status,
    ban_minutes,
    kick,
    is_muted,
    mute_minutes,
    reason,
  } = req.body as Record<string, unknown>;
  const resolvedCoinDelta = typeof coin_delta === 'number' ? coin_delta : typeof coinsDelta === 'number' ? coinsDelta : 0;
  const actorLimits = getModeratorDurationLimits(req.authUser!.id);

  const reservedSet = new Set(['boss', 'شيخ الخيمه', 'شيخ الخيمة', 'مالك الموقع']);
  const now = Date.now();
  try {
    db.transaction(() => {
      if (typeof public_id === 'number' && Number.isSafeInteger(public_id) && public_id >= 1) {
        if (req.authUser!.is_site_owner !== 1 && !hasPermission(req.authUser!, 'users.edit_public_id')) {
          throw new Error('ليست لديك صلاحية تغيير المعرّف الرقمي للأعضاء');
        }
        if (target.is_site_owner === 1 && public_id !== 1) {
          throw new Error('معرّف مالك الموقع مقفل نهائياً على الرقم 1');
        }
        if (target.is_site_owner !== 1 && public_id === 1) {
          throw new Error('المعرّف الرقمي 1 محجوز حصرياً لمالك الموقع');
        }
        const dup = db.prepare(`SELECT id FROM Users WHERE public_id = ? AND id != ?`).get(public_id, uid);
        if (dup) {
          throw new Error(`المعرّف الرقمي #${public_id} مستخدم بالفعل من عضو آخر`);
        }
        db.prepare(`UPDATE Users SET public_id = ? WHERE id = ?`).run(public_id, uid);
      }
      if (typeof email_verified === 'boolean') {
        db.prepare(
          `UPDATE Users SET email_verified = ?, verification_code = NULL, email_verify_code_hash = NULL, email_verify_token = NULL WHERE id = ?`
        ).run(email_verified ? 1 : 0, uid);
      }
      if (typeof username === 'string' && username.trim()) {
        const cleanU = username.trim();
        if (target.is_site_owner !== 1 && reservedSet.has(cleanU.toLowerCase())) {
          throw new Error('هذا الاسم محجوز لمالك الموقع');
        }
        if (target.is_site_owner === 1 && cleanU.toUpperCase() !== 'BOSS') {
          throw new Error('اسم مستخدم مالك الموقع مقفل على BOSS');
        }
        db.prepare(`UPDATE Users SET username = ? WHERE id = ?`).run(cleanU, uid);
      }
      if (typeof email === 'string' && email.trim()) {
        db.prepare(`UPDATE Users SET email = ? WHERE id = ?`).run(email.trim().toLowerCase(), uid);
      }
      if (typeof display_name === 'string' || typeof bio === 'string' || typeof status_text === 'string') {
        const cleanD = typeof display_name === 'string' && display_name.trim() ? display_name.trim() : null;
        if (target.is_site_owner !== 1 && cleanD && reservedSet.has(cleanD.toLowerCase())) {
          throw new Error('هذا الاسم الظاهر محجوز لمالك الموقع');
        }
        db.prepare(
          `UPDATE Profiles SET
             display_name = COALESCE(?, display_name),
             bio = COALESCE(?, bio),
             status_text = COALESCE(?, status_text)
           WHERE user_id = ?`
        ).run(
          target.is_site_owner === 1 && cleanD ? 'شيخ الخيمه' : cleanD,
          typeof bio === 'string' ? bio : null,
          typeof status_text === 'string' ? status_text : null,
          uid
        );
      }
    if (typeof level_id === 'number') {
      const lvl = db.prepare(`SELECT id, min_xp FROM Levels WHERE id = ?`).get(level_id) as { id: number; min_xp: number } | undefined;
      if (lvl) {
        db.prepare(`UPDATE UserExperience SET current_level_id = ?, xp = MAX(xp, ?) WHERE user_id = ?`).run(lvl.id, lvl.min_xp, uid);
      }
    }
    if (typeof role_id === 'number') {
      const chosen = db.prepare(`SELECT id, name FROM Roles WHERE id = ?`).get(role_id) as
        | { id: number; name: string }
        | undefined;
      if (!chosen) throw new Error('الرتبة المختارة غير موجودة');
      if (target.is_site_owner === 1 && chosen.name !== 'مالك الموقع') {
        throw new Error('لا يمكن تغيير رتبة مالك الموقع');
      }
      if (req.authUser!.is_site_owner !== 1) {
        if (chosen.name === 'مالك الموقع') throw new Error('لا يمكنك منح رتبة مالك الموقع');
        const allowedSet = getActorManageableRoleIds(req.authUser!);
        if (!allowedSet || !allowedSet.has(role_id)) {
          throw new Error('ليست لديك صلاحية التحكم بهذه الرتبة أو منحها');
        }
        const currentTargetRole = db
          .prepare(
            `SELECT r.id, r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = ? ORDER BY r.sort_order ASC LIMIT 1`
          )
          .get(uid) as { id: number; name: string } | undefined;
        if (currentTargetRole && currentTargetRole.name !== 'عضو عادي' && !allowedSet.has(currentTargetRole.id)) {
          throw new Error('لا يمكنك تعديل رتبة عضو يحمل رتبة خارج نطاق صلاحياتك');
        }
      }
      db.prepare(`DELETE FROM UserRoles WHERE user_id = ?`).run(uid);
      db.prepare(`INSERT INTO UserRoles (user_id, role_id, assigned_by) VALUES (?, ?, ?)`).run(uid, role_id, req.authUser!.id);
    }
    if (resolvedCoinDelta !== 0) {
      db.prepare(`UPDATE Wallets SET balance = MAX(0, balance + ?), updated_at = ? WHERE user_id = ?`).run(resolvedCoinDelta, now, uid);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'admin_adjust', ?)`).run(
        uid,
        resolvedCoinDelta,
        String(reason || (resolvedCoinDelta > 0 ? 'إضافة رصيد إدارية' : 'خصم رصيد إداري'))
      );
    }
    if (typeof set_balance === 'number') {
      db.prepare(`UPDATE Wallets SET balance = MAX(0, ?), updated_at = ? WHERE user_id = ?`).run(set_balance, now, uid);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'admin_set', 'تعيين الرصيد من الإدارة')`).run(
        uid,
        set_balance
      );
    }
    if (status === 'active' || status === 'banned' || status === 'kicked') {
      const banMins = Math.max(0, Number(ban_minutes) || 0);
      if (status === 'banned' && !actorLimits.unlimited) {
        if (actorLimits.maxBanMinutes <= 0) {
          throw new Error('ليست لديك صلاحية الحظر وفق حدود رتبتك');
        }
        if (banMins === 0 || banMins > actorLimits.maxBanMinutes) {
          throw new Error(`الحد الأقصى لمدة الحظر المسموح لرتبتك هو ${actorLimits.maxBanMinutes} دقيقة`);
        }
      }
      const bannedUntil = status === 'banned' && banMins > 0 ? now + banMins * 60000 : null;
      db.prepare(`UPDATE Users SET status = ?, banned_until = ? WHERE id = ?`).run(status, bannedUntil, uid);
      if (status === 'banned' || status === 'kicked') {
        db.prepare(`DELETE FROM Sessions WHERE user_id = ?`).run(uid);
      }
      db.prepare(
        `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason, duration_minutes, expires_at) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        status === 'banned' ? 'site_ban' : status === 'active' ? 'site_unban' : 'site_kick',
        uid,
        req.authUser!.id,
        String(reason || 'إجراء إداري'),
        status === 'banned' ? banMins : 0,
        bannedUntil
      );
    }
    if (kick === true) {
      db.prepare(`DELETE FROM Sessions WHERE user_id = ?`).run(uid);
      db.prepare(`INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES ('site_kick', ?, ?, ?)`).run(
        uid,
        req.authUser!.id,
        String(reason || 'طرد إداري من المنصة')
      );
    }
    if (typeof is_muted === 'boolean') {
      const mins = Math.max(0, Number(mute_minutes) || 0);
      if (is_muted && !actorLimits.unlimited) {
        if (actorLimits.maxMuteMinutes <= 0) {
          throw new Error('ليست لديك صلاحية الكتم وفق حدود رتبتك');
        }
        if (mins === 0 || mins > actorLimits.maxMuteMinutes) {
          throw new Error(`الحد الأقصى لمدة الكتم المسموح لرتبتك هو ${actorLimits.maxMuteMinutes} دقيقة`);
        }
      }
      const until = is_muted && mins > 0 ? now + mins * 60000 : null;
      db.prepare(`UPDATE Users SET is_muted = ?, muted_until = ? WHERE id = ?`).run(is_muted ? 1 : 0, until, uid);
      db.prepare(
        `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason, duration_minutes, expires_at) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(is_muted ? 'site_mute' : 'site_unmute', uid, req.authUser!.id, String(reason || ''), mins, until);
    }

    db.prepare(`INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES ('admin_edit_user', ?, ?, ?)`).run(
      uid,
      req.authUser!.id,
      String(reason || 'تحديث بيانات الحساب')
    );
  })();

  const activeRooms = getUserActiveRoomIds(uid);
  if (activeRooms.length > 0) {
    const actorProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(req.authUser!.id) as
      | { display_name: string }
      | undefined;
    const targetProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as
      | { display_name: string }
      | undefined;
    const actorName = actorProf?.display_name || req.authUser!.username;
    const targetName = targetProf?.display_name || `عضو #${uid}`;

    const modMessages: string[] = [];
    if (status === 'banned') {
      modMessages.push(`⛔ قام المشرف (${actorName}) بحظر (${targetName}) على مستوى المنصة`);
    } else if (status === 'kicked' || kick === true) {
      modMessages.push(`🚪 قام المشرف (${actorName}) بطرد (${targetName}) من المنصة`);
    } else if (status === 'active') {
      modMessages.push(`✅ قام المشرف (${actorName}) بإعادة تفعيل حساب (${targetName})`);
    }
    if (typeof is_muted === 'boolean') {
      const mins = Number(mute_minutes) || 0;
      modMessages.push(
        is_muted
          ? `🔇 قام المشرف (${actorName}) بكتم (${targetName}) ${mins > 0 ? `لمدة ${mins} دقيقة` : 'بشكل دائم'}`
          : `🔊 قام المشرف (${actorName}) بفك الكتم عن (${targetName})`
      );
    }
    for (const rId of activeRooms) {
      for (const mTxt of modMessages) {
        emitRoomSystemMessage(rId, mTxt, 'mod_action');
      }
    }
  }

  } catch (err) {
    const msg = (err as Error).message;
    const statusCode = msg.includes('صلاحية') || msg.includes('محجوز') || msg.includes('لا يمكنك') || msg.includes('لا يمكن') ? 403 : 400;
    res.status(statusCode).json({ error: msg });
    return;
  }

  if (kick === true || status === 'banned' || status === 'kicked') {
    sendToUser(uid, 'account:kicked', { reason: String(reason || 'إجراء إداري من الإدارة') });
  }

  res.json({ ok: true });
});

// Send formal warning to a user from Admin Panel
router.post('/users/:id/warn', (req: AuthedRequest, res) => {
  const canWarn =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'users.warn') ||
    hasPermission(req.authUser!, 'users.manage');
  if (!canWarn) {
    res.status(403).json({ error: 'ليست لديك صلاحية توجيه تنبيهات للأعضاء' });
    return;
  }
  const uid = Number(req.params.id);
  const target = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(uid) as { is_site_owner: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  if (target.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن تنبيه مالك الموقع' });
    return;
  }
  const reason = String((req.body as { reason?: string }).reason || '').trim().slice(0, 400) || 'يرجى الالتزام بقوانين منصة خيمتنا.';
  db.prepare(`INSERT INTO UserWarnings (user_id, room_id, actor_user_id, reason) VALUES (?, NULL, ?, ?)`).run(
    uid,
    req.authUser!.id,
    reason
  );
  db.prepare(`INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES ('site_warn', ?, ?, ?)`).run(
    uid,
    req.authUser!.id,
    reason
  );
  createNotification(uid, 'warning', 'تنبيه إداري رسمي', reason, 'profile');
  sendToUser(uid, 'user:warning', { reason, from: req.authUser!.username, createdAt: Date.now() });
  res.json({ ok: true });
});

// Grant / Revoke Badges
router.post('/users/:id/badges', requirePermission('badges.manage'), (req: AuthedRequest, res) => {
  const uid = Number(req.params.id);
  const target = db.prepare(`SELECT is_site_owner FROM Users WHERE id = ?`).get(uid) as
    | { is_site_owner: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  if (target.is_site_owner === 1 && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'لا يمكن لأي مشرف منح أو سحب أوسمة مالك الموقع' });
    return;
  }
  const { badgeId, revoke } = req.body as { badgeId?: number; revoke?: boolean };
  const badge = db.prepare(`SELECT name FROM Badges WHERE id = ?`).get(Number(badgeId)) as { name: string } | undefined;
  if (revoke) {
    db.prepare(`DELETE FROM UserBadges WHERE user_id = ? AND badge_id = ?`).run(uid, Number(badgeId));
    db.prepare(
      `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES ('revoke_badge', ?, ?, ?)`
    ).run(uid, req.authUser!.id, `سحب وسام: ${badge?.name || badgeId}`);
  } else {
    db.prepare(`INSERT OR IGNORE INTO UserBadges (user_id, badge_id, awarded_by) VALUES (?, ?, ?)`).run(
      uid,
      Number(badgeId),
      req.authUser!.id
    );
    if (badge) {
      createNotification(uid, 'badge_unlocked', 'وسام من الإدارة!', `منحتك الإدارة وسام "${badge.name}"`, 'badges', Number(badgeId));
    }
    evaluateBadges(uid);
  }
  res.json({ ok: true });
});

// Exclusive Message Effects (SITE OWNER ONLY)
router.get('/effects', requirePermission('admin.panel'), (_req, res) => {
  const effects = db.prepare(`SELECT * FROM MessageEffects`).all();
  const assignments = db
    .prepare(
      `SELECT ume.*, u.username, p.display_name, me.name as effect_name, me.preview_color
       FROM UserMessageEffects ume
       INNER JOIN Users u ON u.id = ume.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       INNER JOIN MessageEffects me ON me.key = ume.effect_key
       ORDER BY ume.granted_at DESC`
    )
    .all();
  res.json({ effects, assignments });
});

router.post('/effects/grant', requireSiteOwner, (req: AuthedRequest, res) => {
  const { userId, effectKey, durationDays, isDefault, revoke } = req.body as {
    userId?: number;
    effectKey?: string;
    durationDays?: number;
    isDefault?: boolean;
    revoke?: boolean;
  };
  const uid = Number(userId);
  if (!uid || !effectKey) {
    res.status(400).json({ error: 'يرجى تحديد المستخدم والتأثير' });
    return;
  }

  if (revoke) {
    db.prepare(`DELETE FROM UserMessageEffects WHERE user_id = ? AND effect_key = ?`).run(uid, effectKey);
    res.json({ ok: true });
    return;
  }

  const expiresAt = durationDays && durationDays > 0 ? Date.now() + durationDays * 86400000 : null;
  if (isDefault) {
    db.prepare(`UPDATE UserMessageEffects SET is_default = 0 WHERE user_id = ?`).run(uid);
  }
  db.prepare(
    `INSERT INTO UserMessageEffects (user_id, effect_key, is_default, expires_at, granted_by)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, effect_key) DO UPDATE SET is_default = excluded.is_default, expires_at = excluded.expires_at`
  ).run(uid, effectKey, isDefault ? 1 : 0, expiresAt, req.authUser!.id);

  createNotification(uid, 'system', 'مؤثر رسالة حصري!', 'منحك مالك الموقع مؤثراً بصرياً جديداً لرسائلك في الدردشة.', 'chat');
  res.json({ ok: true });
});

// Roles & Permissions CRUD + Delegated Role Control Matrix
router.get('/roles', (req: AuthedRequest, res) => {
  const canView =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'admin.panel') ||
    hasPermission(req.authUser!, 'roles.manage');
  if (!canView) {
    res.status(403).json({ error: 'ليست لديك صلاحية عرض الرتب والصلاحيات' });
    return;
  }
  const roles = db.prepare(`SELECT * FROM Roles ORDER BY sort_order ASC`).all() as Array<{ id: number }>;
  const permissions = db.prepare(`SELECT * FROM Permissions ORDER BY category ASC`).all();
  const rp = db.prepare(`SELECT * FROM RolePermissions`).all() as Array<{ role_id: number; permission_key: string }>;
  const rmt = db.prepare(`SELECT manager_role_id, target_role_id FROM RoleManageableTargets`).all() as Array<{
    manager_role_id: number;
    target_role_id: number;
  }>;
  const actorAllowed = getActorManageableRoleIds(req.authUser!);
  const enriched = roles.map((r) => ({
    ...r,
    permissions: rp.filter((x) => x.role_id === r.id).map((x) => x.permission_key),
    manageable_role_ids: rmt.filter((x) => x.manager_role_id === r.id).map((x) => x.target_role_id),
  }));
  res.json({
    roles: enriched,
    permissions,
    actorManageableRoleIds: actorAllowed === null ? roles.map((r) => r.id) : Array.from(actorAllowed),
  });
});

router.post('/roles', requireSiteOwner, (req, res) => {
  const {
    name,
    color,
    icon,
    sort_order,
    permissions,
    manageable_role_ids,
    max_kick_minutes,
    max_ban_minutes,
    max_mute_minutes,
    badge_label,
    distinct_style,
  } = req.body as {
    name?: string;
    color?: string;
    icon?: string;
    sort_order?: number;
    permissions?: string[];
    manageable_role_ids?: number[];
    max_kick_minutes?: number;
    max_ban_minutes?: number;
    max_mute_minutes?: number;
    badge_label?: string;
    distinct_style?: string;
  };
  if (!name || !name.trim()) {
    res.status(400).json({ error: 'اسم الرتبة مطلوب' });
    return;
  }
  const allowedStyles = new Set(['gold', 'ruby', 'emerald', 'sapphire', 'amethyst', 'obsidian']);
  const safeStyle = typeof distinct_style === 'string' && allowedStyles.has(distinct_style) ? distinct_style : 'gold';
  const info = db
    .prepare(
      `INSERT INTO Roles (name, color, icon, sort_order, is_system, max_kick_minutes, max_ban_minutes, max_mute_minutes, badge_label, distinct_style)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
    )
    .run(
      name.trim(),
      color || '#D4AF37',
      icon || 'shield',
      Number(sort_order) || 50,
      Math.max(0, Math.floor(Number(max_kick_minutes ?? 30))),
      Math.max(0, Math.floor(Number(max_ban_minutes ?? 60))),
      Math.max(0, Math.floor(Number(max_mute_minutes ?? 30))),
      typeof badge_label === 'string' ? badge_label.trim().slice(0, 40) : '',
      safeStyle
    );
  const roleId = Number(info.lastInsertRowid);
  if (Array.isArray(permissions)) {
    const validKeys = new Set(
      (db.prepare(`SELECT key FROM Permissions`).all() as Array<{ key: string }>).map((r) => r.key)
    );
    const stmt = db.prepare(`INSERT OR IGNORE INTO RolePermissions (role_id, permission_key) VALUES (?, ?)`);
    for (const p of permissions) {
      if (typeof p === 'string' && validKeys.has(p)) stmt.run(roleId, p);
    }
  }
  if (Array.isArray(manageable_role_ids)) {
    const ownerRole = db.prepare(`SELECT id FROM Roles WHERE name = 'مالك الموقع' LIMIT 1`).get() as { id: number } | undefined;
    const mStmt = db.prepare(`INSERT OR IGNORE INTO RoleManageableTargets (manager_role_id, target_role_id) VALUES (?, ?)`);
    for (const tid of manageable_role_ids) {
      const n = Number(tid);
      if (Number.isSafeInteger(n) && n > 0 && n !== roleId && n !== ownerRole?.id) {
        mStmt.run(roleId, n);
      }
    }
  }
  res.status(201).json({ id: roleId });
});

router.patch('/roles/:id', requireSiteOwner, (req, res) => {
  const roleId = Number(req.params.id);
  const {
    name,
    color,
    icon,
    sort_order,
    permissions,
    manageable_role_ids,
    max_kick_minutes,
    max_ban_minutes,
    max_mute_minutes,
    badge_label,
    distinct_style,
  } = req.body as {
    name?: string;
    color?: string;
    icon?: string;
    sort_order?: number;
    permissions?: string[];
    manageable_role_ids?: number[];
    max_kick_minutes?: number;
    max_ban_minutes?: number;
    max_mute_minutes?: number;
    badge_label?: string;
    distinct_style?: string;
  };
  const existing = db.prepare(`SELECT name FROM Roles WHERE id = ?`).get(roleId) as { name: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'الرتبة غير موجودة' });
    return;
  }
  const allowedStyles = new Set(['gold', 'ruby', 'emerald', 'sapphire', 'amethyst', 'obsidian']);
  const safeStyle = typeof distinct_style === 'string' && allowedStyles.has(distinct_style) ? distinct_style : null;
  db.prepare(
    `UPDATE Roles SET
       name = COALESCE(?, name),
       color = COALESCE(?, color),
       icon = COALESCE(?, icon),
       sort_order = COALESCE(?, sort_order),
       max_kick_minutes = COALESCE(?, max_kick_minutes),
       max_ban_minutes = COALESCE(?, max_ban_minutes),
       max_mute_minutes = COALESCE(?, max_mute_minutes),
       badge_label = COALESCE(?, badge_label),
       distinct_style = COALESCE(?, distinct_style)
     WHERE id = ?`
  ).run(
    existing.name === 'مالك الموقع' ? null : name?.trim() || null,
    color || null,
    icon || null,
    existing.name === 'مالك الموقع' ? null : typeof sort_order === 'number' ? sort_order : null,
    existing.name === 'مالك الموقع' ? 0 : typeof max_kick_minutes === 'number' ? Math.max(0, Math.floor(max_kick_minutes)) : null,
    existing.name === 'مالك الموقع' ? 0 : typeof max_ban_minutes === 'number' ? Math.max(0, Math.floor(max_ban_minutes)) : null,
    existing.name === 'مالك الموقع' ? 0 : typeof max_mute_minutes === 'number' ? Math.max(0, Math.floor(max_mute_minutes)) : null,
    typeof badge_label === 'string' ? badge_label.trim().slice(0, 40) : null,
    safeStyle,
    roleId
  );

  if (Array.isArray(permissions)) {
    db.prepare(`DELETE FROM RolePermissions WHERE role_id = ?`).run(roleId);
    const stmt = db.prepare(`INSERT OR IGNORE INTO RolePermissions (role_id, permission_key) VALUES (?, ?)`);
    for (const p of permissions) stmt.run(roleId, p);
  }
  if (Array.isArray(manageable_role_ids)) {
    const ownerRole = db.prepare(`SELECT id FROM Roles WHERE name = 'مالك الموقع' LIMIT 1`).get() as { id: number } | undefined;
    db.prepare(`DELETE FROM RoleManageableTargets WHERE manager_role_id = ?`).run(roleId);
    const mStmt = db.prepare(`INSERT OR IGNORE INTO RoleManageableTargets (manager_role_id, target_role_id) VALUES (?, ?)`);
    for (const tid of manageable_role_ids) {
      const n = Number(tid);
      if (Number.isSafeInteger(n) && n > 0 && n !== roleId && n !== ownerRole?.id) {
        mStmt.run(roleId, n);
      }
    }
  }
  res.json({ ok: true });
});

// Focused delegated role assignment endpoint for moderators with roles.manage
router.patch('/users/:id/role', (req: AuthedRequest, res) => {
  const canAssign =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'roles.manage') ||
    hasPermission(req.authUser!, 'users.manage');
  if (!canAssign) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل رتب الأعضاء' });
    return;
  }
  const uid = Number(req.params.id);
  const roleId = Number((req.body as { role_id?: number; roleId?: number }).role_id ?? (req.body as { roleId?: number }).roleId);
  if (!Number.isSafeInteger(uid) || !Number.isSafeInteger(roleId) || roleId <= 0) {
    res.status(400).json({ error: 'بيانات العضو أو الرتبة غير صالحة' });
    return;
  }
  const target = db.prepare(`SELECT id, is_site_owner FROM Users WHERE id = ?`).get(uid) as
    | { id: number; is_site_owner: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  if (target.is_site_owner === 1) {
    res.status(403).json({ error: 'لا يمكن تغيير رتبة مالك الموقع' });
    return;
  }
  const chosen = db.prepare(`SELECT id, name FROM Roles WHERE id = ?`).get(roleId) as
    | { id: number; name: string }
    | undefined;
  if (!chosen) {
    res.status(404).json({ error: 'الرتبة المختارة غير موجودة' });
    return;
  }
  if (chosen.name === 'مالك الموقع') {
    res.status(403).json({ error: 'رتبة مالك الموقع حصرية لـ BOSS فقط' });
    return;
  }
  const allowedSet = getActorManageableRoleIds(req.authUser!);
  if (allowedSet !== null && !allowedSet.has(roleId)) {
    res.status(403).json({ error: 'ليست لديك صلاحية منح هذه الرتبة — خارج نطاق الرتب المخوّلة لك' });
    return;
  }
  if (allowedSet !== null) {
    const currentRole = db
      .prepare(
        `SELECT r.id, r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = ? ORDER BY r.sort_order ASC LIMIT 1`
      )
      .get(uid) as { id: number; name: string } | undefined;
    if (currentRole && currentRole.name !== 'عضو عادي' && !allowedSet.has(currentRole.id)) {
      res.status(403).json({ error: 'لا يمكنك تعديل رتبة عضو يحمل رتبة خارج نطاق صلاحياتك' });
      return;
    }
  }
  db.prepare(`DELETE FROM UserRoles WHERE user_id = ?`).run(uid);
  db.prepare(`INSERT INTO UserRoles (user_id, role_id, assigned_by) VALUES (?, ?, ?)`).run(uid, roleId, req.authUser!.id);
  db.prepare(
    `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES ('assign_role', ?, ?, ?)`
  ).run(uid, req.authUser!.id, `تعيين رتبة: ${chosen.name}`);
  createNotification(uid, 'system', 'تحديث الرتبة', `تم تحديث رتبتك في خيمتنا إلى: ${chosen.name}`, 'profile');
  res.json({ ok: true, role: chosen });
});

router.delete('/roles/:id', requireSiteOwner, (req, res) => {
  const role = db.prepare(`SELECT is_system FROM Roles WHERE id = ?`).get(Number(req.params.id)) as
    | { is_system: number }
    | undefined;
  if (!role || role.is_system === 1) {
    res.status(400).json({ error: 'لا يمكن حذف الرتب الأساسية للنظام' });
    return;
  }
  db.prepare(`DELETE FROM Roles WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Rooms Admin (List with moderators, Assign Owner, Update, Delete)
router.get('/rooms', requirePermission('rooms.manage_all'), (_req, res) => {
  const rooms = db
    .prepare(
      `SELECT r.*, p.display_name as owner_name, u.username as owner_username
       FROM Rooms r
       LEFT JOIN Users u ON u.id = r.owner_id
       LEFT JOIN Profiles p ON p.user_id = r.owner_id
       ORDER BY r.is_private ASC, r.id ASC`
    )
    .all() as Array<Record<string, unknown>>;
  const mods = db
    .prepare(
      `SELECT rm.room_id, rm.user_id, rm.permissions_json, rm.rank_name, rm.rank_color, rm.duration_days, rm.expires_at,
              u.username, p.display_name
       FROM RoomModerators rm
       INNER JOIN Users u ON u.id = rm.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE rm.expires_at IS NULL OR rm.expires_at > ?`
    )
    .all(Date.now()) as Array<Record<string, unknown>>;
  res.json({
    rooms: rooms.map((r) => ({
      ...r,
      online_count: getRoomOnlineCount(Number(r.id)),
      moderators: mods.filter((m) => Number(m.room_id) === Number(r.id)),
    })),
  });
});

router.patch('/rooms/:id', requirePermission('rooms.manage_all'), (req: AuthedRequest, res) => {
  const roomId = Number(req.params.id);
  const {
    name,
    description,
    category,
    color,
    owner_id,
    is_private,
    is_locked,
    flag,
    image_url,
    background_preset,
    background_enabled,
  } = req.body as Record<string, unknown>;
  if (typeof owner_id === 'number' && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'تعيين مالك الغرفة حصري لمالك الموقع' });
    return;
  }
  db.prepare(
    `UPDATE Rooms SET
       name = COALESCE(?, name),
       description = COALESCE(?, description),
       category = COALESCE(?, category),
       color = COALESCE(?, color),
       owner_id = COALESCE(?, owner_id),
       is_private = COALESCE(?, is_private),
       is_locked = COALESCE(?, is_locked),
       flag = COALESCE(?, flag),
       image_url = COALESCE(?, image_url),
       background_preset = COALESCE(?, background_preset),
       background_enabled = COALESCE(?, background_enabled)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim() : null,
    typeof description === 'string' ? description : null,
    typeof category === 'string' ? category : null,
    typeof color === 'string' ? color : null,
    typeof owner_id === 'number' ? owner_id : null,
    typeof is_private === 'boolean' ? (is_private ? 1 : 0) : null,
    typeof is_locked === 'boolean' ? (is_locked ? 1 : 0) : null,
    typeof flag === 'string' ? flag.trim().slice(0, 12) : null,
    typeof image_url === 'string' ? sanitizeSafeUrl(image_url, true) : null,
    typeof background_preset === 'string' ? background_preset.trim().slice(0, 40) : null,
    typeof background_enabled === 'boolean'
      ? (background_enabled ? 1 : 0)
      : typeof background_enabled === 'number'
        ? (background_enabled ? 1 : 0)
        : null,
    roomId
  );
  if (typeof owner_id === 'number') {
    db.prepare(`INSERT OR IGNORE INTO RoomMembers (room_id, user_id, is_allowed) VALUES (?, ?, 1)`).run(roomId, owner_id);
    db.prepare(
      `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason) VALUES ('assign_room_owner', ?, ?, ?, 'تعيين مالك غرفة')`
    ).run(owner_id, req.authUser!.id, roomId);
  }
  const updated = db.prepare(`SELECT * FROM Rooms WHERE id = ?`).get(roomId) as Record<string, unknown> | undefined;
  if (updated) {
    broadcastRoom(roomId, 'room:settings', { roomId, ...updated });
    broadcastAll('rooms:updated', { roomId });
  }
  res.json({ ok: true, room: updated });
});

router.post('/rooms/:id/background-upload', requirePermission('rooms.manage_all'), cmsMediaUpload.single('file'), (req, res) => {
  const roomId = Number(req.params.id);
  if (!req.file) {
    res.status(400).json({ error: 'يرجى رفع صورة خلفية صالحة (JPG, PNG, WEBP, GIF)' });
    return;
  }
  const url = `/uploads/media/${req.file.filename}`;
  db.prepare(`UPDATE Rooms SET image_url = ?, background_preset = 'custom', background_enabled = 1 WHERE id = ?`).run(url, roomId);
  const updated = db.prepare(`SELECT * FROM Rooms WHERE id = ?`).get(roomId) as Record<string, unknown> | undefined;
  if (updated) {
    broadcastRoom(roomId, 'room:settings', { roomId, ...updated });
    broadcastAll('rooms:updated', { roomId });
  }
  res.json({ ok: true, url, room: updated });
});

router.post('/rooms/backgrounds/bulk', requirePermission('rooms.manage_all'), (req, res) => {
  const { action } = req.body as { action?: 'enable_all' | 'disable_all' | 'reset_arab_defaults' };
  if (action === 'enable_all') {
    db.prepare(`UPDATE Rooms SET background_enabled = 1`).run();
  } else if (action === 'disable_all') {
    db.prepare(`UPDATE Rooms SET background_enabled = 0`).run();
  } else if (action === 'reset_arab_defaults') {
    const flagMap: Array<[string, string]> = [
      ['🇸🇦', 'sa'], ['🇦🇪', 'ae'], ['🇰🇼', 'kw'], ['🇶🇦', 'qa'], ['🇧🇭', 'bh'], ['🇴🇲', 'om'],
      ['🇾🇪', 'ye'], ['🇮🇶', 'iq'], ['🇯🇴', 'jo'], ['🇵🇸', 'ps'], ['🇱🇧', 'lb'], ['🇸🇾', 'sy'],
      ['🇪🇬', 'eg'], ['🇸🇩', 'sd'], ['🇱🇾', 'ly'], ['🇹🇳', 'tn'], ['🇩🇿', 'dz'], ['🇲🇦', 'ma'],
      ['🇲🇷', 'mr'], ['🇸🇴', 'so'], ['🇩🇯', 'dj'], ['🇰🇲', 'km'],
    ];
    const stmt = db.prepare(`UPDATE Rooms SET background_preset = ?, image_url = '', background_enabled = 1 WHERE flag = ?`);
    for (const [flagEmoji, code] of flagMap) stmt.run(code, flagEmoji);
    db.prepare(`UPDATE Rooms SET background_enabled = 1 WHERE flag = '' OR flag IS NULL`).run();
  } else {
    res.status(400).json({ error: 'إجراء غير صالح' });
    return;
  }
  broadcastAll('rooms:updated', { bulk: action });
  res.json({ ok: true });
});

router.delete('/rooms/:id', requirePermission('rooms.manage_all'), (req, res) => {
  db.prepare(`DELETE FROM Rooms WHERE id = ?`).run(Number(req.params.id));
  broadcastAll('rooms:updated', { roomId: Number(req.params.id) });
  res.json({ ok: true });
});

// Gifts, Badges, Levels, Tasks, Competitions, Ads, Subscriptions CRUD
router.post('/gifts', requirePermission('gifts.manage'), (req, res) => {
  const { name, description, category, price, rarity, icon } = req.body as Record<string, unknown>;
  const info = db
    .prepare(`INSERT INTO Gifts (name, description, category, price, rarity, icon) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(name, description || '', category || 'بسيطة', Number(price) || 50, rarity || 'common', icon || '🎁');
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/gifts/:id', requirePermission('gifts.manage'), (req, res) => {
  db.prepare(`DELETE FROM Gifts WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/badges', requirePermission('badges.manage'), (req, res) => {
  const { name, description, category, rarity, points, icon, is_secret } = req.body as Record<string, unknown>;
  const info = db
    .prepare(
      `INSERT INTO Badges (name, description, category, rarity, points, icon, is_secret, condition_type, condition_value)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', 0)`
    )
    .run(name, description || '', category || 'الأوسمة النادرة والخاصة', rarity || 'rare', Number(points) || 50, icon || 'award', is_secret ? 1 : 0);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.patch('/levels/:id', requirePermission('levels.manage'), (req, res) => {
  const { name, min_xp, color } = req.body as { name?: string; min_xp?: number; color?: string };
  db.prepare(
    `UPDATE Levels SET name = COALESCE(?, name), min_xp = COALESCE(?, min_xp), color = COALESCE(?, color) WHERE id = ?`
  ).run(name || null, typeof min_xp === 'number' ? min_xp : null, color || null, Number(req.params.id));
  res.json({ ok: true });
});

router.post('/tasks', requirePermission('tasks.manage'), (req, res) => {
  const { title, description, frequency, action_type, target_count, reward_coins, reward_xp } = req.body as Record<string, unknown>;
  const info = db
    .prepare(
      `INSERT INTO Tasks (title, description, frequency, action_type, target_count, reward_coins, reward_xp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(title, description || '', frequency || 'daily', action_type || 'message', Number(target_count) || 5, Number(reward_coins) || 25, Number(reward_xp) || 50);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.get('/competitions', requirePermission('competitions.manage'), (_req, res) => {
  const rows = db.prepare(`SELECT * FROM Competitions ORDER BY id DESC`).all() as Array<Record<string, unknown>>;
  const enriched = rows.map((c) => {
    let questions: Array<{ id: number; q: string; options: string[]; answer: number }> = [];
    try {
      questions = JSON.parse(String(c.questions_json || '[]'));
    } catch {
      questions = [];
    }
    const candidates = db
      .prepare(
        `SELECT cp.user_id, cp.score, cp.correct_count, cp.time_taken_ms, cp.submitted_at,
                u.username, p.display_name, p.avatar_url
         FROM CompetitionParticipants cp
         INNER JOIN Users u ON u.id = cp.user_id
         INNER JOIN Profiles p ON p.user_id = u.id
         WHERE cp.competition_id = ? AND cp.submitted_at IS NOT NULL
         ORDER BY cp.score DESC, cp.time_taken_ms ASC LIMIT 25`
      )
      .all(c.id);
    const roomRow = c.room_id
      ? (db.prepare(`SELECT name FROM Rooms WHERE id = ?`).get(c.room_id) as { name: string } | undefined)
      : undefined;
    const winnerRow = c.approved_winner_id
      ? (db
          .prepare(
            `SELECT u.username, p.display_name, p.avatar_url FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`
          )
          .get(c.approved_winner_id) as { username: string; display_name: string; avatar_url: string } | undefined)
      : undefined;
    return {
      ...c,
      room_name: roomRow?.name || null,
      question_preview: String(c.winning_question || questions[0]?.q || ''),
      winner_name: winnerRow?.display_name || null,
      winner_username: winnerRow?.username || null,
      winner_avatar: winnerRow?.avatar_url || null,
      questions,
      candidates,
    };
  });
  res.json({ competitions: enriched, serverNowMs: Date.now() });
});

router.post('/competitions', requirePermission('competitions.manage'), (req: AuthedRequest, res) => {
  const {
    title,
    description,
    type,
    room_id,
    start_at,
    durationHours,
    durationMinutes,
    reward_coins,
    reward_xp,
    reward_title,
    questions,
  } = req.body as {
    title?: string;
    description?: string;
    type?: string;
    room_id?: number | null;
    start_at?: number;
    durationHours?: number;
    durationMinutes?: number;
    reward_coins?: number;
    reward_xp?: number;
    reward_title?: string;
    questions?: Array<{ q: string; options: string[]; answer: number }>;
  };

  const now = Date.now();
  const startAt = typeof start_at === 'number' && Number.isFinite(start_at) && start_at > 0 ? start_at : now;
  const durMs =
    typeof durationMinutes === 'number' && durationMinutes > 0
      ? Math.max(1, durationMinutes) * 60000
      : Math.max(1, Number(durationHours) || 24) * 3600000;
  const endAt = startAt + durMs;
  const targetRoomId = room_id ? Number(room_id) : null;
  const prizeCoins = Math.max(0, Number(reward_coins) || 150);
  const prizeXp = Math.max(0, Number(reward_xp) || 200);
  const formattedQ = (questions || []).map((q, i) => ({ id: i + 1, ...q }));
  const firstQuestion = formattedQ[0]?.q || '';
  const alreadyStarted = startAt <= now ? 1 : 0;

  const info = db
    .prepare(
      `INSERT INTO Competitions (title, description, type, room_id, start_at, end_at, reward_coins, reward_xp, reward_title, status, questions_json, winning_question, scheduled_start_notified, announce_in_rooms, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 1, ?)`
    )
    .run(
      (title || 'مسابقة جديدة').trim(),
      (description || '').trim(),
      type || 'أسئلة ثقافية',
      targetRoomId,
      startAt,
      endAt,
      prizeCoins,
      prizeXp,
      reward_title || 'فائز خيمتنا',
      JSON.stringify(formattedQ),
      firstQuestion,
      alreadyStarted,
      req.authUser!.id
    );
  const compId = Number(info.lastInsertRowid);
  const compTitle = (title || 'مسابقة جديدة').trim();

  // Emit room announcement message immediately
  const timeLabel = new Date(startAt).toLocaleString('ar-SA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const announceText = alreadyStarted
    ? `🏆 بدأت الآن مسابقة "${compTitle}"! السؤال: ${firstQuestion || compTitle} · الجائزة: ${prizeCoins} عملة`
    : `📣 إعلان مسابقة قادمة: "${compTitle}" · موعد البدء: ${timeLabel} · الجائزة: ${prizeCoins} عملة`;

  if (targetRoomId) {
    emitRoomSystemMessage(targetRoomId, announceText, 'competition_announce');
  } else {
    const publicRooms = db.prepare(`SELECT id FROM Rooms WHERE is_private = 0 ORDER BY id ASC LIMIT 5`).all() as Array<{
      id: number;
    }>;
    for (const r of publicRooms) {
      emitRoomSystemMessage(r.id, announceText, 'competition_announce');
    }
  }

  broadcastAll('competition:updated', { competitionId: compId });
  if (alreadyStarted) {
    broadcastAll('competition:started', {
      id: compId,
      title: compTitle,
      room_id: targetRoomId,
      question: firstQuestion,
      reward_coins: prizeCoins,
      start_at: startAt,
      end_at: endAt,
    });
  }

  res.status(201).json({ id: compId });
});

router.post('/competitions/:id/approve-winner', requirePermission('competitions.manage'), (req: AuthedRequest, res) => {
  const compId = Number(req.params.id);
  const { userId } = req.body as { userId?: number };

  try {
    const outcome = db.transaction(() => {
      const comp = db.prepare(`SELECT * FROM Competitions WHERE id = ?`).get(compId) as
        | {
            id: number;
            title: string;
            room_id: number | null;
            reward_coins: number;
            reward_xp: number;
            questions_json: string;
            winning_question: string;
            winner_user_id: number | null;
            approved_winner_id: number | null;
            winner_payout_done: number;
          }
        | undefined;
      if (!comp) {
        const err = new Error('المسابقة غير موجودة') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (comp.winner_payout_done === 1 || comp.approved_winner_id) {
        const err = new Error('تمت الموافقة على الفائز وتحويل الجائزة لهذه المسابقة مسبقاً') as Error & {
          statusCode?: number;
        };
        err.statusCode = 409;
        throw err;
      }

      let winnerId = userId ? Number(userId) : comp.winner_user_id;
      if (!winnerId) {
        const topCand = db
          .prepare(
            `SELECT user_id FROM CompetitionParticipants
             WHERE competition_id = ? AND submitted_at IS NOT NULL
             ORDER BY score DESC, time_taken_ms ASC LIMIT 1`
          )
          .get(compId) as { user_id: number } | undefined;
        winnerId = topCand?.user_id || null;
      }

      if (!winnerId) {
        const err = new Error('لا يوجد متسابق مرشح للفوز حتى الآن — يرجى تحديد الفائز أو انتظار الإجابات') as Error & {
          statusCode?: number;
        };
        err.statusCode = 400;
        throw err;
      }

      const winnerUser = db
        .prepare(
          `SELECT u.id, u.username, p.display_name, p.avatar_url
           FROM Users u INNER JOIN Profiles p ON p.user_id = u.id
           WHERE u.id = ? AND u.status != 'banned'`
        )
        .get(winnerId) as { id: number; username: string; display_name: string; avatar_url: string } | undefined;

      if (!winnerUser) {
        const err = new Error('المستخدم المرشح للفوز غير موجود') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      let questionText = comp.winning_question || '';
      if (!questionText) {
        try {
          const qs = JSON.parse(comp.questions_json || '[]') as Array<{ q?: string }>;
          questionText = qs[0]?.q || comp.title;
        } catch {
          questionText = comp.title;
        }
      }

      const now = Date.now();
      const prizeCoins = Math.max(0, Number(comp.reward_coins) || 0);
      const prizeXp = Math.max(0, Number(comp.reward_xp) || 0);

      // Direct site-to-winner prize transfer
      db.prepare(`INSERT OR IGNORE INTO Wallets (user_id, balance) VALUES (?, 0)`).run(winnerId);
      if (prizeCoins > 0) {
        db.prepare(
          `UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`
        ).run(prizeCoins, prizeCoins, now, winnerId);
        db.prepare(
          `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'competition_prize', ?, ?)`
        ).run(winnerId, prizeCoins, `جائزة الفوز في مسابقة: ${comp.title}`, compId);
      }

      db.prepare(
        `INSERT INTO CompetitionResults (competition_id, user_id, rank, reward_coins, reward_xp, awarded_at)
         VALUES (?, ?, 1, ?, ?, ?)`
      ).run(compId, winnerId, prizeCoins, prizeXp, now);

      db.prepare(
        `UPDATE Competitions
         SET winner_user_id = ?, approved_winner_id = ?, winner_approved_at = ?, winner_approved_by = ?,
             winner_payout_done = 1, winning_question = ?, status = 'completed'
         WHERE id = ?`
      ).run(winnerId, winnerId, now, req.authUser!.id, questionText, compId);

      db.prepare(
        `INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, room_id, reason)
         VALUES ('competition_approve_winner', ?, ?, ?, ?)`
      ).run(winnerId, req.authUser!.id, comp.room_id, `اعتماد الفائز وتحويل ${prizeCoins} عملة: ${comp.title}`);

      return {
        competitionId: compId,
        competitionTitle: comp.title,
        roomId: comp.room_id,
        winnerId,
        winnerName: winnerUser.display_name,
        winnerUsername: winnerUser.username,
        winnerAvatar: winnerUser.avatar_url,
        questionText,
        prizeCoins,
        prizeXp,
        approvedAt: now,
      };
    })();

    if (outcome.prizeXp > 0) {
      addXpAndCheckLevel(outcome.winnerId, outcome.prizeXp);
    }
    evaluateBadges(outcome.winnerId);
    createNotification(
      outcome.winnerId,
      'competition_win',
      'مبارك الفوز! تم تحويل الجائزة',
      `تم اعتمادك فائزاً في "${outcome.competitionTitle}" وتحويل ${outcome.prizeCoins} عملة إلى محفظتك مباشرة.`,
      'competitions',
      outcome.competitionId
    );

    const publishMsg = `🏆 الفائز بتحدي اليوم: ${outcome.winnerName} — الجائزة: ${outcome.prizeCoins} عملة · السؤال: «${outcome.questionText}»`;
    if (outcome.roomId) {
      emitRoomSystemMessage(outcome.roomId, publishMsg, 'competition_winner');
    } else {
      const publicRooms = db.prepare(`SELECT id FROM Rooms WHERE is_private = 0 ORDER BY id ASC LIMIT 5`).all() as Array<{
        id: number;
      }>;
      for (const r of publicRooms) {
        emitRoomSystemMessage(r.id, publishMsg, 'competition_winner');
      }
    }

    broadcastAll('competition:winner_approved', outcome);
    broadcastAll('competition:updated', { competitionId: compId });
    sendToUser(outcome.winnerId, 'user:refresh', { reason: 'competition_prize' });

    res.json({ ok: true, result: outcome });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode || 400).json({ error: e.message });
  }
});

router.delete('/competitions/:id', requirePermission('competitions.manage'), (req, res) => {
  db.prepare(`DELETE FROM Competitions WHERE id = ?`).run(Number(req.params.id));
  broadcastAll('competition:updated', { competitionId: Number(req.params.id) });
  res.json({ ok: true });
});

router.get('/ads', requirePermission('ads.manage'), (_req, res) => {
  const ads = db.prepare(`SELECT * FROM Ads ORDER BY id DESC`).all();
  res.json({ ads });
});

router.post('/ads', requirePermission('ads.manage'), (req: AuthedRequest, res) => {
  const { title, body, placement, durationDays, link_url, image_url } = req.body as Record<string, unknown>;
  const safeLink = sanitizeSafeUrl(link_url, true);
  const safeImg = sanitizeSafeUrl(image_url, true);
  const now = Date.now();
  const endsAt = now + Math.max(1, Number(durationDays) || 7) * 86400000;
  const info = db
    .prepare(
      `INSERT INTO Ads (title, body, image_url, placement, link_url, starts_at, ends_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(title, body || '', safeImg, placement || 'home', safeLink, now, endsAt, req.authUser!.id);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.patch('/ads/:id', requirePermission('ads.manage'), (req, res) => {
  const { is_active } = req.body as { is_active?: boolean };
  db.prepare(`UPDATE Ads SET is_active = ? WHERE id = ?`).run(is_active ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});

router.get('/subscriptions', requirePermission('subscriptions.manage'), (_req, res) => {
  const subscriptions = db.prepare(`SELECT * FROM Subscriptions ORDER BY price_coins ASC`).all();
  res.json({ subscriptions });
});

router.patch('/subscriptions/:id', requirePermission('subscriptions.manage'), (req, res) => {
  const { name, price_coins, duration_days, features, color, is_active } = req.body as Record<string, unknown>;
  const featuresJson = Array.isArray(features) ? JSON.stringify(features) : typeof features === 'string' ? features : null;
  db.prepare(
    `UPDATE Subscriptions SET
       name = COALESCE(?, name),
       price_coins = COALESCE(?, price_coins),
       duration_days = COALESCE(?, duration_days),
       features_json = COALESCE(?, features_json),
       color = COALESCE(?, color),
       is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' ? name : null,
    typeof price_coins === 'number' ? price_coins : null,
    typeof duration_days === 'number' ? duration_days : null,
    featuresJson,
    typeof color === 'string' ? color : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.get('/reports', requirePermission('reports.view'), (_req, res) => {
  const reports = db
    .prepare(
      `SELECT r.*, rp.display_name as reporter_name, tp.display_name as target_name, rm.name as room_name
       FROM Reports r
       LEFT JOIN Profiles rp ON rp.user_id = r.reporter_id
       LEFT JOIN Profiles tp ON tp.user_id = r.target_user_id
       LEFT JOIN Rooms rm ON rm.id = r.room_id
       ORDER BY r.created_at DESC LIMIT 100`
    )
    .all();
  res.json({ reports });
});

router.patch('/reports/:id', requirePermission('reports.view'), (req: AuthedRequest, res) => {
  const { status } = req.body as { status?: string };
  db.prepare(`UPDATE Reports SET status = ?, resolved_by = ? WHERE id = ?`).run(
    status || 'resolved',
    req.authUser!.id,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.get('/logs', requirePermission('logs.view'), (_req, res) => {
  const modLogs = db
    .prepare(
      `SELECT ml.*, tp.display_name as target_name, ap.display_name as actor_name, r.name as room_name
       FROM ModerationLogs ml
       LEFT JOIN Profiles tp ON tp.user_id = ml.target_user_id
       LEFT JOIN Profiles ap ON ap.user_id = ml.actor_user_id
       LEFT JOIN Rooms r ON r.id = ml.room_id
       ORDER BY ml.created_at DESC LIMIT 120`
    )
    .all();
  const activityLogs = db
    .prepare(
      `SELECT al.*, p.display_name FROM ActivityLogs al LEFT JOIN Profiles p ON p.user_id = al.user_id ORDER BY al.created_at DESC LIMIT 100`
    )
    .all();
  res.json({ modLogs, activityLogs });
});

router.delete('/logs/:id?', (_req, res) => {
  res.status(403).json({ error: 'سجلات الرقابة والعقوبات محمية وغير قابلة للحذف أو التعديل' });
});

router.patch('/settings', requireSiteOwner, (req, res) => {
  const updates = req.body as Record<string, string>;
  const stmt = db.prepare(`INSERT INTO SiteSettings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
  db.transaction(() => {
    for (const [k, v] of Object.entries(updates)) {
      if (k === 'gift_receiver_percent') {
        const clamped = Math.max(0, Math.min(95, Math.round(Number(v) || 0)));
        stmt.run(k, String(clamped));
        stmt.run('gift_percent_explicitly_set', '1');
      } else if (k === 'daily_xp_cap') {
        stmt.run(k, String(Math.max(50, Math.round(Number(v) || 1500))));
      } else if (k === 'room_background_opacity') {
        stmt.run(k, String(Math.max(10, Math.min(75, Math.round(Number(v) || 28)))));
      } else if (k === 'public_chat_bg_opacity' || k === 'private_chat_bg_opacity') {
        stmt.run(k, String(Math.max(0, Math.min(65, Math.round(Number(v) ?? 16)))));
      } else if (k === 'public_chat_bg_color' || k === 'private_chat_bg_color') {
        const cleanHex = String(v || '#FFFFFF').trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(cleanHex)) {
          stmt.run(k, cleanHex.toUpperCase());
        }
      } else if (k === 'public_chat_bg_image' || k === 'private_chat_bg_image') {
        const cleanImg = String(v || '').trim();
        if (!cleanImg) {
          stmt.run(k, '');
        } else if (
          cleanImg.startsWith('/images/') ||
          cleanImg.startsWith('/src/assets/') ||
          cleanImg.startsWith('/uploads/') ||
          sanitizeSafeUrl(cleanImg, true)
        ) {
          stmt.run(k, cleanImg.slice(0, 500));
        }
      } else if (k === 'public_site_url') {
        const rawUrl = String(v || '').trim();
        if (!rawUrl) {
          stmt.run(k, '');
        } else {
          try {
            const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              stmt.run(k, parsed.origin);
            }
          } catch {
            // ignore invalid custom URL
          }
        }
      } else if (k === 'site_template_key' || k === 'site_template_color_key') {
        continue;
      } else {
        stmt.run(k, String(v));
      }
    }
    if (updates.site_template_key || updates.site_template_color_key) {
      const currentTpl = (db.prepare(`SELECT value FROM SiteSettings WHERE key = 'site_template_key'`).get() as { value: string } | undefined)?.value;
      const currentCol = (db.prepare(`SELECT value FROM SiteSettings WHERE key = 'site_template_color_key'`).get() as { value: string } | undefined)?.value;
      const resolved = resolveSiteTheme(
        updates.site_template_key || currentTpl,
        updates.site_template_color_key || currentCol
      );
      stmt.run('site_template_key', resolved.template.key);
      stmt.run('site_template_color_key', resolved.color.key);
    }
  })();
  broadcastAll('settings:updated', updates);
  res.json({ ok: true });
});

router.put('/site-theme', requireSiteOwner, (req: AuthedRequest, res) => {
  const body = req.body as { template_key?: string; color_key?: string };
  if (!isValidSiteThemePair(body.template_key, body.color_key)) {
    res.status(400).json({ error: 'القالب أو اللون المختار غير صالح' });
    return;
  }
  const { template, color } = resolveSiteTheme(body.template_key, body.color_key);
  const stmt = db.prepare(`INSERT INTO SiteSettings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
  db.transaction(() => {
    stmt.run('site_template_key', template.key);
    stmt.run('site_template_color_key', color.key);
  })();
  db.prepare(
    `INSERT INTO ModerationLogs (action_type, actor_user_id, reason) VALUES ('admin_site_theme', ?, ?)`
  ).run(req.authUser!.id, `تفعيل قالب الموقع: ${template.name} (${color.name})`);
  broadcastAll('settings:updated', {
    site_template_key: template.key,
    site_template_color_key: color.key,
  });
  res.json({
    ok: true,
    site_template_key: template.key,
    site_template_color_key: color.key,
    templateName: template.name,
    colorName: color.name,
  });
});

// Consistent SQLite hot backup snapshot (Owner-only) for external hosting migration
router.get('/database/backup', requireSiteOwner, async (_req, res) => {
  const snapPath = path.join(os.tmpdir(), `kheimtna-backup-${Date.now()}.db`);
  try {
    await db.backup(snapPath);
    const buffer = fs.readFileSync(snapPath);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="kheimtna-database-backup.db"');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  } catch (err) {
    console.error('Database backup error:', err);
    res.status(500).json({ error: 'تعذر إنشاء نسخة احتياطية لقاعدة البيانات' });
  } finally {
    try {
      if (fs.existsSync(snapPath)) fs.unlinkSync(snapPath);
    } catch {
      // ignore cleanup error
    }
  }
});

// Direct SQLite database restore upload (Owner-only) — bypasses SSH/CLI requirement on Railway/cloud hosts
router.post('/database/restore', requireSiteOwner, dbRestoreUpload.single('database'), async (req, res) => {
  const uploadedPath = req.file?.path;
  if (!uploadedPath || !fs.existsSync(uploadedPath)) {
    res.status(400).json({ error: 'يرجى اختيار ملف قاعدة بيانات بصيغة .db أولاً.' });
    return;
  }

  let probe: Database.Database | null = null;
  try {
    const fd = fs.openSync(uploadedPath, 'r');
    const header = Buffer.alloc(16);
    fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);
    if (header.toString('utf8') !== 'SQLite format 3\0') {
      res.status(400).json({ error: 'الملف المرفوع ليس قاعدة بيانات SQLite صالحة (.db).' });
      return;
    }

    probe = new Database(uploadedPath, { readonly: true });
    const checkRow = probe.prepare(`PRAGMA quick_check`).get() as Record<string, string> | undefined;
    const checkVal = checkRow ? Object.values(checkRow)[0] : '';
    if (checkVal !== 'ok') {
      res.status(400).json({ error: 'ملف قاعدة البيانات تالف أو غير مكتمل.' });
      return;
    }
    const usersTable = probe
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Users'`)
      .get() as { name: string } | undefined;
    if (!usersTable) {
      res.status(400).json({ error: 'هذا الملف لا يحتوي على جداول منصة خيمتنا.' });
      return;
    }
    probe.close();
    probe = null;

    // Save an emergency pre-restore backup alongside the database before replacing
    const preBakPath = `${dbPath}.pre-restore.bak`;
    try {
      await db.backup(preBakPath);
    } catch {
      // ignore backup failure if disk tight
    }

    try {
      db.close();
    } catch {
      // ignore close error
    }

    for (const suffix of ['-wal', '-shm', '-journal']) {
      const sidecar = `${dbPath}${suffix}`;
      if (fs.existsSync(sidecar)) {
        try {
          fs.unlinkSync(sidecar);
        } catch {
          // ignore sidecar removal error
        }
      }
    }

    fs.copyFileSync(uploadedPath, dbPath);

    res.json({
      ok: true,
      message: 'تم رفع واستعادة قاعدة البيانات بنجاح! سيعيد الخادم التشغيل تلقائياً خلال ثوانٍ لتفعيل جميع البيانات.',
    });

    // Trigger clean restart so container orchestrator (Railway/Docker) boots onto the restored DB
    setTimeout(() => {
      process.exit(0);
    }, 700);
  } catch (err) {
    console.error('Database restore error:', err);
    res.status(500).json({ error: 'تعذر استبدال قاعدة البيانات. تأكد من سلامة الملف المرفوع.' });
  } finally {
    try {
      if (probe) probe.close();
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(uploadedPath)) fs.unlinkSync(uploadedPath);
    } catch {
      // ignore
    }
  }
});

router.get('/database/info', requireSiteOwner, (_req, res) => {
  const tables = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`)
    .all() as Array<{ name: string }>;
  const settingsCount = (db.prepare(`SELECT COUNT(*) as c FROM SiteSettings`).get() as { c: number }).c;
  const totalUsers = (db.prepare(`SELECT COUNT(*) as c FROM Users`).get() as { c: number }).c;
  const totalRooms = (db.prepare(`SELECT COUNT(*) as c FROM Rooms`).get() as { c: number }).c;
  const totalMessages = (db.prepare(`SELECT COUNT(*) as c FROM Messages`).get() as { c: number }).c;
  const fullDbPath = path.join(dataDir, 'kheimtna.db');
  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(fullDbPath).size;
  } catch {
    dbSizeBytes = 0;
  }
  res.json({
    engine: 'SQLite (better-sqlite3)',
    dbPath: fullDbPath,
    sizeMB: (dbSizeBytes / (1024 * 1024)).toFixed(2),
    tablesCount: tables.length,
    settingsCount,
    totalUsers,
    totalRooms,
    totalMessages,
    dbSizeBytes,
    firebaseConfigured: fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json')),
  });
});

// Home Page CMS (Site Owner Exclusive to prevent tampering)
router.put('/home-content', requireSiteOwner, (req: AuthedRequest, res) => {
  const body = req.body as Partial<typeof DEFAULT_HOME_CONTENT>;
  const current = getHomeContentConfig();
  const merged = {
    ...current,
    site_name: typeof body.site_name === 'string' ? body.site_name.trim() || current.site_name : current.site_name,
    site_slogan: typeof body.site_slogan === 'string' ? body.site_slogan.trim() : current.site_slogan,
    hero_description: typeof body.hero_description === 'string' ? body.hero_description.trim() : current.hero_description,
    primary_cta: typeof body.primary_cta === 'string' ? body.primary_cta.trim() : current.primary_cta,
    login_cta: typeof body.login_cta === 'string' ? body.login_cta.trim() : current.login_cta,
    register_cta: typeof body.register_cta === 'string' ? body.register_cta.trim() : current.register_cta,
    rooms_cta: typeof body.rooms_cta === 'string' ? body.rooms_cta.trim() : current.rooms_cta,
    sections_heading: typeof body.sections_heading === 'string' ? body.sections_heading.trim() : current.sections_heading,
    footer_text: typeof body.footer_text === 'string' ? body.footer_text.trim() : current.footer_text,
    slides:
      Array.isArray(body.slides) && body.slides.length > 0
        ? body.slides.slice(0, 12).map((s) => ({
            ...s,
            image: sanitizeSafeUrl((s as { image?: string }).image, true),
          }))
        : current.slides,
  };
  db.prepare(`INSERT INTO SiteSettings (key, value) VALUES ('home_content_json', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(
    JSON.stringify(merged)
  );
  if (merged.site_slogan) {
    db.prepare(`INSERT INTO SiteSettings (key, value) VALUES ('site_slogan', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(
      merged.site_slogan
    );
  }
  db.prepare(
    `INSERT INTO ModerationLogs (action_type, actor_user_id, reason) VALUES ('admin_home_cms', ?, 'تحديث محتوى وصور الشاشة الرئيسية')`
  ).run(req.authUser!.id);
  res.json({ ok: true, content: merged });
});

router.post('/home-content/upload', requireSiteOwner, cmsMediaUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'يرجى رفع صورة صالحة (JPG, PNG, WEBP, GIF)' });
    return;
  }
  res.json({ url: `/uploads/media/${req.file.filename}` });
});

router.post('/chat-backgrounds/upload', requireSiteOwner, cmsMediaUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'يرجى رفع صورة صالحة لخلفية صندوق الرسائل (JPG, PNG, WEBP, GIF)' });
    return;
  }
  res.json({ url: `/uploads/media/${req.file.filename}` });
});

// ======================== OWNER-ONLY ADMIN SUPPORT INBOX ========================
router.get('/support/threads', requireSiteOwner, (_req, res) => {
  const threads = db
    .prepare(
      `SELECT st.*,
              st.unread_owner as unread_for_owner,
              u.username, COALESCE(u.public_id, u.id) as public_id,
              p.display_name, p.avatar_url, p.profile_tier,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = st.user_id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = st.user_id ORDER BY r.sort_order ASC LIMIT 1) as role_color,
              (SELECT content FROM SupportMessages sm WHERE sm.thread_id = st.id ORDER BY sm.created_at DESC LIMIT 1) as last_message,
              (SELECT is_from_owner FROM SupportMessages sm WHERE sm.thread_id = st.id ORDER BY sm.created_at DESC LIMIT 1) as last_from_owner
       FROM SupportThreads st
       INNER JOIN Users u ON u.id = st.user_id
       INNER JOIN Profiles p ON p.user_id = st.user_id
       ORDER BY st.is_ignored ASC, st.last_message_at DESC`
    )
    .all();
  res.json({ threads });
});

router.get('/support/threads/:id/messages', requireSiteOwner, (req, res) => {
  const threadId = Number(req.params.id);
  const thread = db.prepare(`SELECT * FROM SupportThreads WHERE id = ?`).get(threadId) as
    | { id: number; user_id: number; status: string; is_ignored: number }
    | undefined;
  if (!thread) {
    res.status(404).json({ error: 'المحادثة غير موجودة' });
    return;
  }
  db.prepare(`UPDATE SupportThreads SET unread_owner = 0 WHERE id = ?`).run(threadId);
  const messages = db
    .prepare(
      `SELECT sm.*, sm.sender_id as sender_user_id,
              p.display_name as sender_name, p.avatar_url as sender_avatar, u.username as sender_username
       FROM SupportMessages sm
       INNER JOIN Users u ON u.id = sm.sender_id
       INNER JOIN Profiles p ON p.user_id = sm.sender_id
       WHERE sm.thread_id = ?
       ORDER BY sm.created_at ASC LIMIT 250`
    )
    .all(threadId);
  res.json({ thread: { ...thread, unread_owner: 0, unread_for_owner: 0 }, messages });
});

router.post('/support/threads/:id/reply', requireSiteOwner, (req: AuthedRequest, res) => {
  const threadId = Number(req.params.id);
  const { content } = req.body as { content?: string };
  const cleanContent = (content || '').trim().slice(0, 2000);
  if (!cleanContent) {
    res.status(400).json({ error: 'يرجى كتابة نص الرد' });
    return;
  }
  const thread = db.prepare(`SELECT id, user_id FROM SupportThreads WHERE id = ?`).get(threadId) as
    | { id: number; user_id: number }
    | undefined;
  if (!thread) {
    res.status(404).json({ error: 'المحادثة غير موجودة' });
    return;
  }

  const now = Date.now();
  const msgId = db.transaction(() => {
    db.prepare(
      `UPDATE SupportThreads SET status = 'replied', is_ignored = 0, unread_owner = 0, unread_user = unread_user + 1, last_message_at = ? WHERE id = ?`
    ).run(now, threadId);
    const info = db
      .prepare(`INSERT INTO SupportMessages (thread_id, sender_id, is_from_owner, content, created_at) VALUES (?, ?, 1, ?, ?)`)
      .run(threadId, req.authUser!.id, cleanContent, now);
    return Number(info.lastInsertRowid);
  })();

  const replyMsg = db
    .prepare(
      `SELECT sm.*, sm.sender_id as sender_user_id,
              p.display_name as sender_name, p.avatar_url as sender_avatar, u.username as sender_username
       FROM SupportMessages sm
       INNER JOIN Users u ON u.id = sm.sender_id
       INNER JOIN Profiles p ON p.user_id = sm.sender_id
       WHERE sm.id = ?`
    )
    .get(msgId);

  createNotification(
    thread.user_id,
    'system',
    'رد من إدارة خيمتنا',
    cleanContent.slice(0, 140),
    'contact-admin',
    threadId
  );
  sendToUser(thread.user_id, 'support:reply', { threadId, message: replyMsg });
  res.status(201).json({ message: replyMsg });
});

router.patch('/support/threads/:id/ignore', requireSiteOwner, (req, res) => {
  const threadId = Number(req.params.id);
  const { ignored } = req.body as { ignored?: boolean };
  const thread = db.prepare(`SELECT id FROM SupportThreads WHERE id = ?`).get(threadId);
  if (!thread) {
    res.status(404).json({ error: 'المحادثة غير موجودة' });
    return;
  }
  const val = ignored !== false ? 1 : 0;
  db.prepare(`UPDATE SupportThreads SET is_ignored = ?, status = ?, unread_owner = 0 WHERE id = ?`).run(
    val,
    val === 1 ? 'ignored' : 'open',
    threadId
  );
  res.json({ ok: true, is_ignored: val });
});

// Accept support thread and transfer all messages into direct Private Messages between Owner and user
router.post('/support/threads/:id/accept', requireSiteOwner, (req: AuthedRequest, res) => {
  const threadId = Number(req.params.id);
  const ownerId = req.authUser!.id;
  const thread = db.prepare(`SELECT id, user_id, status FROM SupportThreads WHERE id = ?`).get(threadId) as
    | { id: number; user_id: number; status: string }
    | undefined;
  if (!thread) {
    res.status(404).json({ error: 'المحادثة غير موجودة' });
    return;
  }
  const supportMsgs = db
    .prepare(`SELECT id, sender_id, is_from_owner, content, created_at FROM SupportMessages WHERE thread_id = ? ORDER BY created_at ASC`)
    .all(threadId) as Array<{ id: number; sender_id: number; is_from_owner: number; content: string; created_at: number }>;

  const now = Date.now();
  const transferResult = db.transaction(() => {
    let copied = 0;
    if (thread.status !== 'accepted') {
      const pmStmt = db.prepare(
        `INSERT INTO PrivateMessages (sender_id, receiver_id, content, is_read, created_at) VALUES (?, ?, ?, ?, ?)`
      );
      for (const sm of supportMsgs) {
        const sender = sm.is_from_owner === 1 ? ownerId : thread.user_id;
        const receiver = sm.is_from_owner === 1 ? thread.user_id : ownerId;
        pmStmt.run(sender, receiver, sm.content, sender === ownerId ? 0 : 1, sm.created_at);
        copied++;
      }
      pmStmt.run(
        ownerId,
        thread.user_id,
        '✅ قبل مالك الموقع طلب التواصل ونُقلت المحادثة إلى الرسائل الخاصة للمتابعة المباشرة.',
        0,
        now
      );
    }
    db.prepare(`UPDATE SupportThreads SET status = 'accepted', is_ignored = 0, unread_owner = 0, last_message_at = ? WHERE id = ?`).run(
      now,
      threadId
    );
    return copied;
  })();

  const targetUser = db
    .prepare(`SELECT u.id, u.username, p.display_name, p.avatar_url FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`)
    .get(thread.user_id) as { id: number; username: string; display_name: string; avatar_url: string } | undefined;

  createNotification(
    thread.user_id,
    'pm',
    'تم قبول طلب التواصل مع المالك',
    'قبل شيخ الخيمه تواصلك وتم نقل الرسائل إلى صندوق الرسائل الخاصة بينكما.',
    'messages',
    ownerId
  );
  sendToUser(thread.user_id, 'pm:new', {
    sender_id: ownerId,
    receiver_id: thread.user_id,
    content: '✅ قبل مالك الموقع طلب التواصل ونُقلت المحادثة إلى الرسائل الخاصة للمتابعة المباشرة.',
    created_at: now,
  });
  sendToUser(thread.user_id, 'support:accepted', { threadId, ownerId });

  res.json({ ok: true, copiedCount: transferResult, otherUser: targetUser || { id: thread.user_id } });
});

// ======================== SPECIAL IDs PRICING & OFFERS CRUD ========================
router.post('/special-ids', (req: AuthedRequest, res) => {
  if (req.authUser!.is_site_owner !== 1 && !hasPermission(req.authUser!, 'store.special_ids')) {
    res.status(403).json({ error: 'ليست لديك صلاحية إدارة المعرّفات المميزة' });
    return;
  }
  const { code_id, label, category, price_coins, original_price, is_featured_offer, offer_label } = req.body as Record<string, unknown>;
  const code = Math.floor(Number(code_id));
  const price = Math.max(1, Math.floor(Number(price_coins) || 500));
  if (!Number.isSafeInteger(code) || code <= 1) {
    res.status(400).json({ error: 'أدخل رقماً صالحاً أكبر من 1 (الرقم 1 حصري لمالك الموقع)' });
    return;
  }
  const takenUser = db.prepare(`SELECT id FROM Users WHERE public_id = ?`).get(code);
  if (takenUser) {
    res.status(409).json({ error: `المعرّف #${code} مملوك لعضو حالياً` });
    return;
  }
  const orig = typeof original_price === 'number' && original_price > price ? Math.floor(original_price) : null;
  const discount = orig ? Math.round(((orig - price) / orig) * 100) : 0;
  try {
    const info = db
      .prepare(
        `INSERT INTO SpecialIds (code_id, label, category, price_coins, original_price, discount_percent, is_featured_offer, offer_label)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        code,
        String(label || `معرّف #${code}`).trim().slice(0, 60),
        String(category || 'مميز').trim().slice(0, 40),
        price,
        orig,
        discount,
        is_featured_offer ? 1 : 0,
        String(offer_label || '').trim().slice(0, 50)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: `المعرّف #${code} موجود بالفعل في المتجر` });
  }
});

router.patch('/special-ids/:id', (req: AuthedRequest, res) => {
  if (req.authUser!.is_site_owner !== 1 && !hasPermission(req.authUser!, 'store.special_ids')) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل أسعار المعرّفات المميزة' });
    return;
  }
  const sidId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM SpecialIds WHERE id = ?`).get(sidId) as
    | { id: number; code_id: number; price_coins: number; original_price: number | null; is_sold: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'المعرّف غير موجود' });
    return;
  }
  const { label, category, price_coins, original_price, is_featured_offer, offer_label } = req.body as Record<string, unknown>;
  const nextPrice = typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : existing.price_coins;
  const nextOrig =
    original_price === null || original_price === 0
      ? null
      : typeof original_price === 'number' && original_price > nextPrice
        ? Math.floor(original_price)
        : existing.original_price && existing.original_price > nextPrice
          ? existing.original_price
          : null;
  const discount = nextOrig ? Math.round(((nextOrig - nextPrice) / nextOrig) * 100) : 0;

  db.prepare(
    `UPDATE SpecialIds
     SET label = COALESCE(?, label),
         category = COALESCE(?, category),
         price_coins = ?,
         original_price = ?,
         discount_percent = ?,
         is_featured_offer = COALESCE(?, is_featured_offer),
         offer_label = COALESCE(?, offer_label)
     WHERE id = ?`
  ).run(
    typeof label === 'string' && label.trim() ? label.trim().slice(0, 60) : null,
    typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : null,
    nextPrice,
    nextOrig,
    discount,
    typeof is_featured_offer === 'boolean' ? (is_featured_offer ? 1 : 0) : null,
    typeof offer_label === 'string' ? offer_label.trim().slice(0, 50) : null,
    sidId
  );
  res.json({ ok: true, price_coins: nextPrice, original_price: nextOrig, discount_percent: discount });
});

router.delete('/special-ids/:id', (req: AuthedRequest, res) => {
  if (req.authUser!.is_site_owner !== 1 && !hasPermission(req.authUser!, 'store.special_ids')) {
    res.status(403).json({ error: 'ليست لديك صلاحية حذف المعرّفات المميزة' });
    return;
  }
  db.prepare(`DELETE FROM SpecialIds WHERE id = ? AND is_sold = 0`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Unified Admin Store Catalog & Full Section Editing
function canManageStore(req: AuthedRequest): boolean {
  return (
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'gifts.manage') ||
    hasPermission(req.authUser!, 'subscriptions.manage') ||
    hasPermission(req.authUser!, 'admin.panel')
  );
}

router.get('/store/catalog', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية إدارة أقسام المتجر' });
    return;
  }
  const gifts = db.prepare(`SELECT * FROM Gifts ORDER BY id DESC`).all();
  const subscriptions = db.prepare(`SELECT * FROM Subscriptions ORDER BY price_coins ASC, id ASC`).all();
  const profilePackages = db
    .prepare(
      `SELECT * FROM ProfilePackages
       ORDER BY CASE WHEN package_type = 'seasonal' THEN 0 ELSE 1 END, season_category ASC, price_coins ASC, id ASC`
    )
    .all();
  const profileFrames = db.prepare(`SELECT * FROM ProfileFrames ORDER BY sort_order ASC, id ASC`).all();
  const luxuryAvatars = db.prepare(`SELECT * FROM LuxuryAvatars ORDER BY sort_order ASC, id ASC`).all();
  const chatFrames = db.prepare(`SELECT * FROM ChatFrames ORDER BY sort_order ASC, id ASC`).all();
  const entryPacks = db.prepare(`SELECT * FROM EntryMessagePacks ORDER BY sort_order ASC, id ASC`).all();
  const offers = db.prepare(`SELECT * FROM StoreOffers ORDER BY id ASC`).all();
  const phrasePacks = db.prepare(`SELECT * FROM PhrasePacks ORDER BY id ASC`).all();
  const specialIds = db
    .prepare(`SELECT * FROM SpecialIds ORDER BY is_sold ASC, is_featured_offer DESC, code_id ASC`)
    .all();
  const jodPackages = (
    db.prepare(`SELECT * FROM JodCoinPackages ORDER BY sort_order ASC, price_jod ASC, id ASC`).all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({ ...r, chat_perks: parsePerksJson(String(r.chat_perks_json || '[]')) }));
  const firstTenPackages = (
    db.prepare(`SELECT * FROM FirstTenPackages ORDER BY id ASC`).all() as Array<Record<string, unknown>>
  ).map((r) => ({
    ...r,
    chat_perks: parsePerksJson(String(r.chat_perks_json || '[]')),
    remaining_slots: Math.max(0, Number(r.max_purchases || 10) - Number(r.purchases_count || 0)),
  }));
  const jodOrders = db
    .prepare(
      `SELECT o.*, u.username, COALESCE(u.public_id, u.id) as public_id, p.display_name
       FROM JodPurchaseOrders o
       INNER JOIN Users u ON u.id = o.user_id
       LEFT JOIN Profiles p ON p.user_id = o.user_id
       ORDER BY CASE WHEN o.status = 'pending' THEN 0 ELSE 1 END, o.created_at DESC
       LIMIT 100`
    )
    .all();

  res.json({
    gifts,
    subscriptions,
    profilePackages,
    profileFrames,
    luxuryAvatars,
    chatFrames,
    entryPacks,
    offers,
    phrasePacks,
    specialIds,
    jodPackages,
    firstTenPackages,
    jodOrders,
  });
});

router.patch('/gifts/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل الهدايا' });
    return;
  }
  const { name, icon, price, category, rarity, description, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE Gifts
     SET name = COALESCE(?, name),
         icon = COALESCE(?, icon),
         price = COALESCE(?, price),
         category = COALESCE(?, category),
         rarity = COALESCE(?, rarity),
         description = COALESCE(?, description),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof icon === 'string' && icon.trim() ? icon.trim().slice(0, 16) : null,
    typeof price === 'number' && price >= 1 ? Math.floor(price) : null,
    typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : null,
    typeof rarity === 'string' && rarity.trim() ? rarity.trim().slice(0, 40) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.post('/profile-packages', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية إنشاء الباقات' });
    return;
  }
  const {
    name,
    description,
    badge_icon,
    free_cover_grant,
    included_frame_key,
    price_coins,
    accent_color,
    accent_secondary,
    package_type,
    season_category,
    season_label,
    icon_name,
  } = req.body as Record<string, unknown>;

  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'اسم الباقة مطلوب' });
    return;
  }
  const isSeasonal = package_type === 'seasonal';
  const pkgKey = `${isSeasonal ? 'season' : 'pkg'}_custom_${Date.now().toString(36)}`;
  const validSeasonCats = new Set(['seasons', 'islamic', 'global', 'national']);
  const safeSeasonCat =
    isSeasonal && typeof season_category === 'string' && validSeasonCats.has(season_category)
      ? season_category
      : isSeasonal
        ? 'global'
        : '';
  const frameKey =
    typeof included_frame_key === 'string' && included_frame_key.trim() ? included_frame_key.trim() : null;

  // Newly created seasonal packages ALWAYS start unapproved (0) until explicitly approved by the Site Owner
  const info = db
    .prepare(
      `INSERT INTO ProfilePackages
        (package_key, name, description, badge_icon, tier_grant, free_cover_grant, included_frame_key, price_coins, accent_color, accent_secondary, package_type, season_key, season_category, season_label, is_owner_approved, icon_name, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      pkgKey,
      name.trim().slice(0, 80),
      typeof description === 'string' ? description.trim().slice(0, 260) : '',
      typeof badge_icon === 'string' && badge_icon.trim() ? badge_icon.trim().slice(0, 12) : '👑',
      pkgKey,
      Math.max(0, Math.min(50, Math.floor(Number(free_cover_grant) || 2))),
      frameKey,
      Math.max(1, Math.floor(Number(price_coins) || 400)),
      typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : '#D4AF37',
      typeof accent_secondary === 'string' ? accent_secondary.trim().slice(0, 20) : '',
      isSeasonal ? 'seasonal' : 'standard',
      isSeasonal ? pkgKey : '',
      safeSeasonCat,
      typeof season_label === 'string' ? season_label.trim().slice(0, 40) : '',
      isSeasonal ? 0 : 1,
      typeof icon_name === 'string' && icon_name.trim() ? icon_name.trim().slice(0, 30) : 'sparkles'
    );

  res.status(201).json({ id: Number(info.lastInsertRowid), package_key: pkgKey, is_owner_approved: isSeasonal ? 0 : 1 });
});

router.patch('/profile-packages/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل الباقات' });
    return;
  }
  const {
    name,
    description,
    badge_icon,
    free_cover_grant,
    included_frame_key,
    price_coins,
    accent_color,
    accent_secondary,
    season_category,
    season_label,
    icon_name,
    is_active,
  } = req.body as Record<string, unknown>;
  const existing = db.prepare(`SELECT * FROM ProfilePackages WHERE id = ?`).get(Number(req.params.id)) as
    | { id: number; included_frame_key: string | null }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'الباقة غير موجودة' });
    return;
  }
  const nextFrame =
    included_frame_key === undefined
      ? existing.included_frame_key
      : typeof included_frame_key === 'string' && included_frame_key.trim()
        ? included_frame_key.trim()
        : null;

  db.prepare(
    `UPDATE ProfilePackages
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         badge_icon = COALESCE(?, badge_icon),
         free_cover_grant = COALESCE(?, free_cover_grant),
         included_frame_key = ?,
         price_coins = COALESCE(?, price_coins),
         accent_color = COALESCE(?, accent_color),
         accent_secondary = COALESCE(?, accent_secondary),
         season_category = COALESCE(?, season_category),
         season_label = COALESCE(?, season_label),
         icon_name = COALESCE(?, icon_name),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null,
    typeof description === 'string' ? description.trim().slice(0, 260) : null,
    typeof badge_icon === 'string' && badge_icon.trim() ? badge_icon.trim().slice(0, 12) : null,
    typeof free_cover_grant === 'number' && free_cover_grant >= 0 ? Math.min(50, Math.floor(free_cover_grant)) : null,
    nextFrame,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof accent_secondary === 'string' ? accent_secondary.trim().slice(0, 20) : null,
    typeof season_category === 'string' ? season_category.trim().slice(0, 30) : null,
    typeof season_label === 'string' ? season_label.trim().slice(0, 40) : null,
    typeof icon_name === 'string' && icon_name.trim() ? icon_name.trim().slice(0, 30) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

// Strict Site Owner approval toggle for seasonal/occasion packages
router.patch('/profile-packages/:id/approval', requireSiteOwner, (req: AuthedRequest, res) => {
  const { approved } = req.body as { approved?: boolean };
  if (typeof approved !== 'boolean') {
    res.status(400).json({ error: 'حالة الموافقة مطلوبة' });
    return;
  }
  const info = db
    .prepare(`UPDATE ProfilePackages SET is_owner_approved = ? WHERE id = ?`)
    .run(approved ? 1 : 0, Number(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'الباقة غير موجودة' });
    return;
  }
  try {
    db.prepare(`INSERT INTO ModerationLogs (action_type, target_user_id, actor_user_id, reason) VALUES (?, ?, ?, ?)`).run(
      approved ? 'package_approve' : 'package_hide',
      req.authUser!.id,
      req.authUser!.id,
      `${approved ? 'اعتماد' : 'إخفاء'} باقة موسمية #${Number(req.params.id)}`
    );
  } catch {
    // Non-blocking audit insert
  }
  res.json({ ok: true, is_owner_approved: approved ? 1 : 0 });
});

router.post('/profile-packages/bulk-approval', requireSiteOwner, (req: AuthedRequest, res) => {
  const { season_category, approved } = req.body as { season_category?: string; approved?: boolean };
  if (typeof approved !== 'boolean') {
    res.status(400).json({ error: 'حالة الموافقة مطلوبة' });
    return;
  }
  const val = approved ? 1 : 0;
  let info;
  if (!season_category || season_category === 'all') {
    info = db.prepare(`UPDATE ProfilePackages SET is_owner_approved = ? WHERE package_type = 'seasonal'`).run(val);
  } else {
    info = db
      .prepare(`UPDATE ProfilePackages SET is_owner_approved = ? WHERE package_type = 'seasonal' AND season_category = ?`)
      .run(val, season_category);
  }
  res.json({ ok: true, updated: info.changes, is_owner_approved: val });
});

router.delete('/profile-packages/:id', requireSiteOwner, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM ProfilePackages WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

router.patch('/profile-frames/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل إطارات الملف' });
    return;
  }
  const { name, description, price_coins, accent_color, icon, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE ProfileFrames
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         price_coins = COALESCE(?, price_coins),
         accent_color = COALESCE(?, accent_color),
         icon = COALESCE(?, icon),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof icon === 'string' && icon.trim() ? icon.trim().slice(0, 12) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.patch('/luxury-avatars/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل الأفتارات الفخمة' });
    return;
  }
  const { name, description, price_coins, accent_color, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE LuxuryAvatars
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         price_coins = COALESCE(?, price_coins),
         accent_color = COALESCE(?, accent_color),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.patch('/chat-frames/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل إطارات الدردشة' });
    return;
  }
  const { name, description, price_coins, preview_color, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE ChatFrames
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         price_coins = COALESCE(?, price_coins),
         preview_color = COALESCE(?, preview_color),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof preview_color === 'string' && preview_color.trim() ? preview_color.trim().slice(0, 20) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.patch('/entry-packs/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل رسائل الدخول' });
    return;
  }
  const { name, description, template_text, price_coins, accent_color, icon, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE EntryMessagePacks
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         template_text = COALESCE(?, template_text),
         price_coins = COALESCE(?, price_coins),
         accent_color = COALESCE(?, accent_color),
         icon = COALESCE(?, icon),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof template_text === 'string' && template_text.trim() ? template_text.trim().slice(0, 200) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof icon === 'string' && icon.trim() ? icon.trim().slice(0, 12) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.post('/offers', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية إضافة العروض' });
    return;
  }
  const { title, subtitle, description, price_coins, original_price, bonus_coins, bonus_xp, tag, accent_color } = req.body as Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'عنوان العرض مطلوب' });
    return;
  }
  const price = Math.max(1, Math.floor(Number(price_coins) || 500));
  const orig = Math.max(price, Math.floor(Number(original_price) || price * 1.4));
  const info = db
    .prepare(
      `INSERT INTO StoreOffers (offer_key, title, subtitle, description, price_coins, original_price, bonus_coins, bonus_xp, tag, accent_color, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      `offer_${Date.now().toString(36)}`,
      title.trim().slice(0, 80),
      typeof subtitle === 'string' ? subtitle.trim().slice(0, 100) : '',
      typeof description === 'string' ? description.trim().slice(0, 260) : '',
      price,
      orig,
      Math.max(0, Math.floor(Number(bonus_coins) || 0)),
      Math.max(0, Math.floor(Number(bonus_xp) || 0)),
      typeof tag === 'string' && tag.trim() ? tag.trim().slice(0, 40) : 'عرض مميز',
      typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : '#D4AF37'
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.patch('/offers/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل العروض' });
    return;
  }
  const { title, subtitle, description, price_coins, original_price, bonus_coins, bonus_xp, tag, accent_color, is_active } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE StoreOffers
     SET title = COALESCE(?, title),
         subtitle = COALESCE(?, subtitle),
         description = COALESCE(?, description),
         price_coins = COALESCE(?, price_coins),
         original_price = COALESCE(?, original_price),
         bonus_coins = COALESCE(?, bonus_coins),
         bonus_xp = COALESCE(?, bonus_xp),
         tag = COALESCE(?, tag),
         accent_color = COALESCE(?, accent_color),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : null,
    typeof subtitle === 'string' ? subtitle.trim().slice(0, 100) : null,
    typeof description === 'string' ? description.trim().slice(0, 260) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof original_price === 'number' && original_price >= 1 ? Math.floor(original_price) : null,
    typeof bonus_coins === 'number' && bonus_coins >= 0 ? Math.floor(bonus_coins) : null,
    typeof bonus_xp === 'number' && bonus_xp >= 0 ? Math.floor(bonus_xp) : null,
    typeof tag === 'string' ? tag.trim().slice(0, 40) : null,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.delete('/offers/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية حذف العروض' });
    return;
  }
  db.prepare(`DELETE FROM StoreOffers WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

router.patch('/phrase-packs/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل حزم العبارات' });
    return;
  }
  const { name, description, price_coins, badge_color, icon } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE PhrasePacks
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         price_coins = COALESCE(?, price_coins),
         badge_color = COALESCE(?, badge_color),
         icon = COALESCE(?, icon)
     WHERE id = ?`
  ).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : null,
    typeof description === 'string' ? description.trim().slice(0, 200) : null,
    typeof price_coins === 'number' && price_coins >= 1 ? Math.floor(price_coins) : null,
    typeof badge_color === 'string' && badge_color.trim() ? badge_color.trim().slice(0, 20) : null,
    typeof icon === 'string' && icon.trim() ? icon.trim().slice(0, 12) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

// ======================== JOD PACKAGES, FIRST-10 & ORDERS MANAGEMENT ========================
router.post('/jod-packages', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية إدارة باقات الدينار الأردني' });
    return;
  }
  const { title, subtitle, description, tag, coins_amount, bonus_coins, price_jod, chat_perks, accent_color } =
    req.body as Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'عنوان الباقة مطلوب' });
    return;
  }
  const coins = Math.max(10, Math.floor(Number(coins_amount) || 500));
  const bonus = Math.max(0, Math.floor(Number(bonus_coins) || 0));
  const priceJod = Math.max(0.5, Math.round((Number(price_jod) || 3) * 100) / 100);
  const perksArr = Array.isArray(chat_perks)
    ? chat_perks.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
    : [];
  const nextOrder =
    Number((db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM JodCoinPackages`).get() as { m: number }).m) + 1;

  const info = db
    .prepare(
      `INSERT INTO JodCoinPackages (
        package_key, title, subtitle, description, tag, coins_amount, bonus_coins,
        price_jod, chat_perks_json, accent_color, sort_order, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      `jod_${Date.now().toString(36)}`,
      title.trim().slice(0, 80),
      typeof subtitle === 'string' ? subtitle.trim().slice(0, 120) : '',
      typeof description === 'string' ? description.trim().slice(0, 300) : '',
      typeof tag === 'string' && tag.trim() ? tag.trim().slice(0, 40) : 'باقة عملات',
      coins,
      bonus,
      priceJod,
      JSON.stringify(perksArr),
      typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : '#D4AF37',
      nextOrder
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.patch('/jod-packages/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل باقات الدينار الأردني' });
    return;
  }
  const { title, subtitle, description, tag, coins_amount, bonus_coins, price_jod, chat_perks, accent_color, is_active } =
    req.body as Record<string, unknown>;
  const perksJson = Array.isArray(chat_perks)
    ? JSON.stringify(chat_perks.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())))
    : null;
  db.prepare(
    `UPDATE JodCoinPackages
     SET title = COALESCE(?, title),
         subtitle = COALESCE(?, subtitle),
         description = COALESCE(?, description),
         tag = COALESCE(?, tag),
         coins_amount = COALESCE(?, coins_amount),
         bonus_coins = COALESCE(?, bonus_coins),
         price_jod = COALESCE(?, price_jod),
         chat_perks_json = COALESCE(?, chat_perks_json),
         accent_color = COALESCE(?, accent_color),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : null,
    typeof subtitle === 'string' ? subtitle.trim().slice(0, 120) : null,
    typeof description === 'string' ? description.trim().slice(0, 300) : null,
    typeof tag === 'string' ? tag.trim().slice(0, 40) : null,
    typeof coins_amount === 'number' && coins_amount >= 1 ? Math.floor(coins_amount) : null,
    typeof bonus_coins === 'number' && bonus_coins >= 0 ? Math.floor(bonus_coins) : null,
    typeof price_jod === 'number' && price_jod >= 0.25 ? Math.round(price_jod * 100) / 100 : null,
    perksJson,
    typeof accent_color === 'string' && accent_color.trim() ? accent_color.trim().slice(0, 20) : null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.delete('/jod-packages/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية حذف باقات الدينار' });
    return;
  }
  db.prepare(`DELETE FROM JodCoinPackages WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

router.patch('/first-ten-packages/:id', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية تعديل باقة أول 10 مشتركين' });
    return;
  }
  const {
    title,
    subtitle,
    description,
    price_jod,
    price_coins,
    coins_reward,
    free_cover_grant,
    included_entry_pack_key,
    included_chat_frame_key,
    max_purchases,
    chat_perks,
    is_active,
  } = req.body as Record<string, unknown>;
  const perksJson = Array.isArray(chat_perks)
    ? JSON.stringify(chat_perks.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())))
    : null;
  db.prepare(
    `UPDATE FirstTenPackages
     SET title = COALESCE(?, title),
         subtitle = COALESCE(?, subtitle),
         description = COALESCE(?, description),
         price_jod = COALESCE(?, price_jod),
         price_coins = COALESCE(?, price_coins),
         coins_reward = COALESCE(?, coins_reward),
         free_cover_grant = COALESCE(?, free_cover_grant),
         included_entry_pack_key = COALESCE(?, included_entry_pack_key),
         included_chat_frame_key = COALESCE(?, included_chat_frame_key),
         max_purchases = COALESCE(?, max_purchases),
         chat_perks_json = COALESCE(?, chat_perks_json),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    typeof title === 'string' && title.trim() ? title.trim().slice(0, 90) : null,
    typeof subtitle === 'string' ? subtitle.trim().slice(0, 140) : null,
    typeof description === 'string' ? description.trim().slice(0, 400) : null,
    typeof price_jod === 'number' && price_jod >= 0 ? Math.round(price_jod * 100) / 100 : null,
    typeof price_coins === 'number' && price_coins >= 0 ? Math.floor(price_coins) : null,
    typeof coins_reward === 'number' && coins_reward >= 0 ? Math.floor(coins_reward) : null,
    typeof free_cover_grant === 'number' && free_cover_grant >= 0 ? Math.floor(free_cover_grant) : null,
    typeof included_entry_pack_key === 'string' && included_entry_pack_key.trim() ? included_entry_pack_key.trim() : null,
    typeof included_chat_frame_key === 'string' && included_chat_frame_key.trim() ? included_chat_frame_key.trim() : null,
    typeof max_purchases === 'number' && max_purchases >= 1 ? Math.floor(max_purchases) : null,
    perksJson,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.post('/jod-orders/:id/approve', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية اعتماد طلبات الشحن' });
    return;
  }
  const orderId = Number(req.params.id);
  const { admin_note } = req.body as { admin_note?: string };

  try {
    const result = db.transaction(() => {
      const order = db.prepare(`SELECT * FROM JodPurchaseOrders WHERE id = ?`).get(orderId) as
        | {
            id: number;
            user_id: number;
            order_type: 'jod_coin' | 'first_ten';
            ref_id: number;
            title: string;
            status: string;
          }
        | undefined;
      if (!order) throw new Error('الطلب غير موجود');
      if (order.status !== 'pending') throw new Error('تمت معالجة هذا الطلب مسبقاً');

      let fulfillment: unknown = null;
      if (order.order_type === 'first_ten') {
        fulfillment = fulfillFirstTenPackageForUser({
          packageId: order.ref_id,
          userId: order.user_id,
          orderId: order.id,
          chargeCoins: false,
        });
      } else {
        fulfillment = fulfillJodCoinPackageForUser({
          packageId: order.ref_id,
          userId: order.user_id,
          orderId: order.id,
        });
      }

      db.prepare(
        `UPDATE JodPurchaseOrders
         SET status = 'approved', admin_note = ?, reviewed_by = ?, reviewed_at = ?
         WHERE id = ? AND status = 'pending'`
      ).run(typeof admin_note === 'string' ? admin_note.trim().slice(0, 240) : '', req.authUser!.id, Date.now(), order.id);

      return { order, fulfillment };
    })();

    sendToUser(result.order.user_id, 'store:order_approved', {
      orderId,
      title: result.order.title,
    });
    res.json({ ok: true, fulfillment: result.fulfillment });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.post('/jod-orders/:id/reject', (req: AuthedRequest, res) => {
  if (!canManageStore(req)) {
    res.status(403).json({ error: 'ليست لديك صلاحية رفض طلبات الشحن' });
    return;
  }
  const orderId = Number(req.params.id);
  const { admin_note } = req.body as { admin_note?: string };
  const order = db.prepare(`SELECT * FROM JodPurchaseOrders WHERE id = ?`).get(orderId) as
    | { id: number; user_id: number; title: string; status: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'الطلب غير موجود' });
    return;
  }
  if (order.status !== 'pending') {
    res.status(400).json({ error: 'تمت معالجة هذا الطلب مسبقاً' });
    return;
  }
  const note = typeof admin_note === 'string' && admin_note.trim() ? admin_note.trim().slice(0, 240) : 'تعذر تأكيد الحوالة';
  db.prepare(
    `UPDATE JodPurchaseOrders SET status = 'rejected', admin_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`
  ).run(note, req.authUser!.id, Date.now(), orderId);
  createNotification(
    order.user_id,
    'store',
    `❌ لم يتم اعتماد طلب "${order.title}"`,
    note,
    'store'
  );
  res.json({ ok: true });
});

export default router;
