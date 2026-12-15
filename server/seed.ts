import fs from 'node:fs';
import path from 'node:path';
import { db, audioUploadsDir } from './db.ts';
import { hashPassword, verifyPassword } from './auth.ts';
import { seedExpansionData } from './seedExpansions.ts';
import { DEFAULT_SITE_COLOR_KEY, DEFAULT_SITE_TEMPLATE_KEY, isValidSiteThemePair } from '../src/constants/siteThemes.ts';

function generateAmbientWavFile(targetPath: string, durationSeconds = 12): number {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSeconds;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = numSamples * blockAlign;

  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Warm Hijaz Maqam oud-like harmonic drone + soft desert breeze
  const freqs = [146.83, 220.0, 293.66, 311.13, 392.0];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t * 1.5) * Math.min(1, (durationSeconds - t) * 1.5);
    const noteIdx = Math.floor(t / 2.4) % freqs.length;
    const baseFreq = freqs[noteIdx];
    const pluckEnv = Math.exp(-((t % 2.4) * 1.6));
    const tone =
      (Math.sin(2 * Math.PI * baseFreq * t) * 0.45 +
        Math.sin(2 * Math.PI * baseFreq * 2 * t) * 0.18 +
        Math.sin(2 * Math.PI * 146.83 * t) * 0.25) *
      pluckEnv;
    const sample = Math.max(-1, Math.min(1, tone * envelope * 0.35));
    buffer.writeInt16LE(Math.floor(sample * 32767), 44 + i * 2);
  }

  fs.writeFileSync(targetPath, buffer);
  return buffer.length;
}

export function seedCatalogData(): void {
  const existingPerms = (db.prepare(`SELECT COUNT(*) as c FROM Permissions`).get() as { c: number }).c;
  if (existingPerms === 0) {
    const permissions = [
      ['admin.panel', 'دخول لوحة الإدارة', 'الإدارة'],
      ['users.view', 'عرض قائمة الأعضاء', 'المستخدمون'],
      ['users.manage', 'إدارة المستخدمين وتعديلهم', 'المستخدمون'],
      ['users.mute', 'كتم الأعضاء', 'الرقابة'],
      ['users.kick', 'طرد الأعضاء', 'الرقابة'],
      ['users.ban', 'حظر الأعضاء', 'الرقابة'],
      ['roles.manage', 'إدارة الرتب والصلاحيات', 'الإدارة'],
      ['rooms.create_public', 'إنشاء غرف عامة', 'الغرف'],
      ['rooms.create_private', 'إنشاء غرف خاصة', 'الغرف'],
      ['rooms.manage_all', 'إدارة جميع الغرف', 'الغرف'],
      ['messages.pin', 'تثبيت الرسائل', 'الدردشة'],
      ['messages.delete', 'حذف الرسائل', 'الدردشة'],
      ['radio.manage', 'إدارة الراديو والملفات الصوتية', 'الراديو'],
      ['gifts.manage', 'إدارة الهدايا والمتجر', 'المتجر'],
      ['badges.manage', 'إدارة ومنح الأوسمة', 'التفاعل'],
      ['levels.manage', 'إدارة المستويات', 'التفاعل'],
      ['effects.grant', 'منح مؤثرات الرسائل الحصرية', 'المتجر'],
      ['tasks.manage', 'إدارة المهام اليومية', 'التفاعل'],
      ['competitions.manage', 'إدارة المسابقات', 'المسابقات'],
      ['ads.manage', 'إدارة الإعلانات', 'الإدارة'],
      ['subscriptions.manage', 'إدارة الاشتراكات', 'الإدارة'],
      ['reports.view', 'عرض البلاغات ومعالجتها', 'الرقابة'],
      ['logs.view', 'عرض سجلات النظام والعقوبات', 'الإدارة'],
      ['settings.manage', 'تعديل إعدادات المنصة', 'الإدارة'],
    ];
    const stmt = db.prepare(`INSERT OR IGNORE INTO Permissions (key, label_ar, category) VALUES (?, ?, ?)`);
    for (const p of permissions) stmt.run(p[0], p[1], p[2]);
  }

  // Always ensure granular radio moderator permissions exist even on upgraded DBs
  const radioPerms = [
    ['radio.control', 'التحكم بتشغيل وإيقاف وتقديم الراديو', 'الراديو'],
    ['radio.upload', 'رفع مقاطع صوتية للراديو', 'الراديو'],
    ['radio.edit', 'تعديل مقاطع وقوائم تشغيل الراديو', 'الراديو'],
    ['radio.delete', 'حذف مقاطع الراديو', 'الراديو'],
    ['radio.schedule', 'جدولة بث الراديو', 'الراديو'],
  ];
  const insertRadioPerm = db.prepare(`INSERT OR IGNORE INTO Permissions (key, label_ar, category) VALUES (?, ?, ?)`);
  for (const rp of radioPerms) insertRadioPerm.run(rp[0], rp[1], rp[2]);

  const existingRoles = (db.prepare(`SELECT COUNT(*) as c FROM Roles`).get() as { c: number }).c;
  if (existingRoles === 0) {
    const roles: Array<{ name: string; color: string; icon: string; sort: number; system: number; perms: string[] }> = [
      {
        name: 'مالك الموقع',
        color: '#F59E0B',
        icon: 'crown',
        sort: 1,
        system: 1,
        perms: [
          'admin.panel','users.view','users.manage','users.mute','users.kick','users.ban','roles.manage',
          'rooms.create_public','rooms.create_private','rooms.manage_all','messages.pin','messages.delete',
          'radio.manage','gifts.manage','badges.manage','levels.manage','effects.grant','tasks.manage',
          'competitions.manage','ads.manage','subscriptions.manage','reports.view','logs.view','settings.manage',
        ],
      },
      {
        name: 'مدير عام',
        color: '#EC4899',
        icon: 'shield-check',
        sort: 2,
        system: 1,
        perms: [
          'admin.panel','users.view','users.manage','users.mute','users.kick','users.ban',
          'rooms.create_public','rooms.manage_all','messages.pin','messages.delete',
          'radio.manage','badges.manage','tasks.manage','competitions.manage','ads.manage','reports.view','logs.view',
        ],
      },
      {
        name: 'سوبر أدمن',
        color: '#A855F7',
        icon: 'sparkles',
        sort: 3,
        system: 1,
        perms: [
          'admin.panel','users.view','users.mute','users.kick','users.ban',
          'rooms.create_public','rooms.manage_all','messages.pin','messages.delete',
          'competitions.manage','reports.view','logs.view',
        ],
      },
      {
        name: 'أدمن',
        color: '#3B82F6',
        icon: 'shield',
        sort: 4,
        system: 1,
        perms: ['admin.panel','users.view','users.mute','users.kick','messages.pin','messages.delete','reports.view'],
      },
      {
        name: 'مشرف عام',
        color: '#10B981',
        icon: 'star',
        sort: 5,
        system: 0,
        perms: ['admin.panel','users.view','users.mute','users.kick','messages.pin','messages.delete','reports.view'],
      },
      {
        name: 'مشرف مميز',
        color: '#14B8A6',
        icon: 'award',
        sort: 6,
        system: 0,
        perms: ['users.mute','messages.pin','messages.delete','reports.view'],
      },
      {
        name: 'مشرف غرفة',
        color: '#06B6D4',
        icon: 'message-square',
        sort: 7,
        system: 0,
        perms: ['messages.delete','messages.pin','users.mute'],
      },
      {
        name: 'مضيف',
        color: '#D97706',
        icon: 'coffee',
        sort: 8,
        system: 0,
        perms: ['messages.pin'],
      },
      {
        name: 'عضو مميز',
        color: '#D4AF37',
        icon: 'gem',
        sort: 9,
        system: 0,
        perms: [],
      },
      {
        name: 'عضو عادي',
        color: '#D9C3A3',
        icon: 'user',
        sort: 10,
        system: 1,
        perms: [],
      },
    ];

    const insertRole = db.prepare(
      `INSERT INTO Roles (name, color, icon, sort_order, is_system) VALUES (?, ?, ?, ?, ?)`
    );
    const insertRP = db.prepare(`INSERT OR IGNORE INTO RolePermissions (role_id, permission_key) VALUES (?, ?)`);
    for (const r of roles) {
      const info = insertRole.run(r.name, r.color, r.icon, r.sort, r.system);
      const roleId = Number(info.lastInsertRowid);
      for (const perm of r.perms) {
        insertRP.run(roleId, perm);
      }
    }
  }

  // 7 Star Stages x 3 Sub-levels = 21 levels
  const existingLevels = (db.prepare(`SELECT COUNT(*) as c FROM Levels`).get() as { c: number }).c;
  if (existingLevels === 0) {
    const stages = [
      { idx: 1, name: 'النجمة البرونزية', color: '#CD7F32', glow: 'rgba(205,127,50,0.4)', frame: 'ring-2 ring-[#CD7F32]/70', xpBase: 0 },
      { idx: 2, name: 'النجمة الفضية', color: '#CBD5E1', glow: 'rgba(203,213,225,0.45)', frame: 'ring-2 ring-slate-300/80', xpBase: 300 },
      { idx: 3, name: 'النجمة الذهبية', color: '#FACC15', glow: 'rgba(250,204,21,0.5)', frame: 'ring-2 ring-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.4)]', xpBase: 900 },
      { idx: 4, name: 'النجمة البلاتينية', color: '#38BDF8', glow: 'rgba(56,189,248,0.5)', frame: 'ring-2 ring-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.45)]', xpBase: 2000 },
      { idx: 5, name: 'النجمة الياقوتية', color: '#F43F5E', glow: 'rgba(244,63,94,0.55)', frame: 'ring-2 ring-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.5)]', xpBase: 4000 },
      { idx: 6, name: 'النجمة الزمردية', color: '#10B981', glow: 'rgba(16,185,129,0.55)', frame: 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.5)]', xpBase: 7500 },
      { idx: 7, name: 'النجمة الألماسية', color: '#A5F3FC', glow: 'rgba(165,243,252,0.7)', frame: 'ring-2 ring-cyan-200 shadow-[0_0_20px_rgba(165,243,252,0.65)]', xpBase: 13000 },
    ];
    const subLabels = ['المستوى الأول', 'المستوى الثاني', 'المستوى الثالث'];
    const insertLevel = db.prepare(
      `INSERT INTO Levels (stage_index, sub_level, stage_name, name, min_xp, min_stay_minutes, min_messages, color, glow_color, frame_style, icon)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of stages) {
      for (let sub = 1; sub <= 3; sub++) {
        const minXp = s.xpBase + (sub - 1) * Math.max(100, Math.round(s.xpBase * 0.35 + 100));
        const minStay = Math.floor(minXp / 15);
        const minMsg = Math.floor(minXp / 25);
        insertLevel.run(
          s.idx,
          sub,
          s.name,
          `${s.name} - ${subLabels[sub - 1]}`,
          s.idx === 1 && sub === 1 ? 0 : minXp,
          s.idx === 1 && sub === 1 ? 0 : minStay,
          s.idx === 1 && sub === 1 ? 0 : minMsg,
          s.color,
          s.glow,
          s.frame,
          'star'
        );
      }
    }
  }

  // 60+ Badges across 6 categories
  const existingBadges = (db.prepare(`SELECT COUNT(*) as c FROM Badges`).get() as { c: number }).c;
  if (existingBadges === 0) {
    const badges: Array<[string, string, string, string, number, string, number, string, number]> = [
      // 1-10 الحضور والوقت
      ['الزائر الجديد', 'انضممت إلى مجالس خيمتنا', 'أوسمة الحضور والوقت', 'common', 10, 'sparkles', 0, 'login', 1],
      ['أول ساعة', 'أتممت ساعة من التواجد داخل الخيمة', 'أوسمة الحضور والوقت', 'common', 20, 'clock', 0, 'stay_minutes', 60],
      ['رفيق السهرة', 'قضيت 3 ساعات في السمر والحديث', 'أوسمة الحضور والوقت', 'rare', 35, 'moon', 0, 'stay_minutes', 180],
      ['عاشق الخيمة', 'تواجد مستمر لمدة 6 ساعات', 'أوسمة الحضور والوقت', 'rare', 50, 'flame', 0, 'stay_minutes', 360],
      ['ابن المجالس', 'تواجد لمدة 12 ساعة في مجالسنا', 'أوسمة الحضور والوقت', 'epic', 75, 'tent', 0, 'stay_minutes', 720],
      ['رفيق الليل', 'تواجد لمدة 24 ساعة متراكمة', 'أوسمة الحضور والوقت', 'epic', 100, 'stars', 0, 'stay_minutes', 1440],
      ['نجم السمر', 'تواجد 40 ساعة في أجواء البر', 'أوسمة الحضور والوقت', 'epic', 140, 'star', 0, 'stay_minutes', 2400],
      ['عاشق السهر', 'تواجد 60 ساعة في الخيمة', 'أوسمة الحضور والوقت', 'legendary', 180, 'coffee', 0, 'stay_minutes', 3600],
      ['صاحب الحضور', 'تواجد 100 ساعة بين الأهل والأصحاب', 'أوسمة الحضور والوقت', 'legendary', 250, 'crown', 0, 'stay_minutes', 6000],
      ['أسطورة الخيمة', 'سجل حضور استثنائي يتجاوز 200 ساعة', 'أوسمة الحضور والوقت', 'mythic', 500, 'gem', 1, 'stay_minutes', 12000],

      // 11-20 النشاط والتفاعل
      ['أول رسالة', 'أرسلت رسالتك الأولى في الدردشة', 'أوسمة النشاط والتفاعل', 'common', 10, 'message-circle', 0, 'messages', 1],
      ['كثير السوالف', 'شاركت بأكثر من 25 رسالة', 'أوسمة النشاط والتفاعل', 'common', 25, 'messages-square', 0, 'messages', 25],
      ['نجم الدردشة', 'شاركت بأكثر من 100 رسالة', 'أوسمة النشاط والتفاعل', 'rare', 50, 'zap', 0, 'messages', 100],
      ['صاحب التفاعل', 'شاركت بأكثر من 250 رسالة', 'أوسمة النشاط والتفاعل', 'rare', 80, 'heart', 0, 'messages', 250],
      ['صديق الجميع', 'كونت 5 صداقات داخل خيمتنا', 'أوسمة النشاط والتفاعل', 'rare', 60, 'users', 0, 'friends', 5],
      ['صاحب المبادرة', 'انضممت إلى 3 غرف مختلفة', 'أوسمة النشاط والتفاعل', 'common', 30, 'compass', 0, 'rooms_joined', 3],
      ['محب المساعدة', 'أرسلت 500 رسالة في المجالس', 'أوسمة النشاط والتفاعل', 'epic', 120, 'hand-helping', 0, 'messages', 500],
      ['صاحب الابتسامة', 'شاركت بالملصقات والإيموجي بتفاعل', 'أوسمة النشاط والتفاعل', 'common', 25, 'smile', 0, 'messages', 15],
      ['نجم التعليقات', 'أكثر من 1000 رسالة في الخيمة', 'أوسمة النشاط والتفاعل', 'legendary', 220, 'award', 0, 'messages', 1000],
      ['أسطورة التواصل', 'أكثر من 2500 رسالة حية', 'أوسمة النشاط والتفاعل', 'mythic', 450, 'crown', 1, 'messages', 2500],

      // 21-30 المهام والإنجازات
      ['أول مهمة', 'أنجزت مهمتك الأولى بنجاح', 'أوسمة المهام والإنجازات', 'common', 15, 'check-circle', 0, 'tasks_completed', 1],
      ['منجز المهام', 'أتممت 5 مهام مختلفة', 'أوسمة المهام والإنجازات', 'common', 30, 'list-checks', 0, 'tasks_completed', 5],
      ['بطل التحديات', 'أتممت 15 مهمة متنوعة', 'أوسمة المهام والإنجازات', 'rare', 60, 'target', 0, 'tasks_completed', 15],
      ['صاحب الإنجازات', 'أتممت 30 مهمة بنجاح', 'أوسمة المهام والإنجازات', 'rare', 90, 'trophy', 0, 'tasks_completed', 30],
      ['المتفوق', 'وصلت إلى النجمة الفضية', 'أوسمة المهام والإنجازات', 'rare', 80, 'trending-up', 0, 'level_stage', 2],
      ['المثابر', 'وصلت إلى النجمة الذهبية', 'أوسمة المهام والإنجازات', 'epic', 150, 'flame', 0, 'level_stage', 3],
      ['صاحب العزيمة', 'أتممت 50 مهمة في المنصة', 'أوسمة المهام والإنجازات', 'epic', 180, 'shield', 0, 'tasks_completed', 50],
      ['ملك التحديات', 'وصلت إلى النجمة البلاتينية', 'أوسمة المهام والإنجازات', 'legendary', 260, 'crown', 0, 'level_stage', 4],
      ['صياد الإنجازات', 'أتممت 100 مهمة', 'أوسمة المهام والإنجازات', 'legendary', 350, 'crosshair', 0, 'tasks_completed', 100],
      ['أسطورة المهام', 'وصلت إلى النجمة الألماسية', 'أوسمة المهام والإنجازات', 'mythic', 600, 'gem', 1, 'level_stage', 7],

      // 31-40 الهدايا والمتجر
      ['أول هدية', 'أرسلت أول هدية لصديق', 'أوسمة الهدايا والمتجر', 'common', 15, 'gift', 0, 'gifts_sent', 1],
      ['كريم الخيمة', 'أرسلت 5 هدايا في المجالس', 'أوسمة الهدايا والمتجر', 'common', 40, 'package', 0, 'gifts_sent', 5],
      ['عاشق الهدايا', 'استقبلت 5 هدايا من الأصدقاء', 'أوسمة الهدايا والمتجر', 'rare', 45, 'heart-handshake', 0, 'gifts_received', 5],
      ['صاحب العطاء', 'أرسلت 15 هدية فاخرة', 'أوسمة الهدايا والمتجر', 'rare', 85, 'coins', 0, 'gifts_sent', 15],
      ['ملك الهدايا', 'أرسلت 30 هدية للأعضاء', 'أوسمة الهدايا والمتجر', 'epic', 160, 'crown', 0, 'gifts_sent', 30],
      ['مرسل السعادة', 'أنفقت 1000 عملة في إهداء الأصدقاء', 'أوسمة الهدايا والمتجر', 'epic', 180, 'sparkles', 0, 'coins_spent', 1000],
      ['نجم الكرم', 'أنفقت 5000 عملة في الهدايا', 'أوسمة الهدايا والمتجر', 'legendary', 300, 'sun', 0, 'coins_spent', 5000],
      ['جامع الهدايا', 'استقبلت 25 هدية في ملفك', 'أوسمة الهدايا والمتجر', 'epic', 150, 'box', 0, 'gifts_received', 25],
      ['صاحب الذوق', 'اقتنيت عضوية أو هدية ملكية', 'أوسمة الهدايا والمتجر', 'legendary', 250, 'diamond', 0, 'gifts_sent', 50],
      ['أسطورة الكرم', 'كرم يتجاوز 15000 عملة في خيمتنا', 'أوسمة الهدايا والمتجر', 'mythic', 550, 'gem', 1, 'coins_spent', 15000],

      // 41-50 المسابقات والمجتمع
      ['أول فوز', 'فزت بأول مسابقة لك في خيمتنا', 'أوسمة المسابقات والمجتمع', 'rare', 50, 'trophy', 0, 'comp_wins', 1],
      ['بطل المسابقة', 'شاركت في 3 مسابقات على الأقل', 'أوسمة المسابقات والمجتمع', 'common', 35, 'medal', 0, 'comp_joins', 3],
      ['المتسابق المحترف', 'شاركت في 10 مسابقات', 'أوسمة المسابقات والمجتمع', 'epic', 110, 'award', 0, 'comp_joins', 10],
      ['صاحب المركز الأول', 'تصدّرت المركز الأول في مسابقة رسمية', 'أوسمة المسابقات والمجتمع', 'legendary', 220, 'crown', 0, 'comp_wins', 3],
      ['صاحب المركز الثاني', 'حققت وصافة مسابقة تنافسية', 'أوسمة المسابقات والمجتمع', 'rare', 90, 'medal', 0, 'comp_joins', 2],
      ['صاحب المركز الثالث', 'وقفت على منصة التتويج', 'أوسمة المسابقات والمجتمع', 'common', 60, 'award', 0, 'comp_joins', 1],
      ['روح الفريق', 'تفاعلت مع المجتمع والراديو والمسابقات', 'أوسمة المسابقات والمجتمع', 'rare', 70, 'users', 0, 'radio_visits', 3],
      ['نجم المجتمع', 'جمعت 10 أوسمة متنوعة', 'أوسمة المسابقات والمجتمع', 'epic', 160, 'star', 0, 'badges_count', 10],
      ['فارس الخيمة', 'حققت 5 انتصارات في المسابقات', 'أوسمة المسابقات والمجتمع', 'legendary', 280, 'sword', 0, 'comp_wins', 5],
      ['أسطورة المجتمع', 'جمعت 25 وساماً في سجلك', 'أوسمة المسابقات والمجتمع', 'mythic', 500, 'crown', 0, 'badges_count', 25],

      // 51-60 الأوسمة النادرة والخاصة
      ['العضو المميز', 'منح تقديراً خاصاً من إدارة خيمتنا', 'الأوسمة النادرة والخاصة', 'rare', 100, 'badge-check', 0, 'manual', 0],
      ['العضو المخضرم', 'من أوائل رواد خيمتنا الأوفياء', 'الأوسمة النادرة والخاصة', 'epic', 200, 'shield-check', 0, 'manual', 0],
      ['سفير خيمتنا', 'يمثل روح الضيافة العربية الأصيلة', 'الأوسمة النادرة والخاصة', 'legendary', 300, 'flag', 0, 'manual', 0],
      ['شخصية الأسبوع', 'اختيرت شخصية الأسبوع المتميزة', 'الأوسمة النادرة والخاصة', 'epic', 220, 'sparkles', 0, 'manual', 0],
      ['نجم الشهر', 'تكريم شهري لأكثر الأعضاء عطاءً', 'الأوسمة النادرة والخاصة', 'legendary', 350, 'star', 0, 'manual', 0],
      ['أسطورة السنة', 'وسام سنوي رفيع المستوى', 'الأوسمة النادرة والخاصة', 'mythic', 700, 'crown', 0, 'manual', 0],
      ['صاحب الولاء', 'إخلاص مستمر في دعم مجالسنا', 'الأوسمة النادرة والخاصة', 'epic', 180, 'heart', 0, 'manual', 0],
      ['المساهم المميز', 'مساهمة فاعلة في إثراء الغرف والراديو', 'الأوسمة النادرة والخاصة', 'rare', 130, 'radio', 0, 'manual', 0],
      ['الوسام الذهبي', 'الوسام الذهبي الرفيع من مالك الموقع', 'الأوسمة النادرة والخاصة', 'legendary', 400, 'award', 0, 'manual', 0],
      ['وسام الأسطورة', 'أعلى وسام سري شرفي في خيمتنا', 'الأوسمة النادرة والخاصة', 'mythic', 1000, 'gem', 1, 'manual', 0],
    ];
    const insertBadge = db.prepare(
      `INSERT INTO Badges (name, description, category, rarity, points, icon, is_secret, condition_type, condition_value)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of badges) insertBadge.run(...b);
  }

  // 50 Virtual Gifts across 7 categories
  const existingGifts = (db.prepare(`SELECT COUNT(*) as c FROM Gifts`).get() as { c: number }).c;
  if (existingGifts === 0) {
    const gifts: Array<[string, string, string, number, string, string, string]> = [
      ['وردة', 'وردة برية تفوح بعبق الصحراء', 'بسيطة', 10, 'common', '🌹', 'petal'],
      ['قلب', 'تحية صادقة من القلب', 'رومانسية', 15, 'common', '❤️', 'pulse'],
      ['باقة ورد', 'باقة فاخرة تنشر البهجة في المجلس', 'رومانسية', 40, 'common', '💐', 'petal'],
      ['قهوة عربية', 'فنجان قهوة بالهيل والزعفران على الجمر', 'بدوية', 20, 'common', '☕', 'steam'],
      ['دلة ذهبية', 'دلة رسلان ذهبية رمز الكرم العربي', 'بدوية', 80, 'rare', '🫖', 'gold'],
      ['فنجان', 'فنجان ضيافة أصيل', 'بدوية', 12, 'common', '🍵', 'spark'],
      ['خيمة', 'خيمة شعر عربية دافئة', 'بدوية', 100, 'rare', '⛺', 'glow'],
      ['نار المخيم', 'جمر متقد يدفئ ليالي السمر', 'بدوية', 60, 'rare', '🔥', 'fire'],
      ['حصان عربي', 'أصالة الخيل العربية في البادية', 'بدوية', 250, 'epic', '🐎', 'gold'],
      ['صقر', 'صقر حر شامخ في سماء الصحراء', 'بدوية', 300, 'epic', '🦅', 'wind'],
      ['ناقة', 'سفينة الصحراء الأصيلة', 'بدوية', 180, 'rare', '🐪', 'sand'],
      ['سيف ذهبي', 'سيف مذهب مرصع للفرسان', 'ملكية', 400, 'epic', '⚔️', 'gold'],
      ['تاج', 'تاج الفخامة والسيادة', 'ملكية', 500, 'epic', '👑', 'royal'],
      ['جوهرة', 'جوهرة نادرة براقة', 'فاخرة', 220, 'rare', '💎', 'spark'],
      ['ألماسة', 'ألماسة صافية تخطف الأنظار', 'فاخرة', 350, 'epic', '💠', 'diamond'],
      ['صندوق مفاجآت', 'هدية غامضة مليئة بالسرور', 'بسيطة', 90, 'rare', '🎁', 'burst'],
      ['سيارة فاخرة', 'سيارة دفع رباعي فاخرة للكشتات', 'فاخرة', 650, 'epic', '🚙', 'gold'],
      ['طائرة خاصة', 'رحلة ملكية فوق الرمال الذهبية', 'فاخرة', 1200, 'legendary', '✈️', 'royal'],
      ['يخت', 'يخت فاخر لإهداء المتميزين', 'فاخرة', 1500, 'legendary', '🛥️', 'diamond'],
      ['قصر', 'قصر شرقي مهيب في قلب الواحة', 'ملكية', 2000, 'legendary', '🏰', 'royal'],
      ['نجمة ذهبية', 'نجمة مضيئة في سماء خيمتنا', 'بسيطة', 50, 'common', '⭐', 'gold'],
      ['هلال مضيء', 'هلال ليالي السمر الهادئة', 'رومانسية', 70, 'rare', '🌙', 'glow'],
      ['شمس', 'شمس الصباح المشرقة', 'بسيطة', 45, 'common', '☀️', 'gold'],
      ['قمر', 'بدر الليالي الصحراوية', 'رومانسية', 85, 'rare', '🌕', 'glow'],
      ['فراشة', 'فراشة ربيعية ناعمة', 'رومانسية', 25, 'common', '🦋', 'petal'],
      ['حمامة', 'رمز السلام والمحبة', 'بسيطة', 30, 'common', '🕊️', 'wind'],
      ['دب', 'هدية لطيفة دافئة', 'رومانسية', 55, 'common', '🧸', 'pulse'],
      ['أسد', 'هيبة الأسد وشجاعته', 'ملكية', 450, 'epic', '🦁', 'fire'],
      ['نمر', 'قوة النمر العربي النادر', 'نادرة', 480, 'epic', '🐅', 'fire'],
      ['نسر', 'تحليق في القمم العالية', 'نادرة', 260, 'rare', '🦅', 'wind'],
      ['درع ملكي', 'درع الشرف والحماية', 'ملكية', 550, 'epic', '🛡️', 'royal'],
      ['قلادة', 'قلادة لؤلؤ وذهب خالص', 'رومانسية', 320, 'epic', '📿', 'gold'],
      ['خاتم ألماسي', 'خاتم مرصع بالألماس الفاخر', 'رومانسية', 600, 'epic', '💍', 'diamond'],
      ['ساعة فاخرة', 'ساعة سويسرية ذهبية', 'فاخرة', 700, 'epic', '⌚', 'gold'],
      ['عرش ذهبي', 'عرش الضيافة الملكية', 'ملكية', 1800, 'legendary', '🪑', 'royal'],
      ['صندوق كنز', 'كنوز القوافل الذهبية', 'نادرة', 950, 'legendary', '🪙', 'goldrain'],
      ['مطر الذهب', 'زخات ذهبية تغمر الدردشة', 'نادرة', 1100, 'legendary', '✨', 'goldrain'],
      ['أمطار النجوم', 'شهب ونجوم تتلألأ في الغرفة', 'نادرة', 1300, 'legendary', '🌠', 'stars'],
      ['ألعاب نارية', 'احتفالية مضيئة في سماء المجلس', 'فاخرة', 850, 'legendary', '🎆', 'fireworks'],
      ['شلال الألماس', 'إهداء ماسي فائق الفخامة', 'أسطورية', 2400, 'legendary', '💠', 'diamond'],
      ['مخيم ملكي', 'مخيم متكامل بأفخم الخيام العربية', 'بدوية', 2600, 'legendary', '🏕️', 'royal'],
      ['قافلة جمال', 'قافلة الصحراء العريقة', 'بدوية', 1400, 'legendary', '🐪', 'sand'],
      ['برج ذهبي', 'صرح ذهبي شامخ', 'ملكية', 2800, 'legendary', '🗼', 'gold'],
      ['سفينة فاخرة', 'سفينة الشراع الذهبية', 'فاخرة', 2200, 'legendary', '⛵', 'wind'],
      ['قلعة', 'حصن عربي عريق', 'ملكية', 3000, 'mythic', '🏯', 'royal'],
      ['جوهرة أسطورية', 'جوهرة التاج السحرية', 'أسطورية', 3500, 'mythic', '🔮', 'magic'],
      ['تنين ذهبي', 'أسطورة الشرق الذهبية', 'أسطورية', 4200, 'mythic', '🐉', 'fire'],
      ['تاج الألماس', 'أرقى تيجان الملوك والأمراء', 'أسطورية', 5000, 'mythic', '👑', 'diamond'],
      ['كنز الصحراء', 'الكنز المفقود في أعماق الرمال', 'أسطورية', 6500, 'mythic', '🏺', 'goldrain'],
      ['هدية خيمتنا الأسطورية', 'الهدية العظمى الحصرية لرموز خيمتنا', 'أسطورية', 10000, 'mythic', '🌟', 'kheimtna'],
    ];
    const insertGift = db.prepare(
      `INSERT INTO Gifts (name, description, category, price, rarity, icon, effect_type) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const g of gifts) insertGift.run(...g);
  }

  // 25 Exclusive Owner-Granted Message Effects
  const existingEffects = (db.prepare(`SELECT COUNT(*) as c FROM MessageEffects`).get() as { c: number }).c;
  if (existingEffects === 0) {
    const effects: Array<[string, string, string, string, string]> = [
      ['golden', 'رسالة ذهبية', 'إطار ذهبي دافئ ولمعان فخم', 'msg-fx-golden', '#D4AF37'],
      ['fire', 'رسالة نارية', 'توهج ناري مستوحى من جمر المخيم', 'msg-fx-fire', '#F97316'],
      ['diamond', 'رسالة ألماسية', 'بريق ألماسي شفاف ومضيء', 'msg-fx-diamond', '#BAE6FD'],
      ['lightning', 'رسالة برق', 'ومضات برق ساطعة', 'msg-fx-lightning', '#38BDF8'],
      ['silver', 'رسالة فضية', 'بريق فضي هادئ وأنيق', 'msg-fx-silver', '#CBD5E1'],
      ['royal', 'رسالة ملكية', 'مخمل بنفسجي مع تطريز ذهبي', 'msg-fx-royal', '#A855F7'],
      ['luminous', 'رسالة مضيئة', 'هالة ضوئية دافئة حول النص', 'msg-fx-luminous', '#FDE047'],
      ['stars', 'رسالة نجوم', 'سماء ليلية مرصعة بالنجوم', 'msg-fx-stars', '#818CF8'],
      ['smoke', 'رسالة دخان', 'غلالة دخان العود والبخور', 'msg-fx-smoke', '#A8A29E'],
      ['goldrain', 'رسالة ذهب متساقط', 'تموجات ذهبية متحركة', 'msg-fx-goldrain', '#FACC15'],
      ['glow', 'رسالة متوهجة', 'نبض ذهبي مستمر', 'msg-fx-glow', '#EAB308'],
      ['rainbow', 'رسالة قوس قزح', 'تدرج لوني حيوي متناغم', 'msg-fx-rainbow', '#EC4899'],
      ['magic', 'رسالة سحرية', 'أطياف أرجوانية ساحرة', 'msg-fx-magic', '#E879F9'],
      ['ice', 'رسالة جليدية', 'برودة الكريستال الجليدي', 'msg-fx-ice', '#67E8F9'],
      ['aurora', 'رسالة شفق', 'أضواء الشفق القطبي الهادئة', 'msg-fx-aurora', '#34D399'],
      ['rose', 'رسالة وردية', 'نعومة بتلات الورد الدمشقي', 'msg-fx-rose', '#FB7185'],
      ['colorlord', 'رسالة ملك الألوان', 'تبدل لوني فائق الجاذبية', 'msg-fx-colorlord', '#F472B6'],
      ['space', 'رسالة فضائية', 'عمق المجرة والنجوم البعيدة', 'msg-fx-space', '#A78BFA'],
      ['legendary', 'رسالة أسطورية', 'معدن برونزي وذهبي عريق', 'msg-fx-legendary', '#F59E0B'],
      ['dragon', 'رسالة تنين', 'لهب عنبري مهيب', 'msg-fx-dragon', '#DC2626'],
      ['goldlightning', 'رسالة البرق الذهبي', 'صاعقة ذهبية خاطفة', 'msg-fx-goldlightning', '#FBBF24'],
      ['lightburst', 'رسالة انفجار ضوئي', 'إشراقة نور متفجرة', 'msg-fx-lightburst', '#FEF08A'],
      ['meteors', 'رسالة الشهب', 'شهب عابرة في سماء الليل', 'msg-fx-meteors', '#FB923C'],
      ['royalcrown', 'رسالة التاج الملكي', 'تتويج ملكي فاخر', 'msg-fx-royalcrown', '#FDE68A'],
      ['kheimtna', 'رسالة خيمتنا الخاصة', 'التأثير الحصري الأعلى في خيمتنا', 'msg-fx-kheimtna', '#D4AF37'],
    ];
    const stmt = db.prepare(
      `INSERT INTO MessageEffects (key, name, description, css_class, preview_color) VALUES (?, ?, ?, ?, ?)`
    );
    for (const e of effects) stmt.run(...e);
  }

  // Default Public Rooms across requested categories
  const existingRooms = (db.prepare(`SELECT COUNT(*) as c FROM Rooms`).get() as { c: number }).c;
  if (existingRooms === 0) {
    const rooms = [
      ['المجلس العام الكبير', 'مساحة السوالف اليومية والترحيب بجميع ضيوف خيمتنا.', 'السوالف العامة', '#D4AF37', '/src/assets/images/hero_starry_tent_1796823663362.jpg'],
      ['ديوانية الكشتة والبر', 'سوالف الرحلات البرية، القهوة العربية، وتجهيزات الكشتات.', 'مجالس البر', '#B87333', '/src/assets/images/hero_campfire_coffee_1796823664098.jpg'],
      ['خيمة السكون والقهوة', 'مجلس هادئ للاستماع إلى الإذاعة وتبادل الخواطر والشعر.', 'المجالس الهادئة', '#94A3B8', '/src/assets/images/hero_lantern_night_1796823665227.jpg'],
      ['ملتقى الرفقة والأحباب', 'تعارف الأصدقاء وتبادل الهدايا والأمسيات الاجتماعية.', 'مجالس الأصدقاء', '#F59E0B', '/src/assets/images/hero_sunset_camp_1796823664111.jpg'],
      ['ساحة التحديات والمسابقات', 'تجمّع المتنافسين في مسابقات الثقافة وسرعة البديهة.', 'المسابقات', '#10B981', '/src/assets/images/hero_mountain_tent_1796823663853.jpg'],
    ];
    const stmt = db.prepare(
      `INSERT INTO Rooms (name, description, category, color, image_url, is_private, announcement) VALUES (?, ?, ?, ?, ?, 0, ?)`
    );
    for (const r of rooms) {
      stmt.run(r[0], r[1], r[2], r[3], r[4], 'حيّاكم الله في خيمتنا — الالتزام بآداب الضيافة والاحترام المتبادل.');
    }
  }

  // Default Tasks
  const existingTasks = (db.prepare(`SELECT COUNT(*) as c FROM Tasks`).get() as { c: number }).c;
  if (existingTasks === 0) {
    const tasks: Array<[string, string, string, string, number, number, number, number]> = [
      ['تسجيل الدخول اليومي', 'سجّل حضورك اليومي في خيمتنا', 'daily', 'login', 1, 20, 30, 0],
      ['إرسال 10 رسائل في المجالس', 'شارك الأعضاء الحديث في أي غرفة عامة', 'daily', 'message', 10, 35, 60, 0],
      ['زيارة إذاعة خيمتنا', 'استمع إلى البث الصوتي المتزامن', 'daily', 'radio_visit', 1, 20, 35, 0],
      ['الاستماع والبقاء 15 دقيقة', 'تواجد فعلي داخل المجالس لمدة 15 دقيقة', 'daily', 'stay_minutes', 15, 45, 90, 0],
      ['إهداء صديق هدية', 'أدخل السرور بإرسال هدية من المتجر', 'weekly', 'gift_send', 1, 60, 120, 0],
      ['إضافة صديق جديد', 'وسّع دائرة رفقتك في خيمتنا', 'weekly', 'friend_add', 1, 50, 100, 0],
      ['المشاركة في مسابقة', 'خُض تحدياً في قسم المسابقات', 'weekly', 'competition_join', 1, 80, 150, 0],
      ['نجم التفاعل الشهري', 'أرسل 150 رسالة خلال الشهر', 'monthly', 'message', 150, 300, 500, 0],
      ['إكمال الملف الشخصي', 'أضف نبذة تعريفية وصورة شخصية', 'permanent', 'profile_complete', 1, 50, 100, 0],
      ['الانضمام إلى 3 مجالس', 'استكشف 3 غرف مختلفة في المنصة', 'permanent', 'room_join', 3, 60, 120, 0],
      ['استقبال أول هدية', 'احصل على هدية من أحد الأعضاء', 'permanent', 'gift_receive', 1, 40, 80, 0],
      ['ساهر الليل الصامت', 'تواجد في ساعة متأخرة وأرسل رسالة في المجلس الهادئ', 'secret', 'message', 5, 150, 250, 1],
    ];
    const stmt = db.prepare(
      `INSERT INTO Tasks (title, description, frequency, action_type, target_count, reward_coins, reward_xp, is_secret)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of tasks) stmt.run(...t);
  }

  // Subscription Tiers
  const existingSubs = (db.prepare(`SELECT COUNT(*) as c FROM Subscriptions`).get() as { c: number }).c;
  if (existingSubs === 0) {
    const subs = [
      ['basic', 'عضوية عادية', 0, 30, JSON.stringify(['الدخول لجميع الغرف العامة', 'استخدام الإيموجي والملصقات', 'المشاركة في المهام والمسابقات']), '#D9C3A3'],
      ['plus', 'عضوية مميزة', 250, 30, JSON.stringify(['شارة عضو مميز', 'أولوية في قائمة المتصلين', 'مكافأة 15% نقاط خبرة إضافية', 'سعة رسائل خاصة أكبر']), '#38BDF8'],
      ['gold', 'عضوية ذهبية', 600, 30, JSON.stringify(['إطار ذهبي فاخر للملف الشخصي', 'مكافأة 30% نقاط خبرة إضافية', 'حزمة ملصقات تراثية حصرية', 'أولوية دعم البلاغات']), '#D4AF37'],
      ['vip', 'عضوية VIP', 1200, 30, JSON.stringify(['تاج VIP الذهبي بجانب الاسم', 'مكافأة 50% نقاط خبرة إضافية', 'دخول الغرف الخاصة المفتوحة للشخصيات', 'تخصيص غلاف متحرك']), '#F59E0B'],
    ];
    const stmt = db.prepare(
      `INSERT INTO Subscriptions (tier_key, name, price_coins, duration_days, features_json, color) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const s of subs) stmt.run(...s);
  }

  // Default Competitions with Real Arabic Questions
  const existingComps = (db.prepare(`SELECT COUNT(*) as c FROM Competitions`).get() as { c: number }).c;
  if (existingComps === 0) {
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const culturalQuestions = [
      { id: 1, q: 'ما الاسم التقليدي لبيت الشعر المصنوع من وبر الإبل وشعر الماعز عند العرب؟', options: ['المشراق', 'بيت الشعر', 'الرواق', 'الدهليز'], answer: 1 },
      { id: 2, q: 'أي نبات عطري يُضاف تقليدياً مع الهيل لتحضير القهوة العربية الأصيلة؟', options: ['النعناع', 'الزعفران', 'الريحان', 'الميرمية'], answer: 1 },
      { id: 3, q: 'ما اسم الإناء النحاسي أو الذهبي التقليدي لتقديم القهوة العربية؟', options: ['الدلة', 'المبخرة', 'المنقاش', 'القربة'], answer: 0 },
      { id: 4, q: 'ما المقصود بالسدو في التراث البدوي الخليجي والعربي؟', options: ['نوع من الخيول', 'نسيج تقليدي بألوان وزخارف هندسية', 'أداة صيد', 'موسم مطر'], answer: 1 },
      { id: 5, q: 'أي نجم يُعرف عند أهل البادية بأنه نجم السمر وبداية اعتدال الجو؟', options: ['نجم سهيل', 'نجم المريخ', 'زحل', 'الشعرى اليمانية'], answer: 0 },
    ];
    const speedQuestions = [
      { id: 1, q: 'كم عدد مراحل النجوم الأساسية في نظام مستويات خيمتنا؟', options: ['5 مراحل', '7 مراحل', '9 مراحل', '3 مراحل'], answer: 1 },
      { id: 2, q: 'ما شعار منصة خيمتنا الرسمي؟', options: ['خيمتنا.. جمعتنا أحلى', 'أهلاً بالجميع', 'عالم الدردشة', 'نلتقي لنرتقي'], answer: 0 },
      { id: 3, q: 'عند إرسال هدية بقيمة 100 عملة في خيمتنا، كم يحصل المستقبل؟', options: ['25 عملة', '50 عملة', '75 عملة', '100 عملة'], answer: 1 },
      { id: 4, q: 'أين تبدأ رحلة كل عضو جديد في مستويات النجوم؟', options: ['النجمة الذهبية', 'النجمة الفضية', 'النجمة البرونزية', 'النجمة البلاتينية'], answer: 2 },
    ];
    const generalQuestions = [
      { id: 1, q: 'ما اسم أطول نهر في الوطن العربي؟', options: ['الفرات', 'دجلة', 'النيل', 'العاصي'], answer: 2 },
      { id: 2, q: 'ما المقصود بـ «الوسم» في مواسم الأمطار بالجزيرة العربية؟', options: ['موسم الصيف', 'موسم مطر الخريف المبكر المنبت للكمأ', 'فصل الشتاء القارس', 'رياح السموم'], answer: 1 },
      { id: 3, q: 'أي شجرة ترمز للصمود والضيافة في الواحات العربية؟', options: ['النخيل', 'الصنوبر', 'البلوط', 'السرو'], answer: 0 },
      { id: 4, q: 'ما جمع كلمة «فنجان» في اللغة العربية؟', options: ['فناجن', 'فناجين', 'فنجانات', 'فنجون'], answer: 1 },
    ];

    const stmt = db.prepare(
      `INSERT INTO Competitions (title, description, type, start_at, end_at, max_participants, time_per_question_sec, reward_coins, reward_xp, reward_title, status, questions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    );
    stmt.run('مسابقة تراث البادية والقهوة العربية', 'اختبر معرفتك بأصالة المجالس العربية والتراث البدوي وتصدّر قائمة الفائزين.', 'أسئلة ثقافية', now - 3600000, now + weekMs, 200, 25, 250, 300, 'عارف المجالس', JSON.stringify(culturalQuestions));
    stmt.run('تحدي سرعة البديهة في خيمتنا', 'أسئلة سريعة حول أنظمة المنصة — الأسرع إجابة والأعلى دقة يحصد الجائزة.', 'سرعة الإجابة', now - 3600000, now + weekMs, 200, 15, 180, 220, 'سريع الخاطر', JSON.stringify(speedQuestions));
    stmt.run('المسابقة الأسبوعية الكبرى', 'منافسة أسبوعية شاملة في المعلومات العامة والتاريخ العربي.', 'مسابقات أسبوعية', now - 3600000, now + weekMs, 300, 20, 400, 500, 'نجم الأسبوع', JSON.stringify(generalQuestions));
  }

  // Platform Wallet & Radio State singletons
  db.prepare(`INSERT OR IGNORE INTO PlatformWallet (id, balance, total_commission) VALUES (1, 0, 0)`).run();

  const existingTracks = (db.prepare(`SELECT COUNT(*) as c FROM RadioTracks`).get() as { c: number }).c;
  const defaultWavName = 'kheimtna-oud-night.wav';
  const defaultWavPath = path.resolve(audioUploadsDir, defaultWavName);
  if (existingTracks === 0) {
    const size = generateAmbientWavFile(defaultWavPath, 14);
    const trackInfo = db.prepare(
      `INSERT INTO RadioTracks (title, artist, filename, file_path, mime_type, file_size, duration_seconds, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    ).run('سمر الليل — مقطوعة عود تراثية', 'إذاعة خيمتنا الرسمية', defaultWavName, `/uploads/audio/${defaultWavName}`, 'audio/wav', size, 14);
    const trackId = Number(trackInfo.lastInsertRowid);

    const playlistInfo = db.prepare(
      `INSERT INTO Playlists (name, description, is_shuffle, repeat_mode) VALUES (?, ?, 0, 'all')`
    ).run('قائمة سمر خيمتنا الأساسية', 'القائمة الافتراضية للبث المتزامن على مدار الساعة');
    const playlistId = Number(playlistInfo.lastInsertRowid);
    db.prepare(`INSERT INTO PlaylistTracks (playlist_id, track_id, sort_order) VALUES (?, ?, 1)`).run(playlistId, trackId);

    db.prepare(
      `INSERT OR IGNORE INTO RadioState (id, current_track_id, current_playlist_id, is_playing, started_at_ms, pause_offset_sec, volume, is_shuffle, repeat_mode)
       VALUES (1, ?, ?, 1, ?, 0, 0.75, 0, 'all')`
    ).run(trackId, playlistId, Date.now());
  } else {
    const defaultTrack = db
      .prepare(`SELECT id FROM RadioTracks WHERE filename = ? LIMIT 1`)
      .get(defaultWavName) as { id: number } | undefined;
    if (defaultTrack && !fs.existsSync(defaultWavPath)) {
      const size = generateAmbientWavFile(defaultWavPath, 14);
      db.prepare(`UPDATE RadioTracks SET file_size = ? WHERE id = ?`).run(size, defaultTrack.id);
    }
    db.prepare(`INSERT OR IGNORE INTO RadioState (id, is_playing, started_at_ms) VALUES (1, 0, ?)`).run(Date.now());
  }

  // Site Settings
  const defaultSettings: Array<[string, string]> = [
    ['site_name', 'خيمتنا – KHEIMTNA'],
    ['site_slogan', 'خيمتنا.. جمعتنا أحلى'],
    ['welcome_message', 'حيّاكم الله في خيمتنا.. هنا تحلى اللمة وتطيب السوالف.'],
    ['registration_open', 'true'],
    ['daily_xp_cap', '1500'],
    ['gift_receiver_percent', '5'],
    ['avatar_change_cost', '250'],
    ['cover_change_cost', '150'],
    ['auto_competitions_enabled', 'true'],
    ['auto_competition_max_prize', '500'],
    ['room_backgrounds_enabled', 'true'],
    ['room_background_opacity', '28'],
    ['public_chat_bg_enabled', 'true'],
    ['public_chat_bg_color', '#FFFFFF'],
    ['public_chat_bg_image', '/images/tent-chat-backdrop.jpg'],
    ['public_chat_bg_opacity', '16'],
    ['private_chat_bg_enabled', 'true'],
    ['private_chat_bg_color', '#FFFFFF'],
    ['private_chat_bg_image', '/images/tent-chat-backdrop.jpg'],
    ['private_chat_bg_opacity', '16'],
    ['site_template_key', DEFAULT_SITE_TEMPLATE_KEY],
    ['site_template_color_key', DEFAULT_SITE_COLOR_KEY],
  ];
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO SiteSettings (key, value) VALUES (?, ?)`);
  for (const s of defaultSettings) insertSetting.run(s[0], s[1]);

  const chatBgMigrated = db
    .prepare(`SELECT value FROM SiteSettings WHERE key = 'chat_bg_white_tent_v1'`)
    .get() as { value: string } | undefined;
  if (!chatBgMigrated) {
    const upsertSetting = db.prepare(
      `INSERT INTO SiteSettings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    );
    upsertSetting.run('public_chat_bg_enabled', 'true');
    upsertSetting.run('public_chat_bg_color', '#FFFFFF');
    upsertSetting.run('public_chat_bg_image', '/images/tent-chat-backdrop.jpg');
    upsertSetting.run('public_chat_bg_opacity', '16');
    upsertSetting.run('private_chat_bg_enabled', 'true');
    upsertSetting.run('private_chat_bg_color', '#FFFFFF');
    upsertSetting.run('private_chat_bg_image', '/images/tent-chat-backdrop.jpg');
    upsertSetting.run('private_chat_bg_opacity', '16');
    upsertSetting.run('chat_bg_white_tent_v1', '1');
  }

  const curTplRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'site_template_key'`).get() as
    | { value: string }
    | undefined;
  const curColRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'site_template_color_key'`).get() as
    | { value: string }
    | undefined;
  if (!isValidSiteThemePair(curTplRow?.value, curColRow?.value)) {
    db.prepare(`INSERT OR REPLACE INTO SiteSettings (key, value) VALUES ('site_template_key', ?)`).run(DEFAULT_SITE_TEMPLATE_KEY);
    db.prepare(`INSERT OR REPLACE INTO SiteSettings (key, value) VALUES ('site_template_color_key', ?)`).run(DEFAULT_SITE_COLOR_KEY);
  }

  // Align legacy untouched default '50' -> '5' unless explicitly customized in Admin Dashboard
  const giftPctRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'gift_receiver_percent'`).get() as
    | { value: string }
    | undefined;
  const giftPctExplicit = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'gift_percent_explicitly_set'`).get() as
    | { value: string }
    | undefined;
  if (giftPctRow?.value === '50' && !giftPctExplicit) {
    db.prepare(`UPDATE SiteSettings SET value = '5' WHERE key = 'gift_receiver_percent'`).run();
  }

  // Seed or migrate BOSS Site Owner account (BOSS / شيخ الخيمه / Hmooda1999 / ID 1)
  const ownerRow = db
    .prepare(
      `SELECT id, username, password_hash FROM Users WHERE is_site_owner = 1 OR LOWER(username) = 'boss' OR LOWER(email) = 'hmoodaali2020@gmail.com' ORDER BY is_site_owner DESC, id ASC LIMIT 1`
    )
    .get() as { id: number; username: string; password_hash: string } | undefined;

  const ownerRole = db.prepare(`SELECT id FROM Roles WHERE name = 'مالك الموقع' LIMIT 1`).get() as { id: number } | undefined;
  let canonicalOwnerId: number;
  if (ownerRow) {
    // Strip owner status or public_id=1 from any duplicate/impostor rows before enforcing on canonical owner
    db.prepare(`UPDATE Users SET is_site_owner = 0 WHERE id != ? AND is_site_owner = 1`).run(ownerRow.id);
    db.prepare(`UPDATE Users SET public_id = NULL WHERE id != ? AND public_id = 1`).run(ownerRow.id);
    if (ownerRole) {
      db.prepare(`DELETE FROM UserRoles WHERE user_id != ? AND role_id = ?`).run(ownerRow.id, ownerRole.id);
    }

    const envOwnerPassword = process.env.SITE_OWNER_PASSWORD?.trim() || '';
    let newHash = ownerRow.password_hash;
    if (envOwnerPassword.length >= 6) {
      newHash = verifyPassword(envOwnerPassword, ownerRow.password_hash)
        ? ownerRow.password_hash
        : hashPassword(envOwnerPassword);
    } else if (!ownerRow.password_hash || !ownerRow.password_hash.includes(':')) {
      newHash = hashPassword('Hmooda1999');
    }
    db.prepare(
      `UPDATE Users SET username = 'BOSS', password_hash = ?, is_site_owner = 1, public_id = 1, email_verified = 1, status = 'active' WHERE id = ?`
    ).run(newHash, ownerRow.id);
    canonicalOwnerId = ownerRow.id;

    const prof = db
      .prepare(`SELECT profile_tier, owned_profile_tiers_json FROM Profiles WHERE user_id = ?`)
      .get(ownerRow.id) as { profile_tier?: string; owned_profile_tiers_json?: string } | undefined;
    let ownedTiers: string[] = [];
    try {
      ownedTiers = JSON.parse(prof?.owned_profile_tiers_json || '[]');
    } catch {
      ownedTiers = [];
    }
    for (const t of ['royal', 'legendary', 'kheimtna']) {
      if (!ownedTiers.includes(t)) ownedTiers.push(t);
    }
    db.prepare(
      `UPDATE Profiles
       SET display_name = 'شيخ الخيمه',
           avatar_url = CASE WHEN avatar_url IS NULL OR avatar_url = '' OR avatar_url NOT LIKE '/uploads/media/%' THEN '/images/sheikh-owner.jpg' ELSE avatar_url END,
           has_diamond_frame = 1,
           can_upload_custom_avatar = 1,
           profile_tier = CASE WHEN profile_tier = 'none' OR profile_tier IS NULL THEN 'royal' ELSE profile_tier END,
           owned_profile_tiers_json = ?
       WHERE user_id = ?`
    ).run(JSON.stringify(ownedTiers), ownerRow.id);
    if (ownerRole) {
      db.prepare(`DELETE FROM UserRoles WHERE user_id = ?`).run(ownerRow.id);
      db.prepare(`INSERT OR IGNORE INTO UserRoles (user_id, role_id) VALUES (?, ?)`).run(ownerRow.id, ownerRole.id);
    }
  } else {
    const envOwnerPassword = process.env.SITE_OWNER_PASSWORD?.trim() || '';
    const initialPw = envOwnerPassword.length >= 6 ? envOwnerPassword : 'Hmooda1999';
    const pwHash = hashPassword(initialPw);
    const info = db
      .prepare(
        `INSERT INTO Users (username, email, password_hash, email_verified, is_site_owner, public_id) VALUES ('BOSS', 'hmoodaali2020@gmail.com', ?, 1, 1, 1)`
      )
      .run(pwHash);
    canonicalOwnerId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO Profiles (user_id, display_name, avatar_url, bio, status_text, has_diamond_frame, can_upload_custom_avatar, profile_tier, owned_profile_tiers_json)
       VALUES (?, 'شيخ الخيمه', '/images/sheikh-owner.jpg', 'شيخ الخيمه ومؤسس منصة خيمتنا', 'شيخ الخيمه', 1, 1, 'royal', '["royal","legendary","kheimtna"]')`
    ).run(canonicalOwnerId);
    db.prepare(`INSERT INTO Wallets (user_id, balance, total_earned) VALUES (?, 50000, 50000)`).run(canonicalOwnerId);
    db.prepare(
      `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, 50000, 'owner_grant', 'رصيد التأسيس لحساب شيخ الخيمه')`
    ).run(canonicalOwnerId);
    db.prepare(`INSERT INTO UserExperience (user_id, xp, current_level_id) VALUES (?, 0, 1)`).run(canonicalOwnerId);
    if (ownerRole) {
      db.prepare(`INSERT OR IGNORE INTO UserRoles (user_id, role_id) VALUES (?, ?)`).run(canonicalOwnerId, ownerRole.id);
    }
  }
  // Ensure no non-owner user uses the exclusive Sheikh owner avatar
  db.prepare(
    `UPDATE Profiles SET avatar_url = '/avatars/boy-01.svg'
     WHERE user_id != ? AND (LOWER(avatar_url) LIKE '%sheikh-owner%' OR LOWER(avatar_url) LIKE '%sheikh_owner_avatar%')`
  ).run(canonicalOwnerId);

  // Ensure every non-owner user has a unique random 6-digit public_id
  const missingPidUsers = db
    .prepare(`SELECT id FROM Users WHERE id != ? AND (public_id IS NULL OR public_id = 1)`)
    .all(canonicalOwnerId) as Array<{ id: number }>;
  if (missingPidUsers.length > 0) {
    const usedIds = new Set<number>(
      (db.prepare(`SELECT public_id FROM Users WHERE public_id IS NOT NULL`).all() as Array<{ public_id: number }>).map(
        (r) => r.public_id
      )
    );
    usedIds.add(1);
    const updatePid = db.prepare(`UPDATE Users SET public_id = ? WHERE id = ?`);
    for (const u of missingPidUsers) {
      let candidate = 100000 + Math.floor(Math.random() * 900000);
      while (usedIds.has(candidate)) {
        candidate = 100000 + Math.floor(Math.random() * 900000);
      }
      usedIds.add(candidate);
      updatePid.run(candidate, u.id);
    }
  }

  // Upgrade legacy hero_* or static cartoon_* images in SiteSettings.home_content_json to live animated Bedouin scenes
  const animatedHeroSlides = [
    {
      id: 1,
      title: 'خيمة الضيافة والبدو ليلاً',
      phrase: 'خيمتنا.. هنا تحلى اللمة',
      artType: 'camp-lanterns',
    },
    {
      id: 2,
      title: 'قافلة الإبل والبدو عند الغروب',
      phrase: 'أصالة الصحراء ورفقة الدرب',
      artType: 'caravan-twilight',
    },
    {
      id: 3,
      title: 'جلسة القهوة العربية والأصحاب',
      phrase: 'مكانك بين أهلك وناسك',
      artType: 'dallah-hearth',
    },
    {
      id: 4,
      title: 'أمسية العود والسمر البدوي',
      phrase: 'سوالفنا ما تنتهي تحت النجوم',
      artType: 'oud-stargaze',
    },
    {
      id: 5,
      title: 'الصقار والخيمة التراثية',
      phrase: 'حيّاكم الله في خيمتنا',
      artType: 'falcon-ridge',
    },
  ];
  const hcRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'home_content_json'`).get() as
    | { value: string }
    | undefined;
  if (hcRow?.value) {
    try {
      const parsed = JSON.parse(hcRow.value) as { slides?: Array<{ id?: number; title?: string; phrase?: string; image?: string; artType?: string }> };
      const usesStaticDefaults =
        !Array.isArray(parsed.slides) ||
        parsed.slides.some(
          (s) =>
            typeof s.image === 'string' &&
            (s.image.includes('/src/assets/images/hero_') || s.image.includes('/src/assets/images/cartoon_'))
        );
      if (usesStaticDefaults) {
        const nextSlides = Array.isArray(parsed.slides) && parsed.slides.length > 0
          ? parsed.slides.map((s, idx) => {
              const fallback = animatedHeroSlides[idx % animatedHeroSlides.length];
              if (s.image && s.image.startsWith('/uploads/')) {
                return s;
              }
              return {
                id: s.id || fallback.id,
                title: s.title || fallback.title,
                phrase: s.phrase || fallback.phrase,
                artType: s.artType || fallback.artType,
              };
            })
          : animatedHeroSlides;
        const updated = { ...parsed, slides: nextSlides };
        db.prepare(`UPDATE SiteSettings SET value = ? WHERE key = 'home_content_json'`).run(JSON.stringify(updated));
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // Seed Premium Profile Upgrade Packages
  const existingPkgCount = (db.prepare(`SELECT COUNT(*) as c FROM ProfilePackages`).get() as { c: number }).c;
  if (existingPkgCount === 0) {
    const pkgStmt = db.prepare(
      `INSERT INTO ProfilePackages (package_key, name, description, badge_icon, tier_grant, free_cover_grant, price_coins, accent_color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    pkgStmt.run(
      'free_cover_once',
      'باقة تغيير الخلفية مجاناً (مرة واحدة)',
      'تمنحك بطاقة تغيير صورة غلاف الملف الشخصي مجاناً لمرة واحدة دون خصم رصيد.',
      '🖼️',
      null,
      1,
      120,
      '#10B981'
    );
    pkgStmt.run(
      'royal_profile',
      'باقة الملف الملكي 👑',
      'تضيف تاجاً ملكياً ذهبياً بجانب اسمك في الدردشة وقائمة المتصلين والملف الشخصي مع الإطار الياقوتي.',
      '👑',
      'royal',
      0,
      750,
      '#F59E0B'
    );
    pkgStmt.run(
      'legendary_profile',
      'باقة الملف الأسطوري ⭐',
      'تضيف نجمة أسطورية متوهجة بجانب اسمك لتمييز حضورك في جميع غرف خيمتنا.',
      '⭐',
      'legendary',
      0,
      550,
      '#A855F7'
    );
    pkgStmt.run(
      'kheimtna_profile',
      'باقة ملف خيمتنا المميز ⛺',
      'تضيف شارة خيمة عربية مميزة بجانب اسمك في الغرف والملف الشخصي وتثري إطلالتك.',
      '⛺',
      'kheimtna',
      0,
      450,
      '#D4AF37'
    );
  }

  // Seed Purchasable Chat Frames (locked by default until individually purchased)
  const chatFrameSeeds: Array<[string, string, string, string, number, string, number]> = [
    ['chat-frame-gold', 'الإطار الذهبي الأصيل', 'إطار ذهبي دافئ يبرز رسائلك في الدردشة', 'chat-frame-gold', 80, '#E5B84B', 1],
    ['chat-frame-sapphire', 'الإطار الياقوتي الأزرق', 'توهج ياقوتي فاخر مع تدرج أزرق عميق', 'chat-frame-sapphire', 110, '#38BDF8', 2],
    ['chat-frame-emerald', 'إطار الواحة الزمردي', 'لمعة زمردية مريحة وأنيقة لمجالس السمر', 'chat-frame-emerald', 110, '#34D399', 3],
    ['chat-frame-ruby', 'إطار الياقوت الأحمر', 'تصميم قرمزي دافئ يلفت الأنظار بأناقة', 'chat-frame-ruby', 120, '#FB7185', 4],
    ['chat-frame-royal', 'الإطار الملكي المهيب', 'تصميم ملكي مرصّع بالذهب والظلال الفاخرة', 'chat-frame-royal', 160, '#FACC15', 5],
    ['chat-frame-copper', 'الإطار النحاسي التراثي', 'نسيج نحاسي مستوحى من دلال القهوة العربية', 'chat-frame-copper', 95, '#D97706', 6],
    ['chat-frame-sadu', 'إطار السدو العربي', 'زخارف السدو البدوية الأصيلة بألوان التراث', 'chat-frame-sadu', 140, '#B45309', 7],
    ['chat-frame-obsidian', 'إطار الأوبسيديان الليلي', 'أناقة داكنة بحدود فضية لامعة راقية', 'chat-frame-obsidian', 130, '#94A3B8', 8],
  ];
  const frameStmt = db.prepare(
    `INSERT OR IGNORE INTO ChatFrames (frame_key, name, description, css_class, price_coins, preview_color, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const cf of chatFrameSeeds) {
    frameStmt.run(...cf);
  }

  // Seed VIP Special IDs for purchase (ID 1 is reserved exclusively for Site Owner)
  const specialIdSeeds: Array<[number, string, string, number]> = [
    [10, 'ثنائي نادر', 'ملكي ثنائي', 2500],
    [77, 'الرقم المزدوج الذهبي', 'ثنائي مكرر', 2200],
    [100, 'المئوية الأولى', 'ثلاثي مميز', 1800],
    [500, 'رقم النخبة', 'ثلاثي مميز', 1600],
    [777, 'ثلاثي الحظ والهيبة', 'ثلاثي مكرر', 2400],
    [1111, 'رباعي الآحاد الفريد', 'رباعي مكرر', 2000],
    [2026, 'رقم عام التميز', 'تاريخي مميز', 1400],
    [3333, 'رباعي الثلاثات', 'رباعي مكرر', 1500],
    [5555, 'رباعي الخمسات', 'رباعي مكرر', 1500],
    [7777, 'رباعي السبعات الملكي', 'رباعي مكرر', 2100],
    [9999, 'رباعي التسعات', 'رباعي مكرر', 1900],
    [10101, 'رقم التناظر الخماسي', 'خماسي متناظر', 1100],
    [77777, 'خماسي السبعات الأسطوري', 'خماسي مكرر', 1700],
    [99999, 'خماسي القمة', 'خماسي مكرر', 1650],
  ];
  const sidStmt = db.prepare(
    `INSERT OR IGNORE INTO SpecialIds (code_id, label, category, price_coins) VALUES (?, ?, ?, ?)`
  );
  for (const sid of specialIdSeeds) {
    sidStmt.run(...sid);
  }

  // Always ensure the dedicated Custom Photo Upload Profile Package exists
  db.prepare(
    `INSERT OR IGNORE INTO ProfilePackages (package_key, name, description, badge_icon, tier_grant, free_cover_grant, price_coins, accent_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'custom_photo_upload',
    'باقة رفع الصور الخاصة من جهازك 📸',
    'تفتح لك ميزة رفع صورة شخصية وصورة غلاف خاصة من جهازك داخل الإعدادات (متضمنة تلقائياً عند شراء أي باقة تطوير ملف أخرى).',
    '📸',
    'custom_upload',
    1,
    300,
    '#38BDF8'
  );

  // Seed 10 Exclusive Purchasable Profile Avatar Frames
  const profileFrameSeeds: Array<[string, string, string, string, number, string, string, number]> = [
    ['pframe-royal-gold', 'إطار التاج الذهبي', 'حلقة ذهبية فاخرة ببريق ملكي دافئ حول صورتك الشخصية', 'pframe-royal-gold', 180, '#F59E0B', '👑', 1],
    ['pframe-sapphire-diamond', 'إطار الياقوت الألماسي', 'وهج أزرق ياقوتي متلألئ يعكس الفخامة والرقي', 'pframe-sapphire-diamond', 220, '#38BDF8', '💎', 2],
    ['pframe-emerald-oasis', 'إطار زمرد الواحة', 'لمسة زمردية مشرقة مستوحاة من نخيل الواحة العربية', 'pframe-emerald-oasis', 160, '#10B981', '🌿', 3],
    ['pframe-inferno-legend', 'إطار اللهب الأسطوري', 'هالة نارية متوهجة تبرز حضورك القوي في جميع الغرف', 'pframe-inferno-legend', 260, '#F97316', '🔥', 4],
    ['pframe-amethyst-prince', 'إطار الجمشت الأميري', 'إطار بنفسجي ملكي بنبض خفيف وأناقة لافتة', 'pframe-amethyst-prince', 200, '#A855F7', '🔮', 5],
    ['pframe-crystal-frost', 'إطار الكريستال الجليدي', 'إشراقة فضية وسماوية باردة بنقاء الألماس', 'pframe-crystal-frost', 175, '#7DD3FC', '❄️', 6],
    ['pframe-bedouin-copper', 'إطار النحاس البدوي', 'حدود نحاسية تراثية مستلهمة من دلة القهوة العربية', 'pframe-bedouin-copper', 140, '#D97706', '☕', 7],
    ['pframe-desert-moon', 'إطار قمر الصحراء', 'هالة فضية ذهبية تحاكي ليالي السمر تحت البدر', 'pframe-desert-moon', 190, '#E2E8F0', '🌙', 8],
    ['pframe-elite-falcon', 'إطار صقر النخبة', 'تصميم حاد بلون البرونز والذهب لفرسان خيمتنا', 'pframe-elite-falcon', 280, '#EAB308', '🦅', 9],
    ['pframe-kheimtna-crown', 'إطار خيمتنا الخالد', 'الإطار الأرقى بألوان السدو الذهبي والياقوت معاً', 'pframe-kheimtna-crown', 350, '#FACC15', '⛺', 10],
  ];
  const pfStmt = db.prepare(
    `INSERT OR IGNORE INTO ProfileFrames (frame_key, name, description, css_class, price_coins, accent_color, icon, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const pf of profileFrameSeeds) pfStmt.run(...pf);

  // Seed 10 Exclusive Purchasable Entry Message Packs (رسائل الدخول للمجالس)
  const entryPackSeeds: Array<[string, string, string, string, string, string, string, number, number]> = [
    ['royal-carpet', 'البساط الملكي', 'إعلان دخول فخم يفرش لك السجاد الأحمر في كل غرفة', '👑 فُرش البساط الملكي.. أقبل {name} إلى المجلس، حيّوه!', '👑', 'chat-frame-royal', '#FACC15', 220, 1],
    ['arabian-falcon', 'دخول الصقر الحر', 'حضور قوي يعبر عن الأصالة والهيبة البدوية', '🦅 حلّق الصقر في سماء المجلس.. وصل {name} يا هلا ومسهلا!', '🦅', 'chat-frame-gold', '#E5B84B', 180, 2],
    ['oud-incense', 'نفحة العود والبخور', 'ترحيب دافئ معطّر بأجود أنواع العود العربي', '🪔 فاح عطر العود والبخور بقدوم {name}.. نوّرت الخيمة!', '🪔', 'chat-frame-copper', '#D97706', 160, 3],
    ['golden-coffee', 'ترحيب الدلة الذهبية', 'ضيافة عربية أصيلة عند كل دخول للغرفة', '☕ صبّوا القهوة وزيدوها هيل.. شرّفنا {name} في المجلس!', '☕', 'chat-frame-sadu', '#B45309', 150, 4],
    ['thunder-storm', 'حضور البرق والرعد', 'إطلالة مدوّية تلفت انتباه جميع المتواجدين', '⚡ أبرقت وأرعدت.. دخل {name} بقوة إلى الغرفة!', '⚡', 'chat-frame-obsidian', '#94A3B8', 240, 5],
    ['sapphire-star', 'نجمة الياقوت الساطعة', 'دخول أنيق بإشراقة ياقوتية زرقاء ساحرة', '💎 أشرقت نجمة الياقوت.. {name} ينير المجلس بحضوره!', '💎', 'chat-frame-sapphire', '#38BDF8', 210, 6],
    ['desert-knight', 'فارس البادية', 'تحية مهيبة لأهل الفروسية والكرم', '🐎 أطلّ فارس البادية {name} على المجلس.. يا مرحباً تراحيب المطر!', '🐎', 'chat-frame-gold', '#F59E0B', 195, 7],
    ['rose-garden', 'موكب الورد والياسمين', 'دخول ناعم ينثر الورد والتحايا على الأعضاء', '🌹 نثرنا الورد والياسمين استقبالاً لحضور {name} الجميل!', '🌹', 'chat-frame-ruby', '#FB7185', 170, 8],
    ['moon-majlis', 'إطلالة بدر المجلس', 'ظهور شاعري يضيء سمر الليل في خيمتنا', '🌙 اكتمل البدر وزان السمر.. أهلاً بك {name} بين أحبابك!', '🌙', 'chat-frame-emerald', '#34D399', 185, 9],
    ['kheimtna-legend', 'أسطورة خيمتنا الخالدة', 'أفخم رسالة دخول في المتجر بتوقيع خيمتنا الذهبي', '⛺🔥 وقفت الخيمة ترحيباً بالأسطورة {name}.. جمعتنا بك أحلى!', '⛺', 'chat-frame-royal', '#FDE047', 340, 10],
  ];
  const epStmt = db.prepare(
    `INSERT OR IGNORE INTO EntryMessagePacks (pack_key, name, description, template_text, icon, frame_css, accent_color, price_coins, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ep of entryPackSeeds) epStmt.run(...ep);

  // Seed 20 Gemstone Sapphire-Style Profile Frames + bind every single frame inside a Profile Upgrade Package
  const gemstoneFrameSeeds: Array<[string, string, string, number, string, string, number]> = [
    ['pframe-gem-sapphire', 'الياقوتي الملكي', 'إطار جوهري أزرق ياقوتي متوهج بماسة جانبية فاخرة', 240, '#2563EB', '💎', 11],
    ['pframe-gem-emerald', 'الزمردي الأندلسي', 'بريق زمردي أخضر فاخر بزاوية جوهرية زمردية', 250, '#059669', '💚', 12],
    ['pframe-gem-ruby', 'الروبي القرمزي', 'ياقوت أحمر متألق يضفي هيبة وحضوراً لافتاً', 260, '#DC2626', '♦️', 13],
    ['pframe-gem-diamond', 'الألماس الثلجي', 'نقاء ألماسي أبيض لامع بلمسة جليدية راقية', 320, '#E2E8F0', '💠', 14],
    ['pframe-gem-amethyst', 'الجمشت البنفسجي', 'توهج بنفسجي أميري مرصع بجوهرة الجمشت', 255, '#7C3AED', '🔮', 15],
    ['pframe-gem-amber', 'الكهرمان الذهبي', 'دفء الكهرمان العربي الممزوج ببريق الذهب', 235, '#D97706', '🟡', 16],
    ['pframe-gem-turquoise', 'الفيروز الخليجي', 'لون الفيروز الأصيل المستوحى من سواحل الخليج', 245, '#0891B2', '🩵', 17],
    ['pframe-gem-agate', 'العقيق اليماني', 'تصميم تراثي فاخر بلون العقيق اليماني والذهب', 270, '#991B1B', '🔴', 18],
    ['pframe-gem-pearl', 'اللؤلؤ البحري', 'إشراقة اللؤلؤ الطبيعي المحاط بهالة ذهبية ناعمة', 265, '#F8FAFC', '🤍', 19],
    ['pframe-gem-topaz', 'التوباز الإمبراطوري', 'توهج برتقالي ذهبي مستوحى من التوباز النادر', 250, '#EA580C', '🧡', 20],
    ['pframe-gem-opal', 'الأوبال الطيفي', 'انعكاس مزدوج بين السماوي والوردي كالأوبال الحقيقي', 290, '#38BDF8', '✨', 21],
    ['pframe-gem-onyx', 'الأونيكس الأسود', 'فخامة الأسود الملكي المطرّز بالذهب الخالص', 285, '#1E293B', '🖤', 22],
    ['pframe-gem-rosequartz', 'الكوارتز الوردي', 'لمعان وردي ناعم بجوهرة كوارتز متلألئة', 240, '#DB2777', '🩷', 23],
    ['pframe-gem-peridot', 'الزبرجد الفاتح', 'إشراقة زبرجدية منعشة ومتجددة حول صورتك', 235, '#65A30D', '🍏', 24],
    ['pframe-gem-coral', 'المرجان الناري', 'دفء المرجان الأحمر الممزوج بلمعة برتقالية', 245, '#E11D48', '🌺', 25],
    ['pframe-gem-lapis', 'اللازورد الليلي', 'أزرق لازوردي ملكي مرصّع بإطار ذهبي خالص', 295, '#1D4ED8', '🔷', 26],
    ['pframe-gem-platinum', 'البلاتين المصقول', 'إطار معدني بلاتيني لامع لعشاق البساطة الفاخرة', 310, '#94A3B8', '⚪', 27],
    ['pframe-gem-damascus', 'الذهب الدمشقي', 'طبقات ذهبية وبرونزية متداخلة بأصالة شرقية', 340, '#CA8A04', '👑', 28],
    ['pframe-gem-moonstone', 'حجر القمر السماوي', 'توهج ليلي أزرق بنفسجي ناعم كضوء القمر', 275, '#6366F1', '🌙', 29],
    ['pframe-gem-alexandrite', 'الألكسندريت المتغير', 'مزيج نادر بين الفيروز والبنفسجي الملكي', 360, '#0D9488', '💠', 30],
  ];
  const gemPkgStmt = db.prepare(
    `INSERT OR IGNORE INTO ProfilePackages (package_key, name, description, badge_icon, tier_grant, free_cover_grant, price_coins, accent_color, included_frame_key)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
  );
  for (const [key, name, desc, price, color, icon, order] of gemstoneFrameSeeds) {
    pfStmt.run(key, `إطار ${name}`, desc, key, price, color, icon, order);
    const bundlePrice = price + 120;
    gemPkgStmt.run(
      `pkg_${key.replace(/-/g, '_')}`,
      `باقة ترقية ${name}`,
      `تتضمن إطار ${name} الجوهري + فتح رفع الصور الخاصة من جهازك + تغيير غلاف مجاني لمرة واحدة.`,
      icon,
      order >= 26 ? 'royal' : order >= 18 ? 'legendary' : 'kheimtna',
      bundlePrice,
      color,
      key
    );
  }
  // Ensure existing legacy 4 core packages also carry an included frame where absent
  db.prepare(`UPDATE ProfilePackages SET included_frame_key = 'pframe-gem-damascus' WHERE package_key = 'royal_profile' AND (included_frame_key IS NULL OR included_frame_key = '')`).run();
  db.prepare(`UPDATE ProfilePackages SET included_frame_key = 'pframe-gem-amethyst' WHERE package_key = 'legendary_profile' AND (included_frame_key IS NULL OR included_frame_key = '')`).run();
  db.prepare(`UPDATE ProfilePackages SET included_frame_key = 'pframe-gem-sapphire' WHERE package_key = 'kheimtna_profile' AND (included_frame_key IS NULL OR included_frame_key = '')`).run();

  // Seed 10 Luxury Purchasable Profile Avatars
  const luxAvatarSeeds: Array<[string, string, string, string, number, string, string, number]> = [
    ['lux-01', 'صقر الجزيرة الذهبي', 'شعار صقر فاخر مطلي بالذهب على خلفية كحلية ليلية', '/avatars/lux-01.svg', 320, '#D97706', 'legendary', 1],
    ['lux-02', 'الأسد الملكي المتوّج', 'رمز الهيبة والقوة بإطار قرمزي وذهبي', '/avatars/lux-02.svg', 380, '#F59E0B', 'legendary', 2],
    ['lux-03', 'تاج السلطان المرصّع', 'تاج ملكي بنفسجي مرصع بماسة ياقوتية زرقاء', '/avatars/lux-03.svg', 420, '#C084FC', 'mythic', 3],
    ['lux-04', 'الهلال الياقوتي', 'هلال ونجمة بتدرج الياقوت الأزرق العميق', '/avatars/lux-04.svg', 290, '#38BDF8', 'epic', 4],
    ['lux-05', 'سيف ودرع الشرف', 'درع زمردي مرصّع بسيف ذهبي أصيل', '/avatars/lux-05.svg', 340, '#10B981', 'legendary', 5],
    ['lux-06', 'الماسة الإمبراطورية', 'ألماسة متعددة الأوجه ببريق أبيض وسماوي', '/avatars/lux-06.svg', 450, '#94A3B8', 'mythic', 6],
    ['lux-07', 'دلة القهوة الملكية', 'رمز الكرم والضيافة العربية بالذهب الفاخر', '/avatars/lux-07.svg', 280, '#F59E0B', 'epic', 7],
    ['lux-08', 'العنقاء القرمزية', 'طائر العنقاء الأسطوري بألوان الياقوت الأحمر', '/avatars/lux-08.svg', 410, '#FB7185', 'mythic', 8],
    ['lux-09', 'النجمة الأندلسية', 'زخرفة هندسية أندلسية فاخرة بلون الفيروز والذهب', '/avatars/lux-09.svg', 300, '#2DD4BF', 'epic', 9],
    ['lux-10', 'خيمة الشيوخ الليلية', 'بيت شعر ذهبي مضاء تحت هلال السمر الليلي', '/avatars/lux-10.svg', 480, '#EAB308', 'mythic', 10],
  ];
  const luxStmt = db.prepare(
    `INSERT OR IGNORE INTO LuxuryAvatars (avatar_key, name, description, url, price_coins, accent_color, rarity, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const la of luxAvatarSeeds) luxStmt.run(...la);

  // Highlight initial featured discount offers on select Special IDs (only if never configured yet)
  db.prepare(`UPDATE SpecialIds SET original_price = 3200, discount_percent = 22, is_featured_offer = 1, offer_label = 'عرض ملكي خاص' WHERE code_id = 10 AND original_price IS NULL`).run();
  db.prepare(`UPDATE SpecialIds SET original_price = 3000, discount_percent = 20, is_featured_offer = 1, offer_label = 'الأكثر طلباً' WHERE code_id = 777 AND original_price IS NULL`).run();
  db.prepare(`UPDATE SpecialIds SET original_price = 2600, discount_percent = 19, is_featured_offer = 1, offer_label = 'خصم محدود' WHERE code_id = 7777 AND original_price IS NULL`).run();
  db.prepare(`UPDATE SpecialIds SET original_price = 1800, discount_percent = 22, is_featured_offer = 1, offer_label = 'عرض 2026' WHERE code_id = 2026 AND original_price IS NULL`).run();

  // Seed Voice Broadcast Singleton
  db.prepare(
    `INSERT OR IGNORE INTO VoiceBroadcastState (id, is_enabled, is_live, title, mime_type, updated_at)
     VALUES (1, 1, 0, '', 'audio/webm', ?)`
  ).run(Date.now());
  db.prepare(`UPDATE VoiceBroadcastState SET is_live = 0, broadcaster_user_id = NULL, started_at = NULL WHERE id = 1`).run();

  // Ensure expanded granular moderation permission keys exist
  const extraPerms: Array<[string, string, string]> = [
    ['roles.manage', 'التحكم بالرتب المحددة', 'الرتب والصلاحيات'],
    ['reports.view', 'الاطلاع على بلاغات الأعضاء وعددها', 'المراقبة والإشراف'],
    ['reports.manage', 'معالجة وإغلاق البلاغات', 'المراقبة والإشراف'],
    ['users.warn', 'توجيه تنبيهات رسمية للأعضاء', 'المراقبة والإشراف'],
    ['users.mute', 'كتم الأعضاء بمدة محددة', 'المراقبة والإشراف'],
    ['users.kick', 'طرد الأعضاء بمدة محددة', 'المراقبة والإشراف'],
    ['users.ban', 'حظر الأعضاء بمدة محددة', 'المراقبة والإشراف'],
    ['users.edit_public_id', 'تغيير المعرّف الرقمي للأعضاء', 'إدارة الأعضاء'],
    ['rooms.clear_chat', 'مسح نص الدردشة داخل الغرف', 'إدارة الغرف'],
    ['rooms.pin_messages', 'تثبيت الرسائل في الغرف', 'إدارة الغرف'],
    ['rooms.slow_mode', 'تفعيل الوضع البطيء في الغرف', 'إدارة الغرف'],
    ['rooms.lock', 'قفل وفتح الدردشة في الغرف', 'إدارة الغرف'],
    ['store.special_ids', 'إدارة أسعار وعروض المعرّفات المميزة', 'المتجر والاقتصاد'],
  ];
  const epPermStmt = db.prepare(`INSERT OR IGNORE INTO Permissions (key, label_ar, category) VALUES (?, ?, ?)`);
  for (const [k, label, cat] of extraPerms) epPermStmt.run(k, label, cat);

  // Differentiate seeded moderator roles with default duration caps (minutes; 0 = unlimited for Owner) and flair styles
  const roleDefaults: Array<[string, number, number, number, string, string]> = [
    ['مالك الموقع', 0, 0, 0, 'شيخ الخيمه', 'gold'],
    ['مدير عام', 1440, 10080, 1440, 'قيادة عليا', 'ruby'],
    ['سوبر أدمن', 720, 4320, 720, 'إدارة متقدمة', 'amethyst'],
    ['أدمن', 240, 1440, 240, 'إداري معتمد', 'sapphire'],
    ['مشرف عام', 120, 480, 120, 'إشراف عام', 'emerald'],
    ['مشرف مميز', 60, 180, 60, 'إشراف مميز', 'gold'],
    ['مشرف غرفة', 30, 60, 30, 'مشرف مجلس', 'sapphire'],
    ['مضيف', 15, 0, 15, 'مضيف ترحيب', 'emerald'],
  ];
  const rdStmt = db.prepare(
    `UPDATE Roles
     SET max_kick_minutes = CASE WHEN badge_label = '' THEN ? ELSE max_kick_minutes END,
         max_ban_minutes = CASE WHEN badge_label = '' THEN ? ELSE max_ban_minutes END,
         max_mute_minutes = CASE WHEN badge_label = '' THEN ? ELSE max_mute_minutes END,
         badge_label = CASE WHEN badge_label = '' THEN ? ELSE badge_label END,
         distinct_style = CASE WHEN badge_label = '' THEN ? ELSE distinct_style END
     WHERE name = ?`
  );
  for (const [rName, mk, mb, mm, bLabel, style] of roleDefaults) {
    rdStmt.run(mk, mb, mm, bLabel, style, rName);
  }
  // Ensure existing staff roles get reports.view by default
  const staffRoles = db.prepare(`SELECT id FROM Roles WHERE sort_order <= 7 AND name != 'مالك الموقع'`).all() as Array<{ id: number }>;
  const grantPermStmt = db.prepare(`INSERT OR IGNORE INTO RolePermissions (role_id, permission_key) VALUES (?, ?)`);
  for (const sr of staffRoles) {
    grantPermStmt.run(sr.id, 'reports.view');
    grantPermStmt.run(sr.id, 'users.warn');
  }

  // Ensure Site Owner is always email_verified and can upload custom avatar
  db.prepare(`UPDATE Users SET email_verified = 1 WHERE id = ?`).run(canonicalOwnerId);
  db.prepare(`UPDATE Profiles SET can_upload_custom_avatar = 1 WHERE user_id = ?`).run(canonicalOwnerId);

  // Seed default active homepage banner ad if Ads table is empty
  const adCount = (db.prepare(`SELECT COUNT(*) as c FROM Ads`).get() as { c: number }).c;
  if (adCount === 0) {
    const adNow = Date.now();
    const adOneYear = 365 * 24 * 60 * 60 * 1000;
    db.prepare(
      `INSERT INTO Ads (title, body, image_url, link_url, placement, starts_at, ends_at, is_active, created_by)
       VALUES (?, ?, ?, ?, 'home', ?, ?, 1, ?)`
    ).run(
      'مساحتك الإعلانية المميزة في صدر خيمتنا',
      'أعلن عن متجرك أو فعاليتك أو غرفتك أمام آلاف الزوار يومياً بتصميم بارز ومتجاوب على جميع الأجهزة.',
      '',
      '',
      adNow - 60_000,
      adNow + adOneYear,
      canonicalOwnerId
    );
  }

  // Seed 20 Seasonal & Occasion Packages (HIDDEN in store until explicitly approved by Site Owner)
  const seasonalPackagesSeed: Array<
    [string, string, string, string, string, number, string, string, string, string, string, string, string]
  > = [
    // الفصول الأربعة
    ['season_winter', 'باقة الشتاء الملكية', 'إطلالة شتوية فاخرة مستوحاة من ليالي البرد ودفا الخيمة، تشمل إطار الأوبال الثلجي وتغييرين مجانيين للغلاف.', '❄️', 'pframe-gem-moonstone', 480, '#38BDF8', '#0284C7', 'winter', 'seasons', 'فصل الشتاء', 'snowflake', 'season_winter'],
    ['season_summer', 'باقة الصيف الذهبية', 'طاقة شمس الصيف ونسيم الساحل الذهبي مع إطار السترين المضيء وتغييرين مجانيين للغلاف.', '☀️', 'pframe-gem-citrine', 480, '#F59E0B', '#EA580C', 'summer', 'seasons', 'فصل الصيف', 'sun', 'season_summer'],
    ['season_spring', 'باقة الربيع المزهرة', 'ألوان الزهور وانتعاش الطبيعة في إطلالة أنيقة تتضمن إطار المورغانيت الوردي وتغييرين مجانيين للغلاف.', '🌸', 'pframe-gem-morganite', 480, '#EC4899', '#10B981', 'spring', 'seasons', 'فصل الربيع', 'flower', 'season_spring'],
    ['season_autumn', 'باقة الخريف الكهرمانية', 'دفء أوراق الخريف وتدرجات الكهرمان الأصيل مع إطار الكهرمان الملكي وتغييرين مجانيين للغلاف.', '🍂', 'pframe-gem-amber', 480, '#D97706', '#92400E', 'autumn', 'seasons', 'فصل الخريف', 'leaf', 'season_autumn'],

    // المناسبات الإسلامية
    ['season_ramadan', 'باقة رمضان المبارك', 'نفحات الشهر الفضيل وهلال الفانوس بلمسة تراثية مهيبة، تشمل إطار التوباز الملكي و3 تغييرات مجانية للغلاف.', '🌙', 'pframe-gem-topaz', 620, '#EAB308', '#1D4ED8', 'ramadan', 'islamic', 'شهر رمضان', 'moon', 'season_ramadan'],
    ['season_eid_fitr', 'باقة عيد الفطر السعيد', 'إطلالة احتفالية مبهجة بمناسبة عيد الفطر مع إطار الزمرد الفاخر و3 تغييرات مجانية للغلاف.', '🎉', 'pframe-gem-emerald', 550, '#10B981', '#D4AF37', 'eid-fitr', 'islamic', 'عيد الفطر', 'sparkles', 'season_eid_fitr'],
    ['season_eid_adha', 'باقة عيد الأضحى المبارك', 'فخامة وكرم العيد الكبير بإطار الزبرجد الملكي و3 تغييرات مجانية للغلاف ورفع صور مخصصة.', '🕌', 'pframe-gem-peridot', 550, '#22C55E', '#CA8A04', 'eid-adha', 'islamic', 'عيد الأضحى', 'crown', 'season_eid_adha'],
    ['season_hijri_new_year', 'باقة رأس السنة الهجرية', 'بداية عام هجري مبارك بإطار اليشم الهادئ ووسام دائم وتغييرين مجانيين للغلاف.', '✨', 'pframe-gem-jade', 490, '#14B8A6', '#0F766E', 'hijri-new-year', 'islamic', 'العام الهجري', 'star', 'season_hijri_new_year'],
    ['season_mawlid', 'باقة المولد النبوي الشريف', 'إطلالة وقورة مفعمة بالنور والسكينة مع إطار الفيروز الشرقي وتغييرين مجانيين للغلاف.', '🕯️', 'pframe-gem-turquoise', 490, '#06B6D4', '#0E7490', 'mawlid', 'islamic', 'المولد النبوي', 'flame', 'season_mawlid'],
    ['season_laylat_qadr', 'باقة العشر الأواخر', 'تصميم سماوي هادئ يجمع سحر اللازورد والنجوم، يتضمن إطار اللازورد الفاخر و3 تغييرات مجانية للغلاف.', '🌌', 'pframe-gem-lapis', 650, '#6366F1', '#1E3A8A', 'laylat-qadr', 'islamic', 'العشر الأواخر', 'moon', 'season_laylat_qadr'],

    // المناسبات العالمية والاحتفالية
    ['season_christmas', 'باقة الكريسماس الشتوية', 'أجواء أضواء الشتاء والزينة الملكية بالأحمر والزمردي، تشمل إطار الياقوت القرمزي و3 تغييرات مجانية للغلاف.', '🎄', 'pframe-gem-ruby', 590, '#DC2626', '#15803D', 'christmas', 'global', 'الكريسماس', 'trees', 'season_christmas'],
    ['season_new_year', 'باقة رأس السنة الميلادية', 'تألّق في ليلة العام الجديد بإطار الألماس الكريستالي الساطع و3 تغييرات مجانية للغلاف.', '🎆', 'pframe-gem-diamond', 680, '#FACC15', '#7C3AED', 'new-year', 'global', 'رأس السنة', 'party', 'season_new_year'],
    ['season_valentine', 'باقة يوم الحب الياقوتية', 'تصميم رومانسي دافئ بتدرجات الورد والروبي، يتضمن إطار الإسبينل القرمزي وتغييرين مجانيين للغلاف.', '❤️', 'pframe-gem-spinel', 520, '#F43F5E', '#BE123C', 'valentine', 'global', 'يوم الحب', 'heart', 'season_valentine'],
    ['season_mothers_day', 'باقة يوم الأم والأسرة', 'تحية وفاء وامتنان بإطلالة لؤلؤية ناعمة تشمل إطار الأوبال الملكي وتغييرين مجانيين للغلاف.', '💐', 'pframe-gem-opal', 460, '#F472B6', '#A855F7', 'mothers-day', 'global', 'يوم الأم', 'flower', 'season_mothers_day'],
    ['season_friendship', 'باقة يوم الصداقة والجمعة', 'احتفِ بصحبة المجالس والأصدقاء بإطار الأكوامارين المنعش وتغييرين مجانيين للغلاف.', '🤝', 'pframe-gem-aquamarine', 440, '#0EA5E9', '#14B8A6', 'friendship', 'global', 'يوم الصداقة', 'users', 'season_friendship'],
    ['season_halloween', 'باقة الهالوين الليلية', 'لمسة غامضة بأناقة الأرجواني والبرتقالي الليلي، تتضمن إطار الجمشت الداكن وتغييرين مجانيين للغلاف.', '🎃', 'pframe-gem-amethyst', 540, '#9333EA', '#EA580C', 'halloween', 'global', 'الهالوين', 'flame', 'season_halloween'],

    // الوطنية والتراثية والتخفيضات
    ['season_national_day', 'باقة الأعياد الوطنية العربية', 'إطلالة فخر واعتزاز بالوطن تتضمن إطار التنزانيت الفاخر و3 تغييرات مجانية للغلاف.', '🏁', 'pframe-gem-tanzanite', 560, '#16A34A', '#D4AF37', 'national-day', 'national', 'الأعياد الوطنية', 'flag', 'season_national_day'],
    ['season_heritage', 'باقة التراث والبادية', 'أصالة الخيمة والدلة والصقر بتوقيع العقيق اليماني الأصيل و3 تغييرات مجانية للغلاف.', '⛺', 'pframe-gem-garnet', 580, '#B45309', '#78350F', 'heritage', 'national', 'التراث والبادية', 'tent', 'season_heritage'],
    ['season_graduation', 'باقة التخرج والنجاح', 'تتويج مسيرة الإنجاز والتفوق بإطار السافير الأزرق الملكي وتغييرين مجانيين للغلاف.', '🎓', 'pframe-gem-sapphire', 490, '#2563EB', '#D4AF37', 'graduation', 'national', 'التخرج والنجاح', 'graduation', 'season_graduation'],
    ['season_black_friday', 'باقة الجمعة البيضاء الحصرية', 'عرض نادر بإصدار محدود يجمع فخامة الأونيكس الأسود والذهب و4 تغييرات مجانية للغلاف.', '🏷️', 'pframe-gem-onyx', 420, '#D4AF37', '#334155', 'black-friday', 'national', 'الجمعة البيضاء', 'percent', 'season_black_friday'],
  ];

  const insertSeasonalPkg = db.prepare(
    `INSERT OR IGNORE INTO ProfilePackages
      (package_key, name, description, badge_icon, tier_grant, free_cover_grant, included_frame_key, price_coins, accent_color, accent_secondary, package_type, season_key, season_category, season_label, is_owner_approved, icon_name, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seasonal', ?, ?, ?, 0, ?, 1)`
  );
  for (const [key, name, desc, badgeIcon, frameKey, price, accent, accent2, seasonKey, seasonCat, seasonLabel, iconName, tierGrant] of seasonalPackagesSeed) {
    insertSeasonalPkg.run(key, name, desc, badgeIcon, tierGrant, 2, frameKey, price, accent, accent2, seasonKey, seasonCat, seasonLabel, iconName);
  }

  // Seed extra badges, gifts, 22 Arab country rooms, 110 ready phrases (11x10), and Store Offers
  seedExpansionData();

  // Backfill Arab country & themed background presets on existing rooms if empty
  const flagToPreset: Array<[string, string]> = [
    ['🇸🇦', 'sa'], ['🇦🇪', 'ae'], ['🇰🇼', 'kw'], ['🇶🇦', 'qa'], ['🇧🇭', 'bh'], ['🇴🇲', 'om'],
    ['🇾🇪', 'ye'], ['🇮🇶', 'iq'], ['🇯🇴', 'jo'], ['🇵🇸', 'ps'], ['🇱🇧', 'lb'], ['🇸🇾', 'sy'],
    ['🇪🇬', 'eg'], ['🇸🇩', 'sd'], ['🇱🇾', 'ly'], ['🇹🇳', 'tn'], ['🇩🇿', 'dz'], ['🇲🇦', 'ma'],
    ['🇲🇷', 'mr'], ['🇸🇴', 'so'], ['🇩🇯', 'dj'], ['🇰🇲', 'km'],
  ];
  const backfillFlagStmt = db.prepare(
    `UPDATE Rooms SET background_preset = ? WHERE flag = ? AND (background_preset IS NULL OR background_preset = '')`
  );
  for (const [flagEmoji, presetCode] of flagToPreset) {
    backfillFlagStmt.run(presetCode, flagEmoji);
  }
  db.prepare(
    `UPDATE Rooms SET background_preset = 'desert-camp' WHERE category = 'مجالس البر' AND (background_preset IS NULL OR background_preset = '')`
  ).run();
  db.prepare(
    `UPDATE Rooms SET background_preset = 'lantern-quiet' WHERE category = 'المجالس الهادئة' AND (background_preset IS NULL OR background_preset = '')`
  ).run();
  db.prepare(
    `UPDATE Rooms SET background_preset = 'friends-sunset' WHERE category = 'مجالس الأصدقاء' AND (background_preset IS NULL OR background_preset = '')`
  ).run();
  db.prepare(
    `UPDATE Rooms SET background_preset = 'arena-mountains' WHERE category = 'المسابقات' AND (background_preset IS NULL OR background_preset = '')`
  ).run();
  db.prepare(
    `UPDATE Rooms SET background_preset = 'royal-majlis' WHERE (background_preset IS NULL OR background_preset = '')`
  ).run();

  // Seed Limited "First 10 Buyers Only" Bundle Package
  db.prepare(
    `INSERT OR IGNORE INTO FirstTenPackages (
      package_key, title, subtitle, description, price_jod, price_coins, coins_reward,
      free_cover_grant, entry_pack_count, chat_frame_count, included_entry_pack_key, included_chat_frame_key,
      profile_tier_grant, chat_perks_json, max_purchases, purchases_count, accent_color, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1)`
  ).run(
    'first_ten_founders',
    'باقة أوائل خيمتنا (لأول 10 مشتركين فقط)',
    'عرض نادر يُغلق تلقائياً بعد اكتمال 10 مشترين فقط',
    'تشمل هدايا تعديل الملف الشخصي الكاملة (إطار الماسة + رفع الصور الخاصة + 5 تغييرات غلاف مجانية + ترقية ملكية) + 1500 عملة + 1 صندوق رسائل ترحيب + 1 إطار رسائل فاخر + تاج السلاطين وهالة الدخول.',
    12,
    0,
    1500,
    5,
    1,
    1,
    'royal-carpet',
    'chat-frame-gold',
    'royal',
    JSON.stringify(['crown_chat_emblem', 'royal_entry_aura', 'golden_name_glow']),
    10,
    '#D4AF37'
  );

  // Seed Jordanian Dinar (JOD) Coin Packages + Chat Perks
  const jodPkgStmt = db.prepare(
    `INSERT OR IGNORE INTO JodCoinPackages (
      package_key, title, subtitle, description, tag, coins_amount, bonus_coins,
      price_jod, chat_perks_json, accent_color, sort_order, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const jodPkgSeeds: Array<[string, string, string, string, string, number, number, number, string, string, number]> = [
    [
      'jod_welcome_500',
      'باقة الترحيب — 500 عملة',
      'بداية مثالية لدخول عالم خيمتنا والهدايا',
      'احصل فوراً على 500 عملة ذهبية مع ميزة تمييز رسائل الترحيب في الدردشة العامة والخاصة.',
      'باقة الترحيب',
      500,
      0,
      3.0,
      JSON.stringify(['welcome_highlight']),
      '#D97706',
      1,
    ],
    [
      'jod_karam_1500',
      'باقة الكرم — 1,500 عملة',
      'الأكثر طلباً مع توهج الاسم ووسام كرم خيمتنا',
      'تشمل 1500 عملة ذهبية + توهج الاسم الذهبي في الغرف + وسام كرم خيمتنا الدائم داخل الرسائل.',
      'الأكثر طلباً',
      1500,
      0,
      7.5,
      JSON.stringify(['welcome_highlight', 'golden_name_glow', 'custom_chat_flair']),
      '#D4AF37',
      2,
    ],
    [
      'jod_nukhba_3500',
      'باقة النخبة — 3,500 عملة',
      'رصيد قوي + امتيازات VIP للرسائل العامة والخاصة',
      '3500 عملة مع بريق الفقاعة المخملية + أولوية الرسائل الخاصة + نداء المنشن الملكي داخل المجالس.',
      'امتيازات VIP',
      3500,
      250,
      15.0,
      JSON.stringify(['welcome_highlight', 'golden_name_glow', 'custom_chat_flair', 'vip_bubble_sheen', 'priority_whisper', 'royal_mention_ping']),
      '#9333EA',
      3,
    ],
    [
      'jod_salatin_8000',
      'باقة السلاطين — 8,000 عملة',
      'فخامة السلاطين مع تاج الدردشة وهالة الدخول',
      '8000 عملة + 750 عملة إضافية + تاج السلاطين بالدردشة + هالة دخول الملوك + تعزيز خبرة +20% XP.',
      'قيمة مضاعفة',
      8000,
      750,
      30.0,
      JSON.stringify(['welcome_highlight', 'golden_name_glow', 'custom_chat_flair', 'vip_bubble_sheen', 'priority_whisper', 'royal_mention_ping', 'crown_chat_emblem', 'royal_entry_aura', 'double_xp_aura']),
      '#CA8A04',
      4,
    ],
    [
      'jod_emperor_20000',
      'باقة الإمبراطور — 20,000 عملة',
      'أعلى رصيد عملات مع فتح كافة امتيازات الدردشة الدائمة',
      '20000 عملة + 2500 عملة هدية + تفعيل جميع امتيازات الدردشة الحصرية في خيمتنا مدى الحياة.',
      'VIP ملكي',
      20000,
      2500,
      65.0,
      JSON.stringify(['welcome_highlight', 'golden_name_glow', 'custom_chat_flair', 'vip_bubble_sheen', 'priority_whisper', 'royal_mention_ping', 'crown_chat_emblem', 'royal_entry_aura', 'double_xp_aura']),
      '#059669',
      5,
    ],
  ];
  for (const row of jodPkgSeeds) {
    jodPkgStmt.run(...row);
  }
}
