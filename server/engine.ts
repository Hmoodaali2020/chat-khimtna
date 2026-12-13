import { db } from './db.ts';
import { broadcastAll, broadcastRoom, emitRoomSystemMessage, sendToUser } from './ws.ts';

export function getPeriodKey(frequency: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  if (frequency === 'daily') return `${y}-${m}-${d}`;
  if (frequency === 'weekly') {
    const startOfYear = new Date(Date.UTC(y, 0, 1));
    const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
    const week = String(Math.ceil((diffDays + startOfYear.getUTCDay() + 1) / 7)).padStart(2, '0');
    return `${y}-W${week}`;
  }
  if (frequency === 'monthly') return `${y}-${m}`;
  return 'permanent';
}

export function createNotification(
  userId: number,
  type: string,
  title: string,
  body: string,
  linkPage = '',
  refId: number | null = null
): void {
  const info = db
    .prepare(
      `INSERT INTO Notifications (user_id, type, title, body, link_page, ref_id) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(userId, type, title, body, linkPage, refId);
  sendToUser(userId, 'notification:new', {
    id: Number(info.lastInsertRowid),
    type,
    title,
    body,
    link_page: linkPage,
    ref_id: refId,
    is_read: 0,
    created_at: Date.now(),
  });
}

export function addXpAndCheckLevel(userId: number, xpDelta: number): void {
  if (xpDelta <= 0) return;

  // Check active subscription XP multiplier
  const now = Date.now();
  const sub = db
    .prepare(
      `SELECT s.tier_key FROM UserSubscriptions us
       INNER JOIN Subscriptions s ON s.id = us.subscription_id
       WHERE us.user_id = ? AND us.status = 'active' AND us.ends_at > ?
       ORDER BY s.price_coins DESC LIMIT 1`
    )
    .get(userId, now) as { tier_key: string } | undefined;

  let multiplier = 1;
  if (sub?.tier_key === 'plus') multiplier = 1.15;
  else if (sub?.tier_key === 'gold') multiplier = 1.3;
  else if (sub?.tier_key === 'vip') multiplier = 1.5;
  else if (sub?.tier_key === 'elite') multiplier = 1.75;
  else if (sub?.tier_key === 'emperor') multiplier = 2.0;

  const actualXp = Math.round(xpDelta * multiplier);
  const today = new Date().toISOString().slice(0, 10);

  db.prepare(`INSERT OR IGNORE INTO UserExperience (user_id, xp, current_level_id) VALUES (?, 0, 1)`).run(userId);
  const exp = db.prepare(`SELECT * FROM UserExperience WHERE user_id = ?`).get(userId) as {
    xp: number;
    current_level_id: number;
    daily_xp_date: string;
    daily_xp_earned: number;
  };

  const dailyCapRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'daily_xp_cap'`).get() as
    | { value: string }
    | undefined;
  const dailyCap = Number(dailyCapRow?.value || 1500);
  const currentDailyEarned = exp.daily_xp_date === today ? exp.daily_xp_earned : 0;
  const allowedXp = Math.max(0, Math.min(actualXp, dailyCap - currentDailyEarned));
  if (allowedXp <= 0) return;

  const newXp = exp.xp + allowedXp;
  const userRow = db.prepare(`SELECT total_stay_seconds FROM Users WHERE id = ?`).get(userId) as {
    total_stay_seconds: number;
  };
  const msgCountRow = db
    .prepare(`SELECT COUNT(*) as c FROM Messages WHERE user_id = ? AND is_deleted = 0`)
    .get(userId) as { c: number };
  const stayMinutes = Math.floor((userRow?.total_stay_seconds || 0) / 60);
  const msgCount = msgCountRow?.c || 0;

  const eligibleLevel = db
    .prepare(
      `SELECT * FROM Levels
       WHERE min_xp <= ? AND min_stay_minutes <= ? AND min_messages <= ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(newXp, stayMinutes, msgCount) as { id: number; name: string; stage_name: string; color: string } | undefined;

  const nextLevelId = eligibleLevel ? eligibleLevel.id : exp.current_level_id;
  db.prepare(
    `UPDATE UserExperience SET xp = ?, current_level_id = ?, daily_xp_date = ?, daily_xp_earned = ? WHERE user_id = ?`
  ).run(newXp, nextLevelId, today, currentDailyEarned + allowedXp, userId);

  if (eligibleLevel && eligibleLevel.id > exp.current_level_id) {
    createNotification(
      userId,
      'level_up',
      'ترقية مستوى جديدة!',
      `تهانينا! ارتقيت إلى ${eligibleLevel.name}`,
      'levels',
      eligibleLevel.id
    );
    sendToUser(userId, 'level:up', eligibleLevel);
  }
}

export function advanceTaskProgress(userId: number, actionType: string, delta = 1): void {
  const tasks = db
    .prepare(`SELECT * FROM Tasks WHERE is_active = 1 AND action_type = ?`)
    .all(actionType) as Array<{
    id: number;
    title: string;
    frequency: string;
    target_count: number;
    reward_coins: number;
    reward_xp: number;
  }>;

  const now = Date.now();
  for (const t of tasks) {
    const periodKey = getPeriodKey(t.frequency);
    db.prepare(
      `INSERT OR IGNORE INTO UserTasks (user_id, task_id, period_key, progress) VALUES (?, ?, ?, 0)`
    ).run(userId, t.id, periodKey);
    const ut = db
      .prepare(`SELECT * FROM UserTasks WHERE user_id = ? AND task_id = ? AND period_key = ?`)
      .get(userId, t.id, periodKey) as { id: number; progress: number; completed_at: number | null };

    if (!ut.completed_at) {
      const nextProg = Math.min(t.target_count, ut.progress + delta);
      const completedAt = nextProg >= t.target_count ? now : null;
      db.prepare(`UPDATE UserTasks SET progress = ?, completed_at = ? WHERE id = ?`).run(nextProg, completedAt, ut.id);
      if (completedAt) {
        createNotification(
          userId,
          'task_ready',
          'مهمة مكتملة!',
          `أتممت مهمة "${t.title}" — يمكنك استلام مكافأتك الآن.`,
          'tasks',
          t.id
        );
      }
    }
  }
}

export function evaluateBadges(userId: number): void {
  const user = db.prepare(`SELECT total_stay_seconds FROM Users WHERE id = ?`).get(userId) as
    | { total_stay_seconds: number }
    | undefined;
  if (!user) return;

  const stats: Record<string, number> = {
    login: 1,
    stay_minutes: Math.floor(user.total_stay_seconds / 60),
    messages: (db.prepare(`SELECT COUNT(*) as c FROM Messages WHERE user_id = ? AND is_deleted = 0`).get(userId) as { c: number }).c,
    friends: (db.prepare(`SELECT COUNT(*) as c FROM Friends WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'`).get(userId, userId) as { c: number }).c,
    rooms_joined: (db.prepare(`SELECT COUNT(*) as c FROM RoomMembers WHERE user_id = ?`).get(userId) as { c: number }).c,
    tasks_completed: (db.prepare(`SELECT COUNT(*) as c FROM UserTasks WHERE user_id = ? AND completed_at IS NOT NULL`).get(userId) as { c: number }).c,
    gifts_sent: (db.prepare(`SELECT COUNT(*) as c FROM GiftTransactions WHERE sender_id = ?`).get(userId) as { c: number }).c,
    gifts_received: (db.prepare(`SELECT COUNT(*) as c FROM GiftTransactions WHERE receiver_id = ?`).get(userId) as { c: number }).c,
    coins_spent: (db.prepare(`SELECT total_spent FROM Wallets WHERE user_id = ?`).get(userId) as { total_spent: number } | undefined)?.total_spent || 0,
    comp_joins: (db.prepare(`SELECT COUNT(*) as c FROM CompetitionParticipants WHERE user_id = ?`).get(userId) as { c: number }).c,
    comp_wins: (db.prepare(`SELECT COUNT(*) as c FROM CompetitionResults WHERE user_id = ? AND rank = 1`).get(userId) as { c: number }).c,
    level_stage: (db.prepare(`SELECT l.stage_index FROM UserExperience ue INNER JOIN Levels l ON l.id = ue.current_level_id WHERE ue.user_id = ?`).get(userId) as { stage_index: number } | undefined)?.stage_index || 1,
    badges_count: (db.prepare(`SELECT COUNT(*) as c FROM UserBadges WHERE user_id = ?`).get(userId) as { c: number }).c,
    radio_visits: (db.prepare(`SELECT COUNT(*) as c FROM ActivityLogs WHERE user_id = ? AND action = 'radio_visit'`).get(userId) as { c: number }).c,
  };

  const candidates = db
    .prepare(
      `SELECT b.* FROM Badges b
       WHERE b.condition_type != 'manual'
       AND b.id NOT IN (SELECT badge_id FROM UserBadges WHERE user_id = ?)`
    )
    .all(userId) as Array<{
    id: number;
    name: string;
    description: string;
    rarity: string;
    icon: string;
    points: number;
    condition_type: string;
    condition_value: number;
  }>;

  for (const b of candidates) {
    const val = stats[b.condition_type] ?? 0;
    if (val >= b.condition_value && b.condition_value > 0) {
      const res = db
        .prepare(`INSERT OR IGNORE INTO UserBadges (user_id, badge_id) VALUES (?, ?)`)
        .run(userId, b.id);
      if (res.changes > 0) {
        addXpAndCheckLevel(userId, b.points);
        createNotification(
          userId,
          'badge_unlocked',
          'وسام جديد!',
          `حصلت على وسام "${b.name}" (${b.points} نقطة خبرة)`,
          'badges',
          b.id
        );
        sendToUser(userId, 'badge:unlocked', b);
      }
    }
  }
}

export function recordHeartbeat(userId: number, activeTabVisible: boolean): { creditedSeconds: number; xpAdded: number } {
  const now = Date.now();
  db.prepare(`INSERT OR IGNORE INTO UserExperience (user_id, xp, current_level_id, last_heartbeat_at) VALUES (?, 0, 1, 0)`).run(userId);
  const exp = db.prepare(`SELECT last_heartbeat_at FROM UserExperience WHERE user_id = ?`).get(userId) as {
    last_heartbeat_at: number;
  };

  const elapsedMs = now - (exp.last_heartbeat_at || 0);
  // Anti-cheat: require at least 25s between heartbeats, cap credit to 60s, ignore hidden/idle tabs
  if (!activeTabVisible || elapsedMs < 25000) {
    db.prepare(`UPDATE Users SET last_active_at = ? WHERE id = ?`).run(now, userId);
    return { creditedSeconds: 0, xpAdded: 0 };
  }

  const creditedSeconds = Math.min(60, Math.floor(elapsedMs / 1000));
  db.prepare(`UPDATE Users SET total_stay_seconds = total_stay_seconds + ?, last_active_at = ? WHERE id = ?`).run(
    creditedSeconds,
    now,
    userId
  );
  db.prepare(`UPDATE UserExperience SET last_heartbeat_at = ? WHERE user_id = ?`).run(now, userId);

  const xpAdded = Math.max(2, Math.floor(creditedSeconds / 15));
  addXpAndCheckLevel(userId, xpAdded);
  if (creditedSeconds >= 45) {
    advanceTaskProgress(userId, 'stay_minutes', 1);
  }
  evaluateBadges(userId);
  return { creditedSeconds, xpAdded };
}

export function executeAtomicGiftSend(params: {
  senderId: number;
  receiverId: number;
  giftId: number;
  roomId: number | null;
  quantity?: number;
  idempotencyKey: string;
}) {
  const { senderId, receiverId, giftId, roomId, idempotencyKey } = params;
  const quantity = Math.max(1, Math.min(99, Math.floor(Number(params.quantity) || 1)));
  if (senderId === receiverId) {
    throw new Error('لا يمكنك إرسال هدية إلى نفسك');
  }

  const tx = db.transaction(() => {
    // Idempotency guard against network retries / double-clicks
    const existing = db
      .prepare(`SELECT * FROM GiftTransactions WHERE idempotency_key = ?`)
      .get(idempotencyKey);
    if (existing) {
      return { duplicate: true, transaction: existing };
    }

    const gift = db.prepare(`SELECT * FROM Gifts WHERE id = ? AND is_active = 1`).get(giftId) as
      | { id: number; name: string; price: number; icon: string; rarity: string; effect_type: string }
      | undefined;
    if (!gift) throw new Error('الهدية غير متوفرة');

    const receiver = db.prepare(`SELECT id, username FROM Users WHERE id = ?`).get(receiverId) as
      | { id: number; username: string }
      | undefined;
    if (!receiver) throw new Error('المستخدم المستقبل غير موجود');

    db.prepare(`INSERT OR IGNORE INTO Wallets (user_id, balance) VALUES (?, 0)`).run(senderId);
    db.prepare(`INSERT OR IGNORE INTO Wallets (user_id, balance) VALUES (?, 0)`).run(receiverId);

    const totalPrice = gift.price * quantity;
    const senderWallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(senderId) as { balance: number };
    if (senderWallet.balance < totalPrice) {
      throw new Error(`رصيدك غير كافٍ لإرسال ${quantity} × ${gift.name} (المطلوب ${totalPrice} عملة)`);
    }

    const pctRow = db.prepare(`SELECT value FROM SiteSettings WHERE key = 'gift_receiver_percent'`).get() as
      | { value: string }
      | undefined;
    const rawPct = Number(pctRow?.value);
    const receiverPercent = Number.isFinite(rawPct) ? Math.max(0, Math.min(95, rawPct)) : 5;
    const receiverShare = Math.floor((totalPrice * receiverPercent) / 100);
    const platformShare = totalPrice - receiverShare;
    const now = Date.now();

    db.prepare(
      `UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`
    ).run(totalPrice, totalPrice, now, senderId);

    db.prepare(
      `UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`
    ).run(receiverShare, receiverShare, now, receiverId);

    db.prepare(
      `UPDATE PlatformWallet SET balance = balance + ?, total_commission = total_commission + ?, updated_at = ? WHERE id = 1`
    ).run(platformShare, platformShare, now);

    const gtxInfo = db
      .prepare(
        `INSERT INTO GiftTransactions (idempotency_key, sender_id, receiver_id, gift_id, room_id, quantity, total_price, receiver_share, platform_share)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(idempotencyKey, senderId, receiverId, gift.id, roomId, quantity, totalPrice, receiverShare, platformShare);
    const gtxId = Number(gtxInfo.lastInsertRowid);

    const qtySuffix = quantity > 1 ? ` × ${quantity}` : '';
    db.prepare(
      `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'gift_send', ?, ?)`
    ).run(senderId, -totalPrice, `إرسال هدية: ${gift.name}${qtySuffix}`, gtxId);

    db.prepare(
      `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'gift_receive', ?, ?)`
    ).run(receiverId, receiverShare, `استلام هدية: ${gift.name}${qtySuffix} (حصة ${receiverPercent}%)`, gtxId);

    const senderProfile = db
      .prepare(`SELECT p.display_name, u.username FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`)
      .get(senderId) as { display_name: string; username: string };
    const receiverProfile = db
      .prepare(`SELECT p.display_name, u.username FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`)
      .get(receiverId) as { display_name: string; username: string };

    const giftMetaObj = {
      giftId: gift.id,
      name: gift.name,
      icon: gift.icon,
      rarity: gift.rarity,
      price: gift.price,
      quantity,
      totalPrice,
      receiverShare,
      senderName: senderProfile.display_name,
      receiverName: receiverProfile.display_name,
    };
    const giftMetaJson = JSON.stringify(giftMetaObj);

    if (roomId) {
      const sysMsg = `أهدى ${senderProfile.display_name} (${gift.icon} ${gift.name}${qtySuffix}) إلى ${receiverProfile.display_name} (+${receiverShare} عملة)`;
      const msgInfo = db
        .prepare(`INSERT INTO Messages (room_id, user_id, content, message_type, gift_meta_json) VALUES (?, NULL, ?, 'gift', ?)`)
        .run(roomId, sysMsg, giftMetaJson);
      broadcastRoom(roomId, 'message:new', {
        id: Number(msgInfo.lastInsertRowid),
        room_id: roomId,
        user_id: null,
        content: sysMsg,
        message_type: 'gift',
        gift_meta_json: giftMetaJson,
        created_at: now,
        gift,
        quantity,
        totalPrice,
        sender: senderProfile,
        receiver: receiverProfile,
      });
    }

    return {
      duplicate: false,
      gift,
      quantity,
      totalPrice,
      receiverShare,
      platformShare,
      senderName: senderProfile.display_name,
      receiverName: receiverProfile.display_name,
      transactionId: gtxId,
    };
  });

  const result = tx();
  if (!result.duplicate && 'gift' in result && result.gift) {
    const qty = result.quantity || 1;
    const tot = result.totalPrice || result.gift.price;
    addXpAndCheckLevel(senderId, Math.max(10, Math.floor(tot / 5)));
    addXpAndCheckLevel(receiverId, Math.max(5, Math.floor(tot / 10)));
    advanceTaskProgress(senderId, 'gift_send', qty);
    advanceTaskProgress(receiverId, 'gift_receive', qty);
    evaluateBadges(senderId);
    evaluateBadges(receiverId);

    const qtyLabel = qty > 1 ? ` × ${qty}` : '';
    const pctLabel =
      tot > 0 ? Math.round((result.receiverShare / tot) * 100) : 5;
    createNotification(
      receiverId,
      'gift_received',
      'هدية جديدة!',
      `أرسل لك ${result.senderName} هدية ${result.gift.icon} ${result.gift.name}${qtyLabel} وحصلت على ${result.receiverShare} عملة (${pctLabel}%).`,
      'gifts',
      result.transactionId
    );
    sendToUser(receiverId, 'gift:received', result);
    if (roomId) {
      broadcastRoom(roomId, 'gift:celebration', result);
    }
  }
  return result;
}

// Server-Side Synchronized Radio Engine (runs independently of admin browser)
let radioTickTimer: NodeJS.Timeout | null = null;

export function getSynchronizedRadioSnapshot() {
  const state = db.prepare(`SELECT * FROM RadioState WHERE id = 1`).get() as
    | {
        current_track_id: number | null;
        current_playlist_id: number | null;
        is_playing: number;
        started_at_ms: number;
        pause_offset_sec: number;
        volume: number;
        is_shuffle: number;
        repeat_mode: string;
      }
    | undefined;

  const tracks = db.prepare(`SELECT * FROM RadioTracks ORDER BY sort_order ASC, id ASC`).all() as Array<{
    id: number;
    title: string;
    artist: string;
    filename: string;
    file_path: string;
    mime_type: string;
    duration_seconds: number;
    cover_url: string;
  }>;

  let currentTrack = tracks.find((t) => t.id === state?.current_track_id) || tracks[0] || null;
  let positionSec = state?.pause_offset_sec || 0;
  const nowMs = Date.now();

  if (state?.is_playing === 1 && currentTrack && tracks.length > 0) {
    let elapsed = Math.max(0, (nowMs - state.started_at_ms) / 1000);
    const dur = Math.max(1, currentTrack.duration_seconds || 1);
    if (elapsed >= dur) {
      if (state.repeat_mode === 'one') {
        elapsed = elapsed % dur;
        const syncedStart = nowMs - Math.floor(elapsed * 1000);
        db.prepare(`UPDATE RadioState SET started_at_ms = ?, updated_at = ? WHERE id = 1`).run(syncedStart, nowMs);
      } else {
        // Carry leftover elapsed cleanly forward across tracks so playback never stalls or jumps back to 0:00
        let idx = Math.max(0, tracks.findIndex((t) => t.id === currentTrack!.id));
        let remaining = elapsed;
        let safety = 0;
        while (remaining >= Math.max(1, tracks[idx].duration_seconds || 1) && safety < tracks.length * 4) {
          remaining -= Math.max(1, tracks[idx].duration_seconds || 1);
          idx = (idx + 1) % tracks.length;
          safety++;
        }
        currentTrack = tracks[idx];
        elapsed = remaining % Math.max(1, currentTrack.duration_seconds || 1);
        const syncedStart = nowMs - Math.floor(elapsed * 1000);
        db.prepare(
          `UPDATE RadioState SET current_track_id = ?, started_at_ms = ?, pause_offset_sec = 0, updated_at = ? WHERE id = 1`
        ).run(currentTrack.id, syncedStart, nowMs);
      }
    }
    positionSec = Math.max(0, Math.min(Math.max(1, currentTrack.duration_seconds), elapsed));
  }

  return {
    state: state
      ? { ...state, current_track_id: currentTrack?.id ?? state.current_track_id }
      : {
          current_track_id: currentTrack?.id || null,
          current_playlist_id: null,
          is_playing: 0,
          started_at_ms: nowMs,
          pause_offset_sec: 0,
          volume: 0.8,
          is_shuffle: 0,
          repeat_mode: 'all',
        },
    currentTrack,
    positionSec,
    serverNowMs: nowMs,
    tracks,
  };
}

export function advanceRadioTrack(direction: 1 | -1 = 1): void {
  const snapshot = getSynchronizedRadioSnapshot();
  const tracks = snapshot.tracks;
  if (tracks.length === 0) return;

  const currentIdx = tracks.findIndex((t) => t.id === snapshot.currentTrack?.id);
  let nextTrack = tracks[0];

  if (snapshot.state.repeat_mode === 'one' && direction === 1 && snapshot.currentTrack) {
    nextTrack = snapshot.currentTrack;
  } else if (snapshot.state.is_shuffle === 1 && tracks.length > 1) {
    const candidates = tracks.filter((t) => t.id !== snapshot.currentTrack?.id);
    nextTrack = candidates[Math.floor(Math.random() * candidates.length)];
  } else {
    const nextIdx = (currentIdx + direction + tracks.length) % tracks.length;
    nextTrack = tracks[nextIdx];
  }

  const now = Date.now();
  db.prepare(
    `UPDATE RadioState SET current_track_id = ?, is_playing = 1, started_at_ms = ?, pause_offset_sec = 0, updated_at = ? WHERE id = 1`
  ).run(nextTrack.id, now, now);
  broadcastAll('radio:state', getSynchronizedRadioSnapshot());
}

const AUTO_COMP_QUESTIONS = [
  { q: 'ما الاسم التقليدي لبيت الشعر العربي الأصيل المصنوع من وبر الإبل؟', options: ['الديوان', 'بيت الشعر', 'المشراق', 'الرواق'], answer: 1 },
  { q: 'ما المادة العطرية الأساسية التي تُضاف تقليدياً مع القهوة العربية؟', options: ['الهيل', 'الكمون', 'القرنفل فقط', 'السكر'], answer: 0 },
  { q: 'أي نجم يُستبشر بطلوعه باعتدال الأجواء في الجزيرة العربية؟', options: ['زحل', 'سهيل', 'المريخ', 'عطارد'], answer: 1 },
  { q: 'ما اسم الإناء التراثي الذي تُصب منه القهوة العربية؟', options: ['الدلة', 'المبخرة', 'المحماس', 'النجر'], answer: 0 },
  { q: 'كم عدد مراحل النجوم الأساسية في مستويات منصة خيمتنا؟', options: ['5 مراحل', '7 مراحل', '9 مراحل', '3 مراحل'], answer: 1 },
  { q: 'ما جمع كلمة «فنجان» في اللغة العربية؟', options: ['فناجن', 'فناجين', 'فنجانات', 'فنجون'], answer: 1 },
  { q: 'أي طائر يُعد رمز الصيد والفروسية في تراث البادية؟', options: ['الصقر', 'الحمام', 'البلبل', 'الكروان'], answer: 0 },
  { q: 'ما المقصود بالسدو في التراث العربي؟', options: ['نوع من السيوف', 'نسيج تقليدي بزخارف هندسية', 'إناء نحاسي', 'لون من الشعر'], answer: 1 },
];

let schedulerTickCount = 0;

export function startRadioScheduler(): void {
  if (radioTickTimer) return;
  radioTickTimer = setInterval(() => {
    try {
      schedulerTickCount++;
      const now = Date.now();
      // 1. Check RadioSchedules for any due scheduled playback
      const due = db
        .prepare(
          `SELECT * FROM RadioSchedules WHERE status = 'scheduled' AND scheduled_start <= ? ORDER BY scheduled_start ASC LIMIT 1`
        )
        .get(now) as
        | { id: number; track_id: number | null; playlist_id: number | null }
        | undefined;

      if (due) {
        let targetTrackId = due.track_id;
        if (!targetTrackId && due.playlist_id) {
          const pt = db
            .prepare(`SELECT track_id FROM PlaylistTracks WHERE playlist_id = ? ORDER BY sort_order ASC LIMIT 1`)
            .get(due.playlist_id) as { track_id: number } | undefined;
          targetTrackId = pt?.track_id || null;
        }
        if (targetTrackId) {
          db.prepare(
            `UPDATE RadioState SET current_track_id = ?, current_playlist_id = COALESCE(?, current_playlist_id), is_playing = 1, started_at_ms = ?, pause_offset_sec = 0, updated_at = ? WHERE id = 1`
          ).run(targetTrackId, due.playlist_id, now, now);
          db.prepare(`UPDATE RadioSchedules SET status = 'played' WHERE id = ?`).run(due.id);
          broadcastAll('radio:state', getSynchronizedRadioSnapshot());
          return;
        }
      }

      // 2. Check if current playing track finished
      const snap = getSynchronizedRadioSnapshot();
      if (snap.state.is_playing === 1 && snap.currentTrack) {
        const elapsed = (now - snap.state.started_at_ms) / 1000;
        if (elapsed >= Math.max(1, snap.currentTrack.duration_seconds)) {
          if (snap.state.repeat_mode === 'none' && snap.tracks.length <= 1) {
            db.prepare(`UPDATE RadioState SET is_playing = 0, pause_offset_sec = 0, updated_at = ? WHERE id = 1`).run(now);
            broadcastAll('radio:state', getSynchronizedRadioSnapshot());
          } else {
            advanceRadioTrack(1);
          }
        }
      }

      // 3. Check scheduled competitions whose start_at has arrived
      const dueComps = db
        .prepare(
          `SELECT id, title, room_id, start_at, end_at, reward_coins, questions_json, winning_question
           FROM Competitions
           WHERE status = 'active' AND scheduled_start_notified = 0 AND start_at <= ? AND end_at > ?`
        )
        .all(now, now) as Array<{
        id: number;
        title: string;
        room_id: number | null;
        start_at: number;
        end_at: number;
        reward_coins: number;
        questions_json: string;
        winning_question: string;
      }>;

      for (const comp of dueComps) {
        db.prepare(`UPDATE Competitions SET scheduled_start_notified = 1 WHERE id = ?`).run(comp.id);
        let qPreview = comp.winning_question || '';
        if (!qPreview) {
          try {
            const qs = JSON.parse(comp.questions_json || '[]') as Array<{ q?: string }>;
            qPreview = qs[0]?.q || '';
          } catch {
            qPreview = '';
          }
        }
        const msgText = `🔔 حان موعد المسابقة! بدأت الآن مسابقة "${comp.title}"${qPreview ? ` · السؤال: ${qPreview}` : ''} · الجائزة: ${comp.reward_coins} عملة`;
        if (comp.room_id) {
          emitRoomSystemMessage(comp.room_id, msgText, 'competition_started');
        } else {
          const publicRooms = db.prepare(`SELECT id FROM Rooms WHERE is_private = 0 ORDER BY id ASC LIMIT 5`).all() as Array<{
            id: number;
          }>;
          for (const r of publicRooms) {
            emitRoomSystemMessage(r.id, msgText, 'competition_started');
          }
        }
        broadcastAll('competition:started', {
          id: comp.id,
          title: comp.title,
          room_id: comp.room_id,
          question: qPreview,
          reward_coins: comp.reward_coins,
          start_at: comp.start_at,
          end_at: comp.end_at,
        });
        broadcastAll('competition:updated', { competitionId: comp.id });
      }

      // 4. Automatic Daily Challenge Scheduler (every 15 seconds)
      if (schedulerTickCount % 15 === 0) {
        const autoEnabled = (
          db.prepare(`SELECT value FROM SiteSettings WHERE key = 'auto_competitions_enabled'`).get() as
            | { value: string }
            | undefined
        )?.value;
        if (autoEnabled === 'true') {
          const activeAuto = db
            .prepare(`SELECT id FROM Competitions WHERE type = 'تحدي تلقائي' AND status = 'active' AND end_at > ? LIMIT 1`)
            .get(now) as { id: number } | undefined;
          const recentAuto = db
            .prepare(`SELECT id FROM Competitions WHERE type = 'تحدي تلقائي' AND start_at > ? LIMIT 1`)
            .get(now - 6 * 3600000) as { id: number } | undefined;

          if (!activeAuto && !recentAuto) {
            const maxPrizeRaw = (
              db.prepare(`SELECT value FROM SiteSettings WHERE key = 'auto_competition_max_prize'`).get() as
                | { value: string }
                | undefined
            )?.value;
            const maxPrize = Math.max(20, Number(maxPrizeRaw) || 500);
            const prizeCoins = Math.min(maxPrize, Math.max(50, Math.round(maxPrize * 0.5)));
            const picked = AUTO_COMP_QUESTIONS[Math.floor(Math.random() * AUTO_COMP_QUESTIONS.length)];
            const questionsPayload = JSON.stringify([{ id: 1, ...picked }]);
            const endAt = now + 4 * 3600000;
            const compTitle = 'تحدي اليوم التلقائي';

            const info = db
              .prepare(
                `INSERT INTO Competitions (title, description, type, room_id, start_at, end_at, max_participants, time_per_question_sec, reward_coins, reward_xp, reward_title, status, questions_json, winning_question, scheduled_start_notified, announce_in_rooms)
                 VALUES (?, ?, 'تحدي تلقائي', NULL, ?, ?, 200, 25, ?, 180, 'بطل التحدي التلقائي', 'active', ?, ?, 1, 1)`
              )
              .run(
                compTitle,
                'مسابقة تلقائية فورية من نظام خيمتنا — أجب عن سؤال التحدي وادخل السحب على الجائزة!',
                now,
                endAt,
                prizeCoins,
                questionsPayload,
                picked.q
              );
            const newId = Number(info.lastInsertRowid);
            const rooms = db.prepare(`SELECT id FROM Rooms WHERE is_private = 0 ORDER BY id ASC LIMIT 3`).all() as Array<{ id: number }>;
            const msgText = `✨ بدأ تحدي اليوم التلقائي الآن! السؤال: ${picked.q} · الجائزة: ${prizeCoins} عملة`;
            for (const r of rooms) {
              emitRoomSystemMessage(r.id, msgText, 'competition_started');
            }
            broadcastAll('competition:started', {
              id: newId,
              title: compTitle,
              room_id: null,
              question: picked.q,
              reward_coins: prizeCoins,
              start_at: now,
              end_at: endAt,
            });
            broadcastAll('competition:updated', { competitionId: newId });
          }
        }
      }
    } catch {
      // keep scheduler alive
    }
  }, 1000);
}
