import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, mediaUploadsDir } from '../db.ts';
import { getUserChatPerks, getUsersChatPerksMap } from '../storeBundles.ts';
import {
  type AuthedRequest,
  canViewUserReports,
  checkRateLimit,
  createSession,
  getModeratorDurationLimits,
  getRadioModeratorPermissions,
  getUserWithPermissions,
  hasPermission,
  hashPassword,
  optionalAuth,
  requireAuth,
  resetRateLimit,
  revokeSession,
  safeTimingEqual,
  sha256Hex,
  verifyPassword,
} from '../auth.ts';
import {
  advanceTaskProgress,
  createNotification,
  evaluateBadges,
  recordHeartbeat,
} from '../engine.ts';
import { getOnlineUserIds, isAuthorizedBroadcaster, sendToUser } from '../ws.ts';
import { isAllowedPresetAvatar, isOwnerExclusiveAvatar, OWNER_EXCLUSIVE_AVATAR, PRESET_AVATARS } from '../avatars.ts';
import { isSmtpConfigured, sendVerificationEmail } from '../mailer.ts';
import { getFlagByCode, isFlagFreeToday } from '../seasonal.ts';

function getBaseAppUrl(req: { protocol?: string; get: (h: string) => string | undefined }): string {
  if (process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL.trim())) {
    return process.env.APP_URL.trim().replace(/\/+$/, '');
  }
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${proto}://${host}`;
}

const resendEmailCooldown = new Map<string, number>();

const RESERVED_OWNER_NAMES = new Set(['boss', 'شيخ الخيمه', 'شيخ الخيمة', 'مالك الموقع']);
function isReservedOwnerText(val: string | undefined | null): boolean {
  if (!val) return false;
  return RESERVED_OWNER_NAMES.has(val.trim().toLowerCase());
}

function allocateRandomPublicId(): number {
  for (let i = 0; i < 60; i++) {
    const candidate = crypto.randomInt(100000, 999999);
    const takenUser = db.prepare(`SELECT 1 FROM Users WHERE public_id = ?`).get(candidate);
    const takenSid = db.prepare(`SELECT 1 FROM SpecialIds WHERE code_id = ?`).get(candidate);
    if (!takenUser && !takenSid) return candidate;
  }
  return crypto.randomInt(1000000, 9999999);
}

const router = Router();

function getFirebaseApiKey(): string | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    return raw.apiKey || null;
  } catch {
    return null;
  }
}

const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, mediaUploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
    cb(null, ok);
  },
});

function buildFullUserPayload(userId: number) {
  const auth = getUserWithPermissions(userId);
  if (!auth) return null;
  const profile = db.prepare(`SELECT * FROM Profiles WHERE user_id = ?`).get(userId);
  const wallet = db.prepare(`SELECT * FROM Wallets WHERE user_id = ?`).get(userId);
  const exp = db
    .prepare(
      `SELECT ue.*, l.name as level_name, l.stage_name, l.stage_index, l.sub_level, l.color as level_color,
              l.glow_color as level_glow, l.frame_style as level_frame
       FROM UserExperience ue
       INNER JOIN Levels l ON l.id = ue.current_level_id
       WHERE ue.user_id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  const nextLevel = exp
    ? db.prepare(`SELECT * FROM Levels WHERE id > ? ORDER BY id ASC LIMIT 1`).get(exp.current_level_id)
    : null;

  const activeSub = db
    .prepare(
      `SELECT us.*, s.name as tier_name, s.tier_key, s.color as tier_color
       FROM UserSubscriptions us
       INNER JOIN Subscriptions s ON s.id = us.subscription_id
       WHERE us.user_id = ? AND us.status = 'active' AND us.ends_at > ?
       ORDER BY s.price_coins DESC LIMIT 1`
    )
    .get(userId, Date.now());

  const effects = db
    .prepare(
      `SELECT ume.*, me.name, me.css_class, me.preview_color
       FROM UserMessageEffects ume
       INNER JOIN MessageEffects me ON me.key = ume.effect_key
       WHERE ume.user_id = ? AND (ume.expires_at IS NULL OR ume.expires_at > ?)`
    )
    .all(userId, Date.now());

  const badgesCount = (db.prepare(`SELECT COUNT(*) as c FROM UserBadges WHERE user_id = ?`).get(userId) as { c: number }).c;
  const unreadNotifications = (
    db.prepare(`SELECT COUNT(*) as c FROM Notifications WHERE user_id = ? AND is_read = 0`).get(userId) as { c: number }
  ).c;
  const unreadPmCount = (
    db.prepare(`SELECT COUNT(*) as c FROM PrivateMessages WHERE receiver_id = ? AND is_read = 0`).get(userId) as { c: number }
  ).c;

  const ownedChatFrames = (
    db.prepare(`SELECT frame_key FROM UserChatFrames WHERE user_id = ?`).all(userId) as Array<{ frame_key: string }>
  ).map((r) => r.frame_key);

  const ownedProfileFrames = (
    db.prepare(`SELECT frame_key FROM UserProfileFrames WHERE user_id = ?`).all(userId) as Array<{ frame_key: string }>
  ).map((r) => r.frame_key);

  const ownedEntryPacks = (
    db.prepare(`SELECT pack_key FROM UserEntryMessagePacks WHERE user_id = ?`).all(userId) as Array<{ pack_key: string }>
  ).map((r) => r.pack_key);

  const profObj = (profile || {}) as Record<string, unknown>;
  let ownedTiersArr: string[] = [];
  try {
    ownedTiersArr = JSON.parse(String(profObj.owned_profile_tiers_json || '[]'));
  } catch {
    ownedTiersArr = [];
  }
  const canUploadCustomPhoto =
    auth.is_site_owner === 1 || Number(profObj.can_upload_custom_avatar || 0) === 1 || ownedTiersArr.length > 0;
  const radioPerms = getRadioModeratorPermissions(userId);
  const canBroadcastVoice = isAuthorizedBroadcaster(userId, auth.is_site_owner === 1);

  const isRoomMod = Boolean(
    db
      .prepare(`SELECT 1 FROM RoomModerators WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`)
      .get(userId, Date.now())
  );
  const isRoomOwner = Boolean(db.prepare(`SELECT 1 FROM Rooms WHERE owner_id = ? LIMIT 1`).get(userId));
  const isModerator =
    auth.is_site_owner !== 1 &&
    (radioPerms.length > 0 ||
      isRoomMod ||
      isRoomOwner ||
      auth.permissions.some((p) =>
        [
          'admin.panel',
          'users.view',
          'users.manage',
          'users.mute',
          'users.kick',
          'users.ban',
          'messages.delete',
          'reports.view',
          'roles.manage',
          'rooms.manage_all',
          'competitions.manage',
          'radio.manage',
        ].includes(p)
      ));

  let manageableRoleIds: number[] = [];
  if (auth.is_site_owner === 1) {
    manageableRoleIds = (db.prepare(`SELECT id FROM Roles ORDER BY sort_order ASC`).all() as Array<{ id: number }>).map(
      (r) => r.id
    );
  } else {
    const actorMin = db
      .prepare(
        `SELECT MIN(r.sort_order) as m FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = ?`
      )
      .get(userId) as { m: number | null } | undefined;
    const minOrder = actorMin?.m ?? 9999;
    manageableRoleIds = (
      db
        .prepare(
          `SELECT DISTINCT rmt.target_role_id as id
           FROM RoleManageableTargets rmt
           INNER JOIN UserRoles ur ON ur.role_id = rmt.manager_role_id
           INNER JOIN Roles tr ON tr.id = rmt.target_role_id
           WHERE ur.user_id = ? AND tr.name != 'مالك الموقع' AND tr.sort_order > ?`
        )
        .all(userId, minOrder) as Array<{ id: number }>
    ).map((r) => r.id);
  }

  const ownedLuxuryAvatars = (
    db.prepare(`SELECT avatar_key FROM UserLuxuryAvatars WHERE user_id = ?`).all(userId) as Array<{ avatar_key: string }>
  ).map((r) => r.avatar_key);
  const ownedCountryFlags = (
    db.prepare(`SELECT flag_code FROM UserCountryFlags WHERE user_id = ?`).all(userId) as Array<{ flag_code: string }>
  ).map((r) => r.flag_code);
  const modLimits = getModeratorDurationLimits(userId);

  return {
    ...auth,
    radioPermissions: radioPerms,
    ownedChatFrames,
    ownedProfileFrames,
    ownedEntryPacks,
    ownedLuxuryAvatars,
    ownedCountryFlags,
    ownedChatPerks: getUserChatPerks(userId),
    modLimits,
    canUploadCustomPhoto,
    canBroadcastVoice,
    isModerator,
    manageableRoleIds,
    profile,
    wallet: wallet || { balance: 0, total_earned: 0, total_spent: 0 },
    experience: exp || { xp: 0, current_level_id: 1, level_name: 'النجمة البرونزية - المستوى الأول', stage_index: 1 },
    nextLevel,
    subscription: activeSub || null,
    effects,
    badgesCount,
    unreadNotifications,
    unreadPmCount,
  };
}

export const DEFAULT_HOME_CONTENT = {
  site_name: 'خيمتنا',
  site_slogan: 'خيمتنا.. جمعتنا أحلى',
  hero_description:
    'منصة عربية تجمع المجالس التفاعلية والدردشة المباشرة، إذاعة خيمتنا المتزامنة، متجر الهدايا، الأوسمة والمستويات، والمسابقات الحية في تجربة مستوحاة من دفء الخيمة العربية.',
  primary_cta: 'دخول سريع للدردشة',
  login_cta: 'تسجيل الدخول',
  register_cta: 'إنشاء حساب',
  rooms_cta: 'استعراض الغرف',
  sections_heading: 'أقسام خيمتنا',
  footer_text: 'خيمتنا – KHEIMTNA · خيمتنا.. جمعتنا أحلى · جميع الحقوق محفوظة',
  slides: [
    {
      id: 1,
      title: 'خيمة الضيافة والبدو ليلاً',
      phrase: 'خيمتنا.. هنا تحلى اللمة',
      artType: 'camp-lanterns' as const,
    },
    {
      id: 2,
      title: 'قافلة الإبل والبدو عند الغروب',
      phrase: 'أصالة الصحراء ورفقة الدرب',
      artType: 'caravan-twilight' as const,
    },
    {
      id: 3,
      title: 'جلسة القهوة العربية والأصحاب',
      phrase: 'مكانك بين أهلك وناسك',
      artType: 'dallah-hearth' as const,
    },
    {
      id: 4,
      title: 'أمسية العود والسمر البدوي',
      phrase: 'سوالفنا ما تنتهي تحت النجوم',
      artType: 'oud-stargaze' as const,
    },
    {
      id: 5,
      title: 'الصقار والخيمة التراثية',
      phrase: 'حيّاكم الله في خيمتنا',
      artType: 'falcon-ridge' as const,
    },
  ],
};

const DEFAULT_ART_ORDER = [
  'camp-lanterns',
  'caravan-twilight',
  'dallah-hearth',
  'oud-stargaze',
  'falcon-ridge',
] as const;

export function getHomeContentConfig() {
  const row = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'home_content_json'`).get() as
    | { value: string }
    | undefined;
  if (!row?.value) return DEFAULT_HOME_CONTENT;
  try {
    const parsed = JSON.parse(row.value) as Partial<typeof DEFAULT_HOME_CONTENT>;
    const rawSlides = Array.isArray(parsed.slides) && parsed.slides.length > 0 ? parsed.slides : DEFAULT_HOME_CONTENT.slides;
    const normalizedSlides = rawSlides.map((s, idx) => {
      const slide = s as { id?: number; title?: string; phrase?: string; image?: string; artType?: string };
      const isLegacyStaticImg =
        typeof slide.image === 'string' &&
        (slide.image.includes('/src/assets/images/hero_') || slide.image.includes('/src/assets/images/cartoon_'));
      if (isLegacyStaticImg || (!slide.image && !slide.artType)) {
        return {
          id: slide.id || idx + 1,
          title: slide.title || DEFAULT_HOME_CONTENT.slides[idx % DEFAULT_HOME_CONTENT.slides.length].title,
          phrase: slide.phrase || DEFAULT_HOME_CONTENT.slides[idx % DEFAULT_HOME_CONTENT.slides.length].phrase,
          artType: DEFAULT_ART_ORDER[idx % DEFAULT_ART_ORDER.length],
        };
      }
      return slide;
    });
    return {
      ...DEFAULT_HOME_CONTENT,
      ...parsed,
      slides: normalizedSlides,
    };
  } catch {
    return DEFAULT_HOME_CONTENT;
  }
}

router.get('/home-content', (_req, res) => {
  res.json({ content: getHomeContentConfig() });
});

router.get('/auth/status', (_req, res) => {
  const ownerCount = (db.prepare(`SELECT COUNT(*) as c FROM Users WHERE is_site_owner = 1`).get() as { c: number }).c;
  const totalUsers = (db.prepare(`SELECT COUNT(*) as c FROM Users`).get() as { c: number }).c;
  const settingsRows = db.prepare(`SELECT key, value FROM SiteSettings`).all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  res.json({
    hasSiteOwner: ownerCount > 0,
    totalUsers,
    onlineCount: getOnlineUserIds().length,
    settings,
    homeContent: getHomeContentConfig(),
  });
});

// One-time atomic first-run Site Owner claim (per security guidelines)
router.post('/auth/claim-owner', (req, res) => {
  const { username, email, password, displayName } = req.body as Record<string, string>;
  if (!username || username.trim().length < 3 || !email || !email.includes('@') || !password || password.length < 6) {
    res.status(400).json({ error: 'يرجى إدخال اسم مستخدم وبريد إلكتروني وكلمة مرور صالحة (6 أحرف على الأقل)' });
    return;
  }

  const ownerExists = (db.prepare(`SELECT COUNT(*) as c FROM Users WHERE is_site_owner = 1`).get() as { c: number }).c > 0;
  if (ownerExists) {
    res.status(409).json({ error: 'تم إعداد مالك الموقع مسبقاً' });
    return;
  }

  const cleanUser = username.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = (displayName || cleanUser).trim();
  const pwHash = hashPassword(password);

  try {
    const userId = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO Users (username, email, password_hash, email_verified, is_site_owner) VALUES (?, ?, ?, 1, 1)`
        )
        .run(cleanUser, cleanEmail, pwHash);
      const id = Number(info.lastInsertRowid);
      db.prepare(`INSERT INTO Profiles (user_id, display_name, bio, status_text) VALUES (?, ?, ?, ?)`).run(
        id,
        cleanName,
        'مؤسس ومالك منصة خيمتنا',
        'مالك الموقع'
      );
      db.prepare(`INSERT INTO Wallets (user_id, balance, total_earned) VALUES (?, 5000, 5000)`).run(id);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, 5000, 'owner_grant', 'رصيد التأسيس لمالك الموقع')`
      ).run(id);
      db.prepare(`INSERT INTO UserExperience (user_id, xp, current_level_id) VALUES (?, 0, 1)`).run(id);

      const ownerRole = db.prepare(`SELECT id FROM Roles WHERE name = 'مالك الموقع' LIMIT 1`).get() as { id: number } | undefined;
      if (ownerRole) {
        db.prepare(`INSERT OR IGNORE INTO UserRoles (user_id, role_id) VALUES (?, ?)`).run(id, ownerRole.id);
      }
      db.prepare(
        `INSERT INTO ActivityLogs (user_id, action, details) VALUES (?, 'claim_owner', 'تأسيس حساب مالك الموقع')`
      ).run(id);
      return id;
    })();

    evaluateBadges(userId);
    const token = createSession(userId);
    res.status(201).json({ token, user: buildFullUserPayload(userId) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message.includes('UNIQUE') ? 'اسم المستخدم أو البريد مستخدم بالفعل' : 'تعذر إنشاء الحساب' });
  }
});

router.post('/auth/register', async (req, res) => {
  const regOpen = (db.prepare(`SELECT value FROM SiteSettings WHERE key = 'registration_open'`).get() as { value: string } | undefined)?.value;
  if (regOpen === 'false') {
    res.status(403).json({ error: 'التسجيل مغلق مؤقتاً من قبل الإدارة' });
    return;
  }

  const { username, email, password, displayName, display_name } = req.body as Record<string, string>;
  if (!username || username.trim().length < 3 || !email || !email.includes('@') || !password || password.length < 6) {
    res.status(400).json({ error: 'تحقق من صحة اسم المستخدم (3 أحرف+) والبريد وكلمة المرور (6 أحرف+)' });
    return;
  }

  const cleanUser = username.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = (displayName || display_name || cleanUser).trim();
  if (isReservedOwnerText(cleanUser) || isReservedOwnerText(cleanName)) {
    res.status(403).json({ error: 'هذا الاسم أو اللقب محجوز حصرياً لمالك الموقع' });
    return;
  }
  const verificationCode = String(crypto.randomInt(100000, 999999));
  const codeHash = sha256Hex(verificationCode);
  const verifyToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + 30 * 60 * 1000;
  const pwHash = hashPassword(password);
  const newPublicId = allocateRandomPublicId();

  try {
    db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO Users (username, email, password_hash, email_verified, verification_code, email_verify_code_hash, email_verify_expires_at, email_verify_token, public_id)
           VALUES (?, ?, ?, 0, NULL, ?, ?, ?, ?)`
        )
        .run(cleanUser, cleanEmail, pwHash, codeHash, expiresAt, verifyToken, newPublicId);
      const id = Number(info.lastInsertRowid);
      db.prepare(`INSERT INTO Profiles (user_id, display_name, bio) VALUES (?, ?, ?)`).run(
        id,
        cleanName,
        'عضو جديد في مجالس خيمتنا'
      );
      db.prepare(`INSERT INTO Wallets (user_id, balance, total_earned) VALUES (?, 150, 150)`).run(id);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, 150, 'welcome_bonus', 'هدية الترحيب عند التسجيل')`
      ).run(id);
      db.prepare(`INSERT INTO UserExperience (user_id, xp, current_level_id) VALUES (?, 0, 1)`).run(id);
      const memberRole = db.prepare(`SELECT id FROM Roles WHERE name = 'عضو عادي' LIMIT 1`).get() as { id: number } | undefined;
      if (memberRole) {
        db.prepare(`INSERT OR IGNORE INTO UserRoles (user_id, role_id) VALUES (?, ?)`).run(id, memberRole.id);
      }
      db.prepare(`INSERT INTO ActivityLogs (user_id, action, details) VALUES (?, 'register', ?)`).run(id, cleanUser);
      return id;
    })();

    const verifyUrl = `${getBaseAppUrl(req)}/api/auth/confirm-email?token=${encodeURIComponent(verifyToken)}`;
    const mailResult = await sendVerificationEmail({
      to: cleanEmail,
      displayName: cleanName,
      code: verificationCode,
      verifyUrl,
    });

    // Strictly do NOT create a session until the email is verified
    res.status(201).json({
      requiresVerification: true,
      email: cleanEmail,
      public_id: newPublicId,
      mailConfigured: mailResult.configured,
      mailSent: mailResult.sent,
      message: mailResult.sent
        ? 'تم إنشاء حسابك وإرسال رسالة التأكيد إلى بريدك الإلكتروني. يرجى تأكيد بريدك ثم تسجيل الدخول.'
        : 'تم إنشاء حسابك بانتظار توثيق البريد الإلكتروني. يرجى ضبط إعدادات SMTP لإرسال رسائل التأكيد تلقائياً أو التواصل مع مالك الموقع لتفعيل الحساب.',
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message.includes('UNIQUE') ? 'اسم المستخدم أو البريد مسجل بالفعل' : 'فشل التسجيل' });
  }
});

router.post('/auth/verify-code', (req, res) => {
  const { email, code } = req.body as { email?: string; code?: string };
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanCode = (code || '').trim();
  if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
    res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني ورمز التحقق المكوّن من 6 أرقام' });
    return;
  }
  const rlKey = `${req.ip || 'ip'}:${cleanEmail}`;
  const rl = checkRateLimit('verify_code', rlKey, 8, 15 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `تم تجاوز عدد محاولات التحقق. يرجى الانتظار ${rl.retryAfterSec} ثانية.` });
    return;
  }
  const user = db
    .prepare(
      `SELECT id, status, email_verified, email_verify_code_hash, verification_code, email_verify_expires_at
       FROM Users WHERE email = ?`
    )
    .get(cleanEmail) as
    | {
        id: number;
        status: string;
        email_verified: number;
        email_verify_code_hash: string | null;
        verification_code: string | null;
        email_verify_expires_at: number | null;
      }
    | undefined;
  if (!user) {
    res.status(400).json({ error: 'رمز التحقق غير صحيح أو منتهي الصلاحية' });
    return;
  }
  if (user.email_verified === 1) {
    res.json({ ok: true, alreadyVerified: true });
    return;
  }
  if (user.email_verify_expires_at && user.email_verify_expires_at < Date.now()) {
    res.status(400).json({ error: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد' });
    return;
  }
  const candidateHash = sha256Hex(cleanCode);
  let matched = false;
  if (user.email_verify_code_hash) {
    matched = safeTimingEqual(candidateHash, user.email_verify_code_hash);
  } else if (user.verification_code) {
    matched = safeTimingEqual(user.verification_code, cleanCode);
  }
  if (!matched) {
    res.status(400).json({ error: 'رمز التحقق غير صحيح' });
    return;
  }
  if (user.status === 'banned') {
    res.status(403).json({ error: 'هذا الحساب محظور من دخول المنصة' });
    return;
  }
  resetRateLimit('verify_code', rlKey);
  db.prepare(
    `UPDATE Users SET email_verified = 1, verification_code = NULL, email_verify_code_hash = NULL, email_verify_expires_at = NULL, email_verify_token = NULL, last_active_at = ? WHERE id = ?`
  ).run(Date.now(), user.id);
  const token = createSession(user.id);
  res.json({ ok: true, token, user: buildFullUserPayload(user.id) });
});

router.post('/auth/resend-verification-email', async (req, res) => {
  const cleanEmail = String((req.body as { email?: string }).email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صالح' });
    return;
  }
  const now = Date.now();
  const last = resendEmailCooldown.get(cleanEmail) || 0;
  if (now - last < 45000) {
    const waitSec = Math.ceil((45000 - (now - last)) / 1000);
    res.status(429).json({ error: `يرجى الانتظار ${waitSec} ثانية قبل إعادة إرسال رسالة التأكيد` });
    return;
  }
  resendEmailCooldown.set(cleanEmail, now);

  const user = db
    .prepare(
      `SELECT u.id, u.email_verified, p.display_name
       FROM Users u LEFT JOIN Profiles p ON p.user_id = u.id
       WHERE u.email = ?`
    )
    .get(cleanEmail) as { id: number; email_verified: number; display_name: string | null } | undefined;

  if (!user || user.email_verified === 1) {
    // Avoid disclosing whether an email exists
    res.json({ ok: true, mailConfigured: isSmtpConfigured(), message: 'إذا كان البريد مسجلاً وغير موثّق فسيتم إرسال رسالة تأكيد جديدة.' });
    return;
  }
  const code = String(crypto.randomInt(100000, 999999));
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare(
    `UPDATE Users SET verification_code = NULL, email_verify_code_hash = ?, email_verify_expires_at = ?, email_verify_token = ? WHERE id = ?`
  ).run(sha256Hex(code), now + 30 * 60 * 1000, token, user.id);
  const verifyUrl = `${getBaseAppUrl(req)}/api/auth/confirm-email?token=${encodeURIComponent(token)}`;
  const mailResult = await sendVerificationEmail({
    to: cleanEmail,
    displayName: user.display_name || 'ضيفنا الكريم',
    code,
    verifyUrl,
  });
  res.json({
    ok: true,
    mailConfigured: mailResult.configured,
    mailSent: mailResult.sent,
    message: mailResult.sent
      ? 'تم إرسال رسالة تأكيد جديدة إلى بريدك الإلكتروني.'
      : 'إعدادات البريد الإلكتروني (SMTP) غير مفعّلة بعد على الخادم.',
  });
});

router.post('/auth/login', async (req, res) => {
  const { identifier, password } = req.body as Record<string, string>;
  if (!identifier || !password) {
    res.status(400).json({ error: 'يرجى إدخال البريد أو اسم المستخدم وكلمة المرور' });
    return;
  }
  const cleanIdent = identifier.trim().toLowerCase();
  const rlKey = `${req.ip || 'ip'}:${cleanIdent}`;
  const rl = checkRateLimit('login', rlKey, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `تم تجاوز الحد المسموح لمحاولات الدخول. يرجى الانتظار ${rl.retryAfterSec} ثانية.` });
    return;
  }

  const user = db
    .prepare(
      `SELECT id, email, password_hash, status, banned_until, email_verified, is_site_owner, login_email_verify
       FROM Users WHERE username = ? COLLATE NOCASE OR email = ?`
    )
    .get(identifier.trim(), cleanIdent) as
    | {
        id: number;
        email: string;
        password_hash: string;
        status: string;
        banned_until: number | null;
        email_verified: number;
        is_site_owner: number;
        login_email_verify: number;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    return;
  }

  if (user.status === 'banned') {
    if (user.banned_until && user.banned_until <= Date.now()) {
      db.prepare(`UPDATE Users SET status = 'active', banned_until = NULL WHERE id = ?`).run(user.id);
    } else {
      const rem = user.banned_until ? ` (المتبقي ${Math.ceil((user.banned_until - Date.now()) / 60000)} دقيقة)` : ' (حظر دائم)';
      res.status(403).json({ error: `هذا الحساب محظور من دخول المنصة${rem}` });
      return;
    }
  }

  if (user.is_site_owner !== 1 && user.email_verified !== 1) {
    res.status(403).json({
      error: 'لا يمكن الدخول قبل تأكيد بريدك الإلكتروني وتوثيق الحساب عبر رسالة التأكيد.',
      requiresVerification: true,
      email: user.email,
      mailConfigured: isSmtpConfigured(),
    });
    return;
  }

  resetRateLimit('login', rlKey);

  if (user.login_email_verify === 1) {
    const loginCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 10 * 60 * 1000;
    db.prepare(`UPDATE Users SET login_code = ?, login_code_expires_at = ? WHERE id = ?`).run(
      sha256Hex(loginCode),
      expiresAt,
      user.id
    );
    const mailResult = await sendVerificationEmail({
      to: user.email,
      displayName: identifier.trim(),
      code: loginCode,
      verifyUrl: getBaseAppUrl(req),
      purpose: 'login',
    });
    res.json({
      requiresEmailConfirmation: true,
      email: user.email,
      mailConfigured: mailResult.configured,
      mailSent: mailResult.sent,
    });
    return;
  }

  db.prepare(`UPDATE Users SET last_active_at = ? WHERE id = ?`).run(Date.now(), user.id);
  advanceTaskProgress(user.id, 'login', 1);
  evaluateBadges(user.id);
  const token = createSession(user.id);
  res.json({ token, user: buildFullUserPayload(user.id) });
});

router.post('/auth/confirm-login', (req, res) => {
  const { identifier, code } = req.body as { identifier?: string; code?: string };
  if (!identifier || !code) {
    res.status(400).json({ error: 'يرجى إدخال رمز تأكيد الدخول المرسل إلى بريدك' });
    return;
  }
  const cleanIdent = identifier.trim().toLowerCase();
  const rlKey = `${req.ip || 'ip'}:${cleanIdent}`;
  const rl = checkRateLimit('confirm_login', rlKey, 8, 10 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `تم تجاوز عدد محاولات التحقق. يرجى الانتظار ${rl.retryAfterSec} ثانية.` });
    return;
  }
  const user = db
    .prepare(`SELECT id, status, login_code, login_code_expires_at FROM Users WHERE username = ? COLLATE NOCASE OR email = ?`)
    .get(identifier.trim(), cleanIdent) as
    | { id: number; status: string; login_code: string | null; login_code_expires_at: number | null }
    | undefined;

  const cleanCode = code.trim();
  const candidateHash = sha256Hex(cleanCode);
  const matched = Boolean(
    user?.login_code &&
      (safeTimingEqual(candidateHash, user.login_code) || safeTimingEqual(cleanCode, user.login_code))
  );
  if (!user || !matched || !user.login_code_expires_at || user.login_code_expires_at < Date.now()) {
    res.status(400).json({ error: 'رمز تأكيد الدخول غير صحيح أو منتهي الصلاحية' });
    return;
  }
  if (user.status === 'banned') {
    res.status(403).json({ error: 'هذا الحساب محظور من دخول المنصة' });
    return;
  }

  resetRateLimit('confirm_login', rlKey);
  // Strictly NO XP / level / coin reward on login confirmation
  db.prepare(`UPDATE Users SET login_code = NULL, login_code_expires_at = NULL, last_active_at = ? WHERE id = ?`).run(
    Date.now(),
    user.id
  );
  const token = createSession(user.id);
  res.json({ token, user: buildFullUserPayload(user.id) });
});

router.post('/auth/firebase-google', async (req, res) => {
  const { idToken } = req.body as { idToken?: string };
  const apiKey = getFirebaseApiKey();
  if (!idToken || !apiKey) {
    res.status(400).json({ error: 'تعذر التحقق من جلسة Google حالياً' });
    return;
  }

  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) {
      res.status(401).json({ error: 'رمز المصادقة من Google غير صالح' });
      return;
    }
    const payload = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; displayName?: string; photoUrl?: string; localId?: string }>;
    };
    const fbUser = payload.users?.[0];
    if (!fbUser?.email || !fbUser.emailVerified) {
      res.status(403).json({ error: 'يجب استخدام بريد Google موثّق للدخول' });
      return;
    }

    const cleanEmail = fbUser.email.trim().toLowerCase();
    let existingUser = db.prepare(`SELECT id, status, is_site_owner FROM Users WHERE email = ?`).get(cleanEmail) as
      | { id: number; status: string; is_site_owner: number }
      | undefined;

    if (!existingUser) {
      const baseUsername = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 18) || 'guest';
      const uniqueUsername = `${baseUsername}_${crypto.randomInt(100, 999)}`;
      let cleanName = (fbUser.displayName || baseUsername).trim().slice(0, 50);
      if (isReservedOwnerText(cleanName)) cleanName = baseUsername;
      const pwHash = hashPassword(crypto.randomBytes(24).toString('hex'));
      const newPublicId = allocateRandomPublicId();

      const userId = db.transaction(() => {
        const info = db
          .prepare(`INSERT INTO Users (username, email, password_hash, email_verified, public_id) VALUES (?, ?, ?, 1, ?)`)
          .run(uniqueUsername, cleanEmail, pwHash, newPublicId);
        const id = Number(info.lastInsertRowid);
        db.prepare(`INSERT INTO Profiles (user_id, display_name, avatar_url, bio) VALUES (?, ?, ?, ?)`).run(
          id,
          cleanName,
          fbUser.photoUrl || '',
          'عضو مسجّل عبر توثيق Google'
        );
        db.prepare(`INSERT INTO Wallets (user_id, balance, total_earned) VALUES (?, 150, 150)`).run(id);
        db.prepare(
          `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, 150, 'welcome_bonus', 'هدية الترحيب عند التسجيل')`
        ).run(id);
        db.prepare(`INSERT INTO UserExperience (user_id, xp, current_level_id) VALUES (?, 0, 1)`).run(id);
        const memberRole = db.prepare(`SELECT id FROM Roles WHERE name = 'عضو عادي' LIMIT 1`).get() as { id: number } | undefined;
        if (memberRole) {
          db.prepare(`INSERT OR IGNORE INTO UserRoles (user_id, role_id) VALUES (?, ?)`).run(id, memberRole.id);
        }
        return id;
      })();
      existingUser = { id: userId, status: 'active', is_site_owner: 0 };
    } else {
      if (existingUser.is_site_owner === 1) {
        res.status(403).json({ error: 'دخول حساب المالك يتم حصرياً عبر اسم المستخدم وكلمة المرور الخاصة بالمالك' });
        return;
      }
      if (existingUser.status === 'banned') {
        res.status(403).json({ error: 'هذا الحساب محظور من دخول المنصة' });
        return;
      }
      // Mark verified with ZERO XP/level/coin reward
      db.prepare(`UPDATE Users SET email_verified = 1, last_active_at = ? WHERE id = ?`).run(Date.now(), existingUser.id);
    }

    const token = createSession(existingUser.id);
    res.json({ token, user: buildFullUserPayload(existingUser.id) });
  } catch {
    res.status(500).json({ error: 'تعذر إتمام تسجيل الدخول عبر Google' });
  }
});

router.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.authToken) revokeSession(req.authToken);
  res.json({ ok: true });
});

router.post('/auth/verify-email', requireAuth, (req: AuthedRequest, res) => {
  const { code, token } = req.body as { code?: string; token?: string };
  const row = db
    .prepare(`SELECT verification_code, email_verify_code_hash, email_verify_token, email_verify_expires_at, email_verified FROM Users WHERE id = ?`)
    .get(req.authUser!.id) as {
    verification_code: string | null;
    email_verify_code_hash: string | null;
    email_verify_token: string | null;
    email_verify_expires_at: number | null;
    email_verified: number;
  };
  if (row.email_verified === 1) {
    res.json({ ok: true, alreadyVerified: true, user: buildFullUserPayload(req.authUser!.id) });
    return;
  }
  if (row.email_verify_expires_at && row.email_verify_expires_at < Date.now()) {
    res.status(400).json({ error: 'انتهت صلاحية رمز التأكيد، يرجى طلب رمز جديد' });
    return;
  }
  const cleanCode = typeof code === 'string' ? code.trim() : '';
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  const codeMatches = Boolean(
    cleanCode &&
      ((row.email_verify_code_hash && safeTimingEqual(sha256Hex(cleanCode), row.email_verify_code_hash)) ||
        (row.verification_code && safeTimingEqual(cleanCode, row.verification_code)))
  );
  const tokenMatches = Boolean(cleanToken && row.email_verify_token && safeTimingEqual(cleanToken, row.email_verify_token));
  if (!codeMatches && !tokenMatches) {
    res.status(400).json({ error: 'رمز أو رابط التأكيد غير صحيح' });
    return;
  }
  // Strictly ZERO XP, ZERO level increase, and ZERO coin reward on email verification
  db.prepare(
    `UPDATE Users SET email_verified = 1, verification_code = NULL, email_verify_code_hash = NULL, email_verify_expires_at = NULL, email_verify_token = NULL WHERE id = ?`
  ).run(req.authUser!.id);
  res.json({ ok: true, user: buildFullUserPayload(req.authUser!.id) });
});

router.get('/auth/confirm-email', (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    res.status(400).send('<!doctype html><html lang="ar" dir="rtl"><body style="font-family:sans-serif;text-align:center;padding:40px;background:#0B0907;color:#F5EFE6"><h2>رابط التأكيد غير مكتمل</h2></body></html>');
    return;
  }
  const user = db.prepare(`SELECT id, email_verify_expires_at FROM Users WHERE email_verify_token = ?`).get(token) as
    | { id: number; email_verify_expires_at: number | null }
    | undefined;
  if (!user || (user.email_verify_expires_at && user.email_verify_expires_at < Date.now())) {
    res.status(404).send('<!doctype html><html lang="ar" dir="rtl"><body style="font-family:sans-serif;text-align:center;padding:40px;background:#0B0907;color:#F5EFE6"><h2>رابط التأكيد غير صالح أو منتهي الصلاحية</h2><a href="/" style="color:#D4AF37">العودة إلى خيمتنا</a></body></html>');
    return;
  }
  // Strictly ZERO XP, ZERO level increase, and ZERO coin reward
  db.prepare(
    `UPDATE Users SET email_verified = 1, verification_code = NULL, email_verify_code_hash = NULL, email_verify_expires_at = NULL, email_verify_token = NULL WHERE id = ?`
  ).run(user.id);
  res.send('<!doctype html><html lang="ar" dir="rtl"><body style="font-family:sans-serif;text-align:center;padding:48px;background:#0B0907;color:#F5EFE6"><h1 style="color:#D4AF37">تم تأكيد بريدك الإلكتروني بنجاح</h1><p>شكراً لك، يمكنك الآن العودة إلى منصة خيمتنا.</p><a href="/" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#D4AF37;color:#0B0907;border-radius:10px;text-decoration:none;font-weight:bold">العودة إلى خيمتنا</a></body></html>');
});

async function issueVerificationEmailMessage(
  userId: number,
  email: string,
  req: { protocol?: string; get: (h: string) => string | undefined }
) {
  const code = String(crypto.randomInt(100000, 999999));
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + 30 * 60 * 1000;
  db.prepare(
    `UPDATE Users SET verification_code = NULL, email_verify_code_hash = ?, email_verify_expires_at = ?, email_verify_token = ? WHERE id = ?`
  ).run(sha256Hex(code), expiresAt, token, userId);

  const prof = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(userId) as
    | { display_name: string }
    | undefined;
  const verifyUrl = `${getBaseAppUrl(req)}/api/auth/confirm-email?token=${encodeURIComponent(token)}`;
  const mailResult = await sendVerificationEmail({
    to: email,
    displayName: prof?.display_name || 'ضيفنا الكريم',
    code,
    verifyUrl,
    purpose: 'verify',
  });
  return {
    ok: true,
    mailConfigured: mailResult.configured,
    mailSent: mailResult.sent,
    message: mailResult.sent
      ? 'تم إرسال رسالة تأكيد البريد الإلكتروني بنجاح.'
      : 'خدمة إرسال البريد (SMTP) غير مفعّلة حالياً على الخادم.',
  };
}

router.post('/auth/request-verify', requireAuth, async (req: AuthedRequest, res) => {
  const rl = checkRateLimit('request_verify', String(req.authUser!.id), 4, 5 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `يرجى الانتظار ${rl.retryAfterSec} ثانية قبل طلب رمز جديد` });
    return;
  }
  res.json(await issueVerificationEmailMessage(req.authUser!.id, req.authUser!.email, req));
});

router.post('/auth/resend-verification', requireAuth, async (req: AuthedRequest, res) => {
  const rl = checkRateLimit('request_verify', String(req.authUser!.id), 4, 5 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `يرجى الانتظار ${rl.retryAfterSec} ثانية قبل طلب رمز جديد` });
    return;
  }
  res.json(await issueVerificationEmailMessage(req.authUser!.id, req.authUser!.email, req));
});

router.post('/auth/forgot-password', async (req, res) => {
  const { email } = req.body as { email?: string };
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني الصحيح' });
    return;
  }
  const rl = checkRateLimit('forgot_pw', `${req.ip || 'ip'}:${cleanEmail}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    res.status(429).json({ error: `تم تجاوز عدد الطلبات المسموح به. يرجى الانتظار ${rl.retryAfterSec} ثانية.` });
    return;
  }
  const user = db
    .prepare(
      `SELECT u.id, p.display_name
       FROM Users u LEFT JOIN Profiles p ON p.user_id = u.id
       WHERE u.email = ?`
    )
    .get(cleanEmail) as { id: number; display_name: string | null } | undefined;

  if (!user) {
    res.json({
      ok: true,
      mailConfigured: isSmtpConfigured(),
      message: 'إذا كان البريد مسجلاً لدينا، فسيتم إرسال رمز استعادة كلمة المرور إليه.',
    });
    return;
  }

  const resetCode = String(crypto.randomInt(100000, 999999));
  const expiresAt = Date.now() + 15 * 60 * 1000;
  db.prepare(`UPDATE Users SET reset_code = ?, reset_expires_at = ? WHERE id = ?`).run(
    sha256Hex(resetCode),
    expiresAt,
    user.id
  );
  const mailResult = await sendVerificationEmail({
    to: cleanEmail,
    displayName: user.display_name || 'ضيفنا الكريم',
    code: resetCode,
    verifyUrl: getBaseAppUrl(req),
    purpose: 'reset',
  });
  res.json({
    ok: true,
    mailConfigured: mailResult.configured,
    mailSent: mailResult.sent,
    message: mailResult.sent
      ? 'تم إرسال رمز استعادة كلمة المرور إلى بريدك الإلكتروني.'
      : 'إذا كان البريد مسجلاً لدينا، فسيتم إرسال رمز استعادة كلمة المرور إليه (تأكد من تفعيل SMTP على الخادم).',
  });
});

router.post('/auth/reset-password', (req, res) => {
  const { email, code, newPassword } = req.body as Record<string, string>;
  if (!email || !code || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'يرجى إدخال البريد والرمز وكلمة المرور الجديدة (6 أحرف+)' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const rlKey = `${req.ip || 'ip'}:${cleanEmail}`;
  const rl = checkRateLimit('reset_pw', rlKey, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    db.prepare(`UPDATE Users SET reset_code = NULL, reset_expires_at = NULL WHERE email = ?`).run(cleanEmail);
    res.status(429).json({ error: `تم إلغاء الرمز بسبب كثرة المحاولات الخاطئة. يرجى طلب رمز جديد بعد ${rl.retryAfterSec} ثانية.` });
    return;
  }
  const user = db
    .prepare(`SELECT id, reset_code, reset_expires_at FROM Users WHERE email = ?`)
    .get(cleanEmail) as { id: number; reset_code: string | null; reset_expires_at: number | null } | undefined;

  const cleanCode = code.trim();
  const codeMatches = Boolean(user?.reset_code && safeTimingEqual(sha256Hex(cleanCode), user.reset_code));
  if (!user || !codeMatches || !user.reset_expires_at || user.reset_expires_at < Date.now()) {
    res.status(400).json({ error: 'رمز الاستعادة غير صحيح أو منتهي الصلاحية' });
    return;
  }

  resetRateLimit('reset_pw', rlKey);
  const pwHash = hashPassword(newPassword);
  db.transaction(() => {
    db.prepare(`UPDATE Users SET password_hash = ?, reset_code = NULL, reset_expires_at = NULL WHERE id = ?`).run(
      pwHash,
      user.id
    );
    // Invalidate all prior active sessions after password recovery
    db.prepare(`DELETE FROM Sessions WHERE user_id = ?`).run(user.id);
  })();
  res.json({ ok: true });
});

router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: buildFullUserPayload(req.authUser!.id) });
});

router.post('/activity/heartbeat', requireAuth, (req: AuthedRequest, res) => {
  const { visible } = req.body as { visible?: boolean };
  const result = recordHeartbeat(req.authUser!.id, visible !== false);
  res.json({ ...result, user: buildFullUserPayload(req.authUser!.id) });
});

// Profiles
router.get('/users/directory', optionalAuth, (req: AuthedRequest, res) => {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const q = rawQ ? `%${rawQ}%` : '%';
  const rows = db
    .prepare(
      `SELECT u.id, COALESCE(u.public_id, u.id) as public_id, u.username, u.total_stay_seconds, u.created_at, u.is_site_owner,
              p.display_name, p.avatar_url, p.has_diamond_frame, p.active_profile_frame, p.profile_tier, p.bio, p.status_text,
              l.name as level_name, l.color as level_color, l.stage_index,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color
       FROM Users u
       INNER JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN UserExperience ue ON ue.user_id = u.id
       LEFT JOIN Levels l ON l.id = ue.current_level_id
       WHERE u.status != 'banned' AND (u.username LIKE ? OR p.display_name LIKE ? OR CAST(COALESCE(u.public_id, u.id) AS TEXT) LIKE ?)
       ORDER BY u.last_active_at DESC LIMIT 60`
    )
    .all(q, q, q) as Array<Record<string, unknown>>;
  const onlineIds = new Set(getOnlineUserIds());
  res.json({ users: rows.map((u) => ({ ...u, is_online: onlineIds.has(Number(u.id)) })) });
});

router.get('/users/:username', optionalAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(`SELECT id FROM Users WHERE username = ? COLLATE NOCASE`)
    .get(req.params.username) as { id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  const full = buildFullUserPayload(row.id);
  const badges = db
    .prepare(
      `SELECT b.*, ub.awarded_at FROM UserBadges ub INNER JOIN Badges b ON b.id = ub.badge_id WHERE ub.user_id = ? ORDER BY ub.awarded_at DESC`
    )
    .all(row.id);
  const giftsReceived = db
    .prepare(
      `SELECT gt.id, gt.total_price, gt.receiver_share, gt.created_at, g.name as gift_name, g.icon as gift_icon,
              p.display_name as sender_name, u.username as sender_username
       FROM GiftTransactions gt
       INNER JOIN Gifts g ON g.id = gt.gift_id
       INNER JOIN Users u ON u.id = gt.sender_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE gt.receiver_id = ? ORDER BY gt.created_at DESC LIMIT 20`
    )
    .all(row.id);
  const giftsSent = db
    .prepare(
      `SELECT gt.id, gt.total_price, gt.created_at, g.name as gift_name, g.icon as gift_icon,
              p.display_name as receiver_name, u.username as receiver_username
       FROM GiftTransactions gt
       INNER JOIN Gifts g ON g.id = gt.gift_id
       INNER JOIN Users u ON u.id = gt.receiver_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE gt.sender_id = ? ORDER BY gt.created_at DESC LIMIT 20`
    )
    .all(row.id);

  const onlineIds = new Set(getOnlineUserIds());
  const includeReports = canViewUserReports(req.authUser);
  const reportsCount = includeReports
    ? (db.prepare(`SELECT COUNT(*) as c FROM Reports WHERE target_user_id = ?`).get(row.id) as { c: number }).c
    : undefined;
  const warningsCount = includeReports
    ? (db.prepare(`SELECT COUNT(*) as c FROM UserWarnings WHERE user_id = ?`).get(row.id) as { c: number }).c
    : undefined;
  res.json({
    profileUser: full,
    isOnline: onlineIds.has(row.id),
    badges,
    giftsReceived,
    giftsSent,
    ...(includeReports ? { reportsCount, warningsCount } : {}),
  });
});

const ALLOWED_THEMES = new Set(['obsidian-gold', 'emerald-oasis', 'royal-sapphire', 'desert-copper']);
const ALLOWED_FONTS = new Set(['Cairo', 'Amiri', 'Tajawal', 'IBM Plex Sans Arabic']);
const ALLOWED_FONT_SIZES = new Set(['sm', 'md', 'lg']);

router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
  const {
    display_name,
    bio,
    status_text,
    allow_pm,
    privacy_show_online,
    privacy_show_gifts,
    reduce_motion,
    theme_key,
    font_family,
    font_size,
    font_color,
    profile_tier,
    login_email_verify,
    custom_welcome_message,
  } = req.body as Record<string, unknown>;
  const uid = req.authUser!.id;
  const safeTheme = typeof theme_key === 'string' && ALLOWED_THEMES.has(theme_key) ? theme_key : null;
  const safeFont = typeof font_family === 'string' && ALLOWED_FONTS.has(font_family) ? font_family : null;
  const safeFontSize = typeof font_size === 'string' && ALLOWED_FONT_SIZES.has(font_size) ? font_size : null;
  const safeFontColor =
    typeof font_color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(font_color.trim()) ? font_color.trim() : null;

  let safeTier: string | null = null;
  if (typeof profile_tier === 'string') {
    if (profile_tier === 'none') {
      safeTier = 'none';
    } else if (['royal', 'legendary', 'kheimtna'].includes(profile_tier)) {
      const pRow = db.prepare(`SELECT owned_profile_tiers_json FROM Profiles WHERE user_id = ?`).get(uid) as
        | { owned_profile_tiers_json?: string }
        | undefined;
      try {
        const owned = JSON.parse(pRow?.owned_profile_tiers_json || '[]') as string[];
        if (owned.includes(profile_tier) || req.authUser!.is_site_owner === 1) {
          safeTier = profile_tier;
        }
      } catch {
        // ignore invalid json
      }
    }
  }

  if (typeof login_email_verify === 'boolean') {
    db.prepare(`UPDATE Users SET login_email_verify = ? WHERE id = ?`).run(login_email_verify ? 1 : 0, uid);
  }

  const cleanDisplayName =
    typeof display_name === 'string' && display_name.trim() ? display_name.trim().slice(0, 50) : null;
  if (req.authUser!.is_site_owner !== 1 && cleanDisplayName && isReservedOwnerText(cleanDisplayName)) {
    res.status(403).json({ error: 'هذا الاسم الظاهر محجوز حصرياً لمالك الموقع' });
    return;
  }

  if (typeof custom_welcome_message === 'string') {
    const trimmedWelcome = custom_welcome_message.trim().slice(0, 160);
    if (trimmedWelcome && req.authUser!.is_site_owner !== 1) {
      const hasSub = db
        .prepare(`SELECT 1 FROM UserSubscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ? LIMIT 1`)
        .get(uid, Date.now());
      if (!hasSub) {
        res.status(403).json({ error: 'رسالة الترحيب الخاصة متاحة فقط عند الاشتراك في إحدى باقات العضوية من المتجر' });
        return;
      }
    }
    db.prepare(`UPDATE Profiles SET custom_welcome_message = ? WHERE user_id = ?`).run(trimmedWelcome, uid);
  }

  db.prepare(
    `UPDATE Profiles SET
       display_name = COALESCE(?, display_name),
       bio = COALESCE(?, bio),
       status_text = COALESCE(?, status_text),
       allow_pm = COALESCE(?, allow_pm),
       privacy_show_online = COALESCE(?, privacy_show_online),
       privacy_show_gifts = COALESCE(?, privacy_show_gifts),
       reduce_motion = COALESCE(?, reduce_motion),
       theme_key = COALESCE(?, theme_key),
       font_family = COALESCE(?, font_family),
       font_size = COALESCE(?, font_size),
       font_color = COALESCE(?, font_color),
       profile_tier = COALESCE(?, profile_tier)
     WHERE user_id = ?`
  ).run(
    req.authUser!.is_site_owner === 1 ? 'شيخ الخيمه' : cleanDisplayName,
    typeof bio === 'string' ? bio.slice(0, 400) : null,
    typeof status_text === 'string' ? status_text.slice(0, 80) : null,
    allow_pm === 'everyone' || allow_pm === 'friends' || allow_pm === 'none' ? allow_pm : null,
    typeof privacy_show_online === 'boolean' ? (privacy_show_online ? 1 : 0) : null,
    typeof privacy_show_gifts === 'boolean' ? (privacy_show_gifts ? 1 : 0) : null,
    typeof reduce_motion === 'boolean' ? (reduce_motion ? 1 : 0) : null,
    safeTheme,
    safeFont,
    safeFontSize,
    safeFontColor,
    safeTier,
    uid
  );

  const prof = db.prepare(`SELECT bio, avatar_url FROM Profiles WHERE user_id = ?`).get(uid) as {
    bio: string;
    avatar_url: string;
  };
  if (prof.bio && prof.bio.length > 5) {
    advanceTaskProgress(uid, 'profile_complete', 1);
  }
  res.json({ user: buildFullUserPayload(uid) });
});

router.post('/profile/upload', requireAuth, mediaUpload.single('file'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'يرجى رفع صورة صالحة (JPG, PNG, WEBP) بحد أقصى 5 ميجابايت' });
    return;
  }

  const uid = req.authUser!.id;
  const isOwner = req.authUser!.is_site_owner === 1;
  if (!isOwner) {
    const profGate = db
      .prepare(`SELECT can_upload_custom_avatar, owned_profile_tiers_json FROM Profiles WHERE user_id = ?`)
      .get(uid) as { can_upload_custom_avatar?: number; owned_profile_tiers_json?: string } | undefined;
    let tiers: string[] = [];
    try {
      tiers = JSON.parse(profGate?.owned_profile_tiers_json || '[]');
    } catch {
      tiers = [];
    }
    if (Number(profGate?.can_upload_custom_avatar || 0) !== 1 && tiers.length === 0) {
      try {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      } catch {
        // ignore unlink error
      }
      res.status(403).json({
        error: 'خاصية رفع الصور الخاصة من جهازك متاحة فقط بعد شراء باقة ترقية الملف من المتجر',
      });
      return;
    }
  }

  const isCover = req.body.kind === 'cover';
  const field = isCover ? 'cover_url' : 'avatar_url';
  const url = `/uploads/media/${req.file.filename}`;

  try {
    const chargeResult = db.transaction(() => {
      if (!isOwner) {
        if (!isCover) {
          const costRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'avatar_change_cost'`).get() as
            | { value: string }
            | undefined;
          const cost = Math.max(0, Number(costRow?.value ?? 250));
          if (cost > 0) {
            const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as
              | { balance: number }
              | undefined;
            if (!wallet || wallet.balance < cost) {
              throw new Error(`تغيير الصورة الشخصية مقفول حالياً ويتطلب دفع ${cost} عملة (رصيدك غير كافٍ)`);
            }
            const now = Date.now();
            db.prepare(
              `UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`
            ).run(cost, cost, now, uid);
            db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(cost, now);
            db.prepare(
              `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'avatar_change', 'رسوم تغيير الصورة الشخصية')`
            ).run(uid, -cost);
          }
          return { costPaid: cost, usedFreeCover: false };
        } else {
          const prof = db.prepare(`SELECT free_cover_changes FROM Profiles WHERE user_id = ?`).get(uid) as
            | { free_cover_changes: number }
            | undefined;
          if (prof && prof.free_cover_changes > 0) {
            db.prepare(`UPDATE Profiles SET free_cover_changes = free_cover_changes - 1 WHERE user_id = ?`).run(uid);
            return { costPaid: 0, usedFreeCover: true };
          }
          const costRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'cover_change_cost'`).get() as
            | { value: string }
            | undefined;
          const cost = Math.max(0, Number(costRow?.value ?? 150));
          if (cost > 0) {
            const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as
              | { balance: number }
              | undefined;
            if (!wallet || wallet.balance < cost) {
              throw new Error(
                `تغيير صورة الغلاف يتطلب دفع ${cost} عملة أو شراء باقة التغيير المجاني من المتجر (رصيدك غير كافٍ)`
              );
            }
            const now = Date.now();
            db.prepare(
              `UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`
            ).run(cost, cost, now, uid);
            db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(cost, now);
            db.prepare(
              `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'cover_change', 'رسوم تغيير صورة الغلاف')`
            ).run(uid, -cost);
          }
          return { costPaid: cost, usedFreeCover: false };
        }
      }
      return { costPaid: 0, usedFreeCover: false };
    })();

    db.prepare(`UPDATE Profiles SET ${field} = ? WHERE user_id = ?`).run(url, uid);
    advanceTaskProgress(uid, 'profile_complete', 1);
    res.json({ url, ...chargeResult, user: buildFullUserPayload(uid) });
  } catch (err) {
    try {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    } catch {
      // ignore unlink error
    }
    res.status(400).json({ error: (err as Error).message });
  }
});

// 30 Curated Preset Avatars (girls, boys, animals) + exclusive Sheikh avatar for Site Owner only
router.get('/profile/avatars', optionalAuth, (req: AuthedRequest, res) => {
  const isOwner = req.authUser?.is_site_owner === 1;
  res.json({
    avatars: PRESET_AVATARS,
    ownerExclusive: isOwner ? { id: 'owner-sheikh', label: 'صورة شيخ الخيمه الحصرية', url: OWNER_EXCLUSIVE_AVATAR } : null,
  });
});

router.post('/profile/avatar-preset', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const isOwner = req.authUser!.is_site_owner === 1;
  const { avatarUrl } = req.body as { avatarUrl?: string };
  const cleanUrl = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';

  if (isOwnerExclusiveAvatar(cleanUrl)) {
    if (!isOwner) {
      res.status(403).json({ error: 'صورة الشيخ حصرية لمالك الموقع فقط ولا يمكن اختيارها' });
      return;
    }
    db.prepare(`UPDATE Profiles SET avatar_url = ? WHERE user_id = ?`).run(OWNER_EXCLUSIVE_AVATAR, uid);
    res.json({ ok: true, avatarUrl: OWNER_EXCLUSIVE_AVATAR, user: buildFullUserPayload(uid) });
    return;
  }

  if (!isAllowedPresetAvatar(cleanUrl)) {
    res.status(400).json({ error: 'يرجى اختيار صورة صالحة من قائمة الـ 30 أفتار المتاحة' });
    return;
  }

  db.prepare(`UPDATE Profiles SET avatar_url = ? WHERE user_id = ?`).run(cleanUrl, uid);
  advanceTaskProgress(uid, 'profile_complete', 1);
  res.json({ ok: true, avatarUrl: cleanUrl, user: buildFullUserPayload(uid) });
});

// Equip an owned Profile Avatar Frame (or '' to clear)
router.post('/profile/frame', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { frameKey } = req.body as { frameKey?: string };
  const cleanKey = typeof frameKey === 'string' ? frameKey.trim() : '';
  if (!cleanKey) {
    db.prepare(`UPDATE Profiles SET active_profile_frame = '' WHERE user_id = ?`).run(uid);
    res.json({ ok: true, frameKey: '', user: buildFullUserPayload(uid) });
    return;
  }
  const owned = db
    .prepare(`SELECT frame_key FROM UserProfileFrames WHERE user_id = ? AND frame_key = ?`)
    .get(uid, cleanKey);
  if (!owned) {
    res.status(403).json({ error: 'يجب شراء إطار الملف الشخصي من المتجر أولاً لتفعيله' });
    return;
  }
  db.prepare(`UPDATE Profiles SET active_profile_frame = ? WHERE user_id = ?`).run(cleanKey, uid);
  res.json({ ok: true, frameKey: cleanKey, user: buildFullUserPayload(uid) });
});

// Equip an owned Entry Message Pack (or '' to clear)
router.post('/profile/entry-pack', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { packKey } = req.body as { packKey?: string };
  const cleanKey = typeof packKey === 'string' ? packKey.trim() : '';
  if (!cleanKey) {
    db.prepare(`UPDATE Profiles SET active_entry_pack_key = '' WHERE user_id = ?`).run(uid);
    res.json({ ok: true, packKey: '', user: buildFullUserPayload(uid) });
    return;
  }
  const owned = db
    .prepare(`SELECT pack_key FROM UserEntryMessagePacks WHERE user_id = ? AND pack_key = ?`)
    .get(uid, cleanKey);
  if (!owned) {
    res.status(403).json({ error: 'يجب شراء باقة رسالة الدخول من المتجر أولاً لتفعيلها' });
    return;
  }
  db.prepare(`UPDATE Profiles SET active_entry_pack_key = ? WHERE user_id = ?`).run(cleanKey, uid);
  res.json({ ok: true, packKey: cleanKey, user: buildFullUserPayload(uid) });
});

// Equip an owned Luxury Avatar from the store
router.post('/profile/luxury-avatar', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  if (req.authUser!.is_site_owner === 1) {
    res.status(403).json({ error: 'صورة مالك الموقع مقفلة على صورة شيخ الخيمه الحصرية' });
    return;
  }
  const cleanKey = String((req.body as { avatarKey?: string }).avatarKey || '').trim();
  const item = db
    .prepare(
      `SELECT la.url FROM LuxuryAvatars la
       INNER JOIN UserLuxuryAvatars ula ON ula.avatar_key = la.avatar_key AND ula.user_id = ?
       WHERE la.avatar_key = ? AND la.is_active = 1`
    )
    .get(uid, cleanKey) as { url: string } | undefined;
  if (!item) {
    res.status(403).json({ error: 'يجب شراء هذا الأفتار الفخم من المتجر أولاً لتفعيله' });
    return;
  }
  db.prepare(`UPDATE Profiles SET avatar_url = ? WHERE user_id = ?`).run(item.url, uid);
  res.json({ ok: true, avatarUrl: item.url, user: buildFullUserPayload(uid) });
});

// Equip an owned (or today-free national day) Country Flag beside display name, or '' to clear
router.post('/profile/flag', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const raw = String((req.body as { flagCode?: string }).flagCode || '').trim().toUpperCase();
  if (!raw) {
    db.prepare(`UPDATE Profiles SET active_flag_code = '' WHERE user_id = ?`).run(uid);
    res.json({ ok: true, flagCode: '', user: buildFullUserPayload(uid) });
    return;
  }
  const flag = getFlagByCode(raw);
  if (!flag) {
    res.status(400).json({ error: 'رمز الدولة غير صالح' });
    return;
  }
  const isOwner = req.authUser!.is_site_owner === 1;
  const owned = db.prepare(`SELECT 1 FROM UserCountryFlags WHERE user_id = ? AND flag_code = ?`).get(uid, flag.code);
  if (!isOwner && !owned && !isFlagFreeToday(flag, new Date())) {
    res.status(403).json({ error: 'يجب الحصول على علم الدولة من قسم المواسم والأعلام بالمتجر أولاً' });
    return;
  }
  if (!owned) {
    db.prepare(`INSERT OR IGNORE INTO UserCountryFlags (user_id, flag_code, acquired_at) VALUES (?, ?, ?)`).run(uid, flag.code, Date.now());
  }
  db.prepare(`UPDATE Profiles SET active_flag_code = ? WHERE user_id = ?`).run(flag.code, uid);
  res.json({ ok: true, flagCode: flag.code, user: buildFullUserPayload(uid) });
});

// Friends & Blocks
router.get('/friends', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const friends = db
    .prepare(
      `SELECT f.id as rel_id, f.status, f.user_id as requester_id, f.friend_id as target_id,
              u.id as other_id, u.username, p.display_name, p.avatar_url, p.status_text,
              l.color as level_color, l.name as level_name
       FROM Friends f
       INNER JOIN Users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
       INNER JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN UserExperience ue ON ue.user_id = u.id
       LEFT JOIN Levels l ON l.id = ue.current_level_id
       WHERE f.user_id = ? OR f.friend_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(uid, uid, uid) as Array<Record<string, unknown>>;

  const blocks = db
    .prepare(
      `SELECT b.blocked_id, b.created_at, u.username, p.display_name, p.avatar_url
       FROM Blocks b
       INNER JOIN Users u ON u.id = b.blocked_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE b.blocker_id = ?`
    )
    .all(uid);

  const onlineIds = new Set(getOnlineUserIds());
  res.json({
    friends: friends.map((f) => ({ ...f, is_online: onlineIds.has(Number(f.other_id)) })),
    blocks,
  });
});

router.post('/friends/request', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { targetUserId } = req.body as { targetUserId?: number };
  const tid = Number(targetUserId);
  if (!tid || tid === uid) {
    res.status(400).json({ error: 'مستخدم غير صالح' });
    return;
  }

  const blocked = db
    .prepare(`SELECT 1 FROM Blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`)
    .get(uid, tid, tid, uid);
  if (blocked) {
    res.status(403).json({ error: 'لا يمكن إرسال طلب صداقة بسبب وجود حظر' });
    return;
  }

  const existing = db
    .prepare(`SELECT * FROM Friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`)
    .get(uid, tid, tid, uid);
  if (existing) {
    res.status(409).json({ error: 'يوجد طلب صداقة أو صداقة قائمة بالفعل' });
    return;
  }

  db.prepare(`INSERT INTO Friends (user_id, friend_id, status) VALUES (?, ?, 'pending')`).run(uid, tid);
  const me = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as { display_name: string };
  createNotification(tid, 'friend_request', 'طلب صداقة جديد', `أرسل لك ${me.display_name} طلب صداقة.`, 'friends', uid);
  res.json({ ok: true });
});

router.post('/friends/respond', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { relId, accept } = req.body as { relId?: number; accept?: boolean };
  const rel = db.prepare(`SELECT * FROM Friends WHERE id = ?`).get(Number(relId)) as
    | { id: number; user_id: number; friend_id: number; status: string }
    | undefined;
  if (!rel || (rel.friend_id !== uid && rel.user_id !== uid)) {
    res.status(404).json({ error: 'الطلب غير موجود' });
    return;
  }
  if (accept && rel.friend_id === uid) {
    db.prepare(`UPDATE Friends SET status = 'accepted' WHERE id = ?`).run(rel.id);
    const me = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as { display_name: string };
    createNotification(rel.user_id, 'friend_accept', 'تم قبول الصداقة', `قبل ${me.display_name} طلب صداقتك.`, 'friends', uid);
    advanceTaskProgress(uid, 'friend_add', 1);
    advanceTaskProgress(rel.user_id, 'friend_add', 1);
    evaluateBadges(uid);
    evaluateBadges(rel.user_id);
  } else {
    db.prepare(`DELETE FROM Friends WHERE id = ?`).run(rel.id);
  }
  res.json({ ok: true });
});

router.post('/blocks', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { targetUserId, block } = req.body as { targetUserId?: number; block?: boolean };
  const tid = Number(targetUserId);
  if (!tid || tid === uid) {
    res.status(400).json({ error: 'مستخدم غير صالح' });
    return;
  }
  if (block) {
    db.prepare(`INSERT OR IGNORE INTO Blocks (blocker_id, blocked_id) VALUES (?, ?)`).run(uid, tid);
    db.prepare(`DELETE FROM Friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`).run(
      uid, tid, tid, uid
    );
  } else {
    db.prepare(`DELETE FROM Blocks WHERE blocker_id = ? AND blocked_id = ?`).run(uid, tid);
  }
  res.json({ ok: true });
});

// Private Messages
router.get('/pm/conversations', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const onlineIds = new Set(getOnlineUserIds());
  const partners = db
    .prepare(
      `SELECT u.id, u.username, u.is_site_owner, p.display_name, p.avatar_url, p.has_diamond_frame, p.profile_tier,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color,
              MAX(pm.created_at) as last_at,
              SUM(CASE WHEN pm.receiver_id = ? AND pm.is_read = 0 THEN 1 ELSE 0 END) as unread_count
       FROM PrivateMessages pm
       INNER JOIN Users u ON u.id = CASE WHEN pm.sender_id = ? THEN pm.receiver_id ELSE pm.sender_id END
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE pm.sender_id = ? OR pm.receiver_id = ?
       GROUP BY u.id
       ORDER BY last_at DESC`
    )
    .all(uid, uid, uid, uid) as Array<Record<string, unknown>>;

  const acceptedFriends = db
    .prepare(
      `SELECT u.id, u.username, u.is_site_owner, p.display_name, p.avatar_url, p.has_diamond_frame, p.profile_tier, p.status_text,
              (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
              (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color
       FROM Friends f
       INNER JOIN Users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE f.status = 'accepted' AND (f.user_id = ? OR f.friend_id = ?)`
    )
    .all(uid, uid, uid) as Array<Record<string, unknown>>;

  const onlineFriends = acceptedFriends
    .filter((f) => onlineIds.has(Number(f.id)))
    .map((f) => ({ ...f, is_online: true }));

  res.json({
    conversations: partners.map((c) => ({ ...c, is_online: onlineIds.has(Number(c.id)) })),
    onlineFriends,
  });
});

router.get('/pm/:otherId', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const otherId = Number(req.params.otherId);
  if (!Number.isSafeInteger(otherId) || otherId <= 0 || otherId === uid) {
    res.status(400).json({ error: 'معرّف الطرف الآخر غير صالح' });
    return;
  }
  db.prepare(`UPDATE PrivateMessages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?`).run(otherId, uid);
  const messages = db
    .prepare(
      `SELECT pm.*,
              u.username as sender_username, u.is_site_owner as sender_is_site_owner,
              p.display_name as sender_name, p.avatar_url as sender_avatar, p.has_diamond_frame as sender_has_diamond_frame,
              p.profile_tier as sender_profile_tier,
              COALESCE((SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = pm.sender_id ORDER BY r.sort_order ASC LIMIT 1), 'عضو عادي') as sender_role_name,
              COALESCE((SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = pm.sender_id ORDER BY r.sort_order ASC LIMIT 1), '#D9C3A3') as sender_role_color
       FROM PrivateMessages pm
       INNER JOIN Users u ON u.id = pm.sender_id
       INNER JOIN Profiles p ON p.user_id = pm.sender_id
       WHERE (pm.sender_id = ? AND pm.receiver_id = ?) OR (pm.sender_id = ? AND pm.receiver_id = ?)
       ORDER BY pm.created_at ASC LIMIT 200`
    )
    .all(uid, otherId, otherId, uid) as Array<Record<string, unknown>>;
  const perksMap = getUsersChatPerksMap(messages.map((m) => Number(m.sender_id)));
  const enriched = messages.map((m) => ({
    ...m,
    sender_chat_perks: perksMap.get(Number(m.sender_id)) || [],
  }));
  res.json({ messages: enriched });
});

router.post('/pm/:otherId', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const otherId = Number(req.params.otherId);
  if (!Number.isSafeInteger(otherId) || otherId <= 0 || otherId === uid) {
    res.status(400).json({ error: 'لا يمكنك إرسال رسالة خاصة إلى هذا الحساب' });
    return;
  }
  const { content } = req.body as { content?: string };
  if (!content || !content.trim()) {
    res.status(400).json({ error: 'لا يمكن إرسال رسالة فارغة' });
    return;
  }

  const blocked = db
    .prepare(`SELECT 1 FROM Blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`)
    .get(uid, otherId, otherId, uid);
  if (blocked) {
    res.status(403).json({ error: 'لا يمكن المراسلة بسبب الحظر' });
    return;
  }

  const targetProf = db.prepare(`SELECT allow_pm FROM Profiles WHERE user_id = ?`).get(otherId) as
    | { allow_pm: string }
    | undefined;
  if (!targetProf) {
    res.status(404).json({ error: 'المستلم غير موجود' });
    return;
  }
  if (targetProf.allow_pm === 'none' && req.authUser!.is_site_owner !== 1) {
    res.status(403).json({ error: 'المستخدم أغلق استقبال الرسائل الخاصة' });
    return;
  }
  if (targetProf.allow_pm === 'friends' && req.authUser!.is_site_owner !== 1) {
    const isFriend = db
      .prepare(`SELECT 1 FROM Friends WHERE status = 'accepted' AND ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))`)
      .get(uid, otherId, otherId, uid);
    if (!isFriend) {
      res.status(403).json({ error: 'هذا المستخدم يقبل الرسائل الخاصة من الأصدقاء فقط' });
      return;
    }
  }

  const now = Date.now();
  const info = db
    .prepare(`INSERT INTO PrivateMessages (sender_id, receiver_id, content, created_at) VALUES (?, ?, ?, ?)`)
    .run(uid, otherId, content.trim().slice(0, 1500), now);
  const me = db
    .prepare(
      `SELECT p.display_name, p.avatar_url, p.has_diamond_frame, p.profile_tier, u.username, u.is_site_owner,
              COALESCE((SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1), 'عضو عادي') as role_name,
              COALESCE((SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1), '#D9C3A3') as role_color
       FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`
    )
    .get(uid) as {
    display_name: string;
    avatar_url: string;
    has_diamond_frame: number;
    profile_tier: string | null;
    username: string;
    is_site_owner: number;
    role_name: string;
    role_color: string;
  };

  const pmObj = {
    id: Number(info.lastInsertRowid),
    sender_id: uid,
    receiver_id: otherId,
    content: content.trim().slice(0, 1500),
    is_read: 0,
    created_at: now,
    sender_username: me.username,
    sender_is_site_owner: me.is_site_owner,
    sender_name: me.display_name,
    sender_avatar: me.avatar_url,
    sender_has_diamond_frame: me.has_diamond_frame || 0,
    sender_profile_tier: me.profile_tier || 'none',
    sender_role_name: me.role_name,
    sender_role_color: me.role_color,
    sender_chat_perks: getUserChatPerks(uid),
  };
  sendToUser(otherId, 'pm:new', pmObj);
  sendToUser(uid, 'pm:new', pmObj);
  res.status(201).json({ message: pmObj });
});

// Notifications
router.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM Notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 80`)
    .all(req.authUser!.id);
  res.json({ notifications: rows });
});

router.post('/notifications/read', requireAuth, (req: AuthedRequest, res) => {
  const { id, isRead } = req.body as { id?: number; isRead?: boolean };
  const val = isRead === false ? 0 : 1;
  if (id) {
    db.prepare(`UPDATE Notifications SET is_read = ? WHERE id = ? AND user_id = ?`).run(val, id, req.authUser!.id);
  } else {
    db.prepare(`UPDATE Notifications SET is_read = ? WHERE user_id = ?`).run(val, req.authUser!.id);
  }
  res.json({ ok: true });
});

// Role Presets for Room Moderator Assignment (excludes Site Owner role for non-owners)
router.get('/roles/presets', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const isRoomOwner = Boolean(db.prepare(`SELECT 1 FROM Rooms WHERE owner_id = ? LIMIT 1`).get(uid));
  const allowed =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'admin.panel') ||
    hasPermission(req.authUser!, 'rooms.manage_all') ||
    isRoomOwner;
  if (!allowed) {
    res.status(403).json({ error: 'ليست لديك صلاحية عرض قائمة الرتب' });
    return;
  }

  const ALL_ROOM_PERMS = [
    'room.delete_messages',
    'room.mute_members',
    'room.kick_members',
    'room.ban_members',
    'room.pin_messages',
    'room.post_announcements',
    'room.manage_members',
    'room.view_reports',
  ];

  const roles = db.prepare(`SELECT * FROM Roles ORDER BY sort_order ASC`).all() as Array<{
    id: number;
    name: string;
    color: string;
    icon: string;
    sort_order: number;
    is_system: number;
  }>;
  const rp = db.prepare(`SELECT role_id, permission_key FROM RolePermissions`).all() as Array<{
    role_id: number;
    permission_key: string;
  }>;
  const filtered = roles
    .filter((r) => (req.authUser!.is_site_owner === 1 ? true : r.name !== 'مالك الموقع'))
    .map((r) => {
      const sysPerms = rp.filter((x) => x.role_id === r.id).map((x) => x.permission_key);
      const mapped = new Set<string>();
      for (const pk of sysPerms) {
        if (pk === 'admin.panel' || pk === 'rooms.manage_all') {
          for (const rpKey of ALL_ROOM_PERMS) mapped.add(rpKey);
        }
        if (pk === 'messages.delete') mapped.add('room.delete_messages');
        if (pk === 'messages.pin') mapped.add('room.pin_messages');
        if (pk === 'users.mute') mapped.add('room.mute_members');
        if (pk === 'users.kick') mapped.add('room.kick_members');
        if (pk === 'users.ban') mapped.add('room.ban_members');
        if (pk === 'users.manage') mapped.add('room.manage_members');
        if (pk === 'reports.view') mapped.add('room.view_reports');
        if (pk === 'rooms.manage') {
          mapped.add('room.post_announcements');
          mapped.add('room.manage_members');
        }
        if (pk.startsWith('room.')) mapped.add(pk);
      }
      return {
        ...r,
        system_permissions: sysPerms,
        room_permissions: Array.from(mapped),
      };
    });
  res.json({ roles: filtered });
});

// Contact Administration (User -> Site Owner Support Inbox)
router.get('/support/my', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const thread = db.prepare(`SELECT * FROM SupportThreads WHERE user_id = ?`).get(uid) as
    | { id: number; status: string; is_ignored: number; unread_user: number }
    | undefined;
  if (!thread) {
    res.json({ thread: null, messages: [] });
    return;
  }
  db.prepare(`UPDATE SupportThreads SET unread_user = 0 WHERE id = ?`).run(thread.id);
  const messages = db
    .prepare(
      `SELECT sm.*, sm.sender_id as sender_user_id,
              p.display_name as sender_name, p.avatar_url as sender_avatar, u.username as sender_username
       FROM SupportMessages sm
       INNER JOIN Users u ON u.id = sm.sender_id
       INNER JOIN Profiles p ON p.user_id = sm.sender_id
       WHERE sm.thread_id = ?
       ORDER BY sm.created_at ASC LIMIT 200`
    )
    .all(thread.id);
  res.json({ thread: { ...thread, unread_user: 0 }, messages });
});

router.post('/support/message', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { content } = req.body as { content?: string };
  const cleanContent = (content || '').trim().slice(0, 2000);
  if (!cleanContent) {
    res.status(400).json({ error: 'يرجى كتابة نص الرسالة قبل الإرسال' });
    return;
  }

  const existingThread = db.prepare(`SELECT id, is_ignored FROM SupportThreads WHERE user_id = ?`).get(uid) as
    | { id: number; is_ignored: number }
    | undefined;
  if (existingThread?.is_ignored === 1) {
    res.status(403).json({ error: 'تم تجاهل هذه المحادثة من قبل إدارة الموقع حالياً' });
    return;
  }

  const now = Date.now();
  const { threadId, msgId } = db.transaction(() => {
    let tid = existingThread?.id;
    if (!tid) {
      const tInfo = db
        .prepare(
          `INSERT INTO SupportThreads (user_id, status, is_ignored, unread_owner, unread_user, last_message_at, created_at)
           VALUES (?, 'open', 0, 1, 0, ?, ?)`
        )
        .run(uid, now, now);
      tid = Number(tInfo.lastInsertRowid);
    } else {
      db.prepare(
        `UPDATE SupportThreads SET status = 'open', unread_owner = unread_owner + 1, last_message_at = ? WHERE id = ?`
      ).run(now, tid);
    }
    const mInfo = db
      .prepare(`INSERT INTO SupportMessages (thread_id, sender_id, is_from_owner, content, created_at) VALUES (?, ?, 0, ?, ?)`)
      .run(tid, uid, cleanContent, now);
    return { threadId: tid, msgId: Number(mInfo.lastInsertRowid) };
  })();

  const updatedThread = db.prepare(`SELECT * FROM SupportThreads WHERE id = ?`).get(threadId);
  const createdMsg = db
    .prepare(
      `SELECT sm.*, sm.sender_id as sender_user_id,
              p.display_name as sender_name, p.avatar_url as sender_avatar, u.username as sender_username
       FROM SupportMessages sm
       INNER JOIN Users u ON u.id = sm.sender_id
       INNER JOIN Profiles p ON p.user_id = sm.sender_id
       WHERE sm.id = ?`
    )
    .get(msgId) as Record<string, unknown>;

  const ownerRow = db.prepare(`SELECT id FROM Users WHERE is_site_owner = 1 LIMIT 1`).get() as { id: number } | undefined;
  if (ownerRow && ownerRow.id !== uid) {
    const senderName = String(createdMsg?.sender_name || req.authUser!.username);
    createNotification(
      ownerRow.id,
      'system',
      'رسالة تواصل مع الإدارة',
      `أرسل ${senderName} رسالة جديدة في تبويب رسائل الإدارة.`,
      'admin-support',
      threadId
    );
    sendToUser(ownerRow.id, 'support:new_message', {
      threadId,
      userId: uid,
      message: createdMsg,
    });
  }

  res.status(201).json({ threadId, thread: updatedThread, message: createdMsg });
});

export default router;
