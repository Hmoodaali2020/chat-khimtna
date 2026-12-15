import { db } from './db.ts';
import { createNotification } from './engine.ts';
import { parsePerksJson } from '../src/constants/chatPerks.ts';

export function getUserChatPerks(userId: number): string[] {
  return (
    db.prepare(`SELECT perk_key FROM UserChatPerks WHERE user_id = ? ORDER BY granted_at ASC`).all(userId) as Array<{
      perk_key: string;
    }>
  ).map((r) => r.perk_key);
}

export function getUsersChatPerksMap(userIds: number[]): Map<number, string[]> {
  const map = new Map<number, string[]>();
  const uniqueIds = Array.from(new Set(userIds.filter((id) => Number.isFinite(id) && id > 0)));
  if (uniqueIds.length === 0) return map;
  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT user_id, perk_key FROM UserChatPerks WHERE user_id IN (${placeholders})`)
    .all(...uniqueIds) as Array<{ user_id: number; perk_key: string }>;
  for (const r of rows) {
    const arr = map.get(r.user_id) || [];
    arr.push(r.perk_key);
    map.set(r.user_id, arr);
  }
  return map;
}

export function grantChatPerks(userId: number, perks: string[], sourceTitle: string): void {
  if (!perks || perks.length === 0) return;
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO UserChatPerks (user_id, perk_key, source_title) VALUES (?, ?, ?)`
  );
  for (const p of perks) {
    if (typeof p === 'string' && p.trim()) {
      stmt.run(userId, p.trim(), sourceTitle);
    }
  }
}

export function fulfillFirstTenPackageForUser(opts: {
  packageId: number;
  userId: number;
  orderId?: number | null;
  chargeCoins?: boolean;
}) {
  const { packageId, userId, orderId = null, chargeCoins = false } = opts;
  return db.transaction(() => {
    const pkg = db
      .prepare(`SELECT * FROM FirstTenPackages WHERE id = ?`)
      .get(packageId) as
      | {
          id: number;
          package_key: string;
          title: string;
          price_jod: number;
          price_coins: number;
          coins_reward: number;
          free_cover_grant: number;
          entry_pack_count: number;
          chat_frame_count: number;
          included_entry_pack_key: string;
          included_chat_frame_key: string;
          profile_tier_grant: string;
          chat_perks_json: string;
          max_purchases: number;
          purchases_count: number;
          is_active: number;
        }
      | undefined;

    if (!pkg || pkg.is_active !== 1) {
      throw new Error('هذه الباقة غير متاحة حالياً');
    }

    const already = db
      .prepare(`SELECT slot_number FROM FirstTenPurchases WHERE package_id = ? AND user_id = ?`)
      .get(pkg.id, userId) as { slot_number: number } | undefined;
    if (already) {
      throw new Error(`لقد حصلت بالفعل على هذه الباقة الحصرية (رقم مقعدك #${already.slot_number})`);
    }

    if (chargeCoins) {
      if (pkg.price_coins <= 0) {
        throw new Error('هذه الباقة متاحة للشراء بالدينار الأردني عبر طلب الشحن');
      }
      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(userId) as
        | { balance: number }
        | undefined;
      if (!wallet || wallet.balance < pkg.price_coins) {
        throw new Error('رصيدك من العملات لا يكفي لشراء هذه الباقة');
      }
    }

    const updateRes = db
      .prepare(
        `UPDATE FirstTenPackages
         SET purchases_count = purchases_count + 1
         WHERE id = ? AND purchases_count < max_purchases AND is_active = 1`
      )
      .run(pkg.id);

    if (updateRes.changes !== 1) {
      throw new Error(`نفدت جميع المقاعد المخصصة لأول ${pkg.max_purchases} مشتركين بالشراء!`);
    }

    const updatedPkg = db
      .prepare(`SELECT purchases_count, max_purchases FROM FirstTenPackages WHERE id = ?`)
      .get(pkg.id) as { purchases_count: number; max_purchases: number };
    const slotNumber = updatedPkg.purchases_count;

    db.prepare(
      `INSERT INTO FirstTenPurchases (package_id, user_id, slot_number, order_id) VALUES (?, ?, ?, ?)`
    ).run(pkg.id, userId, slotNumber, orderId);

    const now = Date.now();
    if (chargeCoins && pkg.price_coins > 0) {
      db.prepare(
        `UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`
      ).run(pkg.price_coins, pkg.price_coins, now, userId);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'first_ten_buy', ?)`
      ).run(userId, -pkg.price_coins, `شراء باقة أوائل المشتركين: ${pkg.title}`);
    }

    // 1. Grant coins reward (e.g., 1500 coins)
    if (pkg.coins_reward > 0) {
      db.prepare(
        `UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`
      ).run(pkg.coins_reward, pkg.coins_reward, now, userId);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'first_ten_reward', ?)`
      ).run(userId, pkg.coins_reward, `هدية ${pkg.title} (المقعد #${slotNumber})`);
    }

    // 2. Profile editing gifts: cover changes + diamond frame + custom photo upload + profile tier
    const prof = db
      .prepare(`SELECT owned_profile_tiers_json, profile_tier, active_entry_pack_key FROM Profiles WHERE user_id = ?`)
      .get(userId) as
      | { owned_profile_tiers_json: string; profile_tier: string; active_entry_pack_key: string }
      | undefined;
    let ownedTiers: string[] = [];
    try {
      ownedTiers = JSON.parse(prof?.owned_profile_tiers_json || '[]');
    } catch {
      ownedTiers = [];
    }
    const tierGrant = pkg.profile_tier_grant || 'royal';
    if (!ownedTiers.includes(tierGrant)) ownedTiers.push(tierGrant);
    if (!ownedTiers.includes('custom_upload')) ownedTiers.push('custom_upload');

    const nextTier = !prof?.profile_tier || prof.profile_tier === 'none' ? tierGrant : prof.profile_tier;
    db.prepare(
      `UPDATE Profiles
       SET free_cover_changes = free_cover_changes + ?,
           has_diamond_frame = 1,
           can_upload_custom_avatar = 1,
           profile_tier = ?,
           owned_profile_tiers_json = ?
       WHERE user_id = ?`
    ).run(Math.max(1, pkg.free_cover_grant || 5), nextTier, JSON.stringify(ownedTiers), userId);

    // 3. Grant Welcome Entry Message Pack(s)
    const entryCount = Math.max(1, pkg.entry_pack_count || 1);
    const grantedEntryPacks: string[] = [];
    const preferredEntry = pkg.included_entry_pack_key
      ? (db
          .prepare(`SELECT pack_key FROM EntryMessagePacks WHERE pack_key = ? AND is_active = 1`)
          .get(pkg.included_entry_pack_key) as { pack_key: string } | undefined)
      : undefined;

    if (preferredEntry) {
      const hasPref = db
        .prepare(`SELECT 1 FROM UserEntryMessagePacks WHERE user_id = ? AND pack_key = ?`)
        .get(userId, preferredEntry.pack_key);
      if (!hasPref) {
        db.prepare(`INSERT OR IGNORE INTO UserEntryMessagePacks (user_id, pack_key) VALUES (?, ?)`).run(
          userId,
          preferredEntry.pack_key
        );
        grantedEntryPacks.push(preferredEntry.pack_key);
      }
    }
    while (grantedEntryPacks.length < entryCount) {
      const nextPack = db
        .prepare(
          `SELECT pack_key FROM EntryMessagePacks
           WHERE is_active = 1 AND pack_key NOT IN (SELECT pack_key FROM UserEntryMessagePacks WHERE user_id = ?)
           ORDER BY sort_order ASC, id ASC LIMIT 1`
        )
        .get(userId) as { pack_key: string } | undefined;
      if (!nextPack) break;
      db.prepare(`INSERT OR IGNORE INTO UserEntryMessagePacks (user_id, pack_key) VALUES (?, ?)`).run(
        userId,
        nextPack.pack_key
      );
      grantedEntryPacks.push(nextPack.pack_key);
    }
    if (grantedEntryPacks.length > 0 && (!prof?.active_entry_pack_key || !prof.active_entry_pack_key.trim())) {
      db.prepare(`UPDATE Profiles SET active_entry_pack_key = ? WHERE user_id = ?`).run(
        grantedEntryPacks[0],
        userId
      );
    }

    // 4. Grant Chat Message Frame(s)
    const frameCount = Math.max(1, pkg.chat_frame_count || 1);
    const grantedFrames: string[] = [];
    const preferredFrame = pkg.included_chat_frame_key
      ? (db
          .prepare(`SELECT frame_key FROM ChatFrames WHERE frame_key = ? AND is_active = 1`)
          .get(pkg.included_chat_frame_key) as { frame_key: string } | undefined)
      : undefined;

    if (preferredFrame) {
      const hasFrame = db
        .prepare(`SELECT 1 FROM UserChatFrames WHERE user_id = ? AND frame_key = ?`)
        .get(userId, preferredFrame.frame_key);
      if (!hasFrame) {
        db.prepare(`INSERT OR IGNORE INTO UserChatFrames (user_id, frame_key) VALUES (?, ?)`).run(
          userId,
          preferredFrame.frame_key
        );
        grantedFrames.push(preferredFrame.frame_key);
      }
    }
    while (grantedFrames.length < frameCount) {
      const nextFrame = db
        .prepare(
          `SELECT frame_key FROM ChatFrames
           WHERE is_active = 1 AND frame_key NOT IN (SELECT frame_key FROM UserChatFrames WHERE user_id = ?)
           ORDER BY sort_order ASC, id ASC LIMIT 1`
        )
        .get(userId) as { frame_key: string } | undefined;
      if (!nextFrame) break;
      db.prepare(`INSERT OR IGNORE INTO UserChatFrames (user_id, frame_key) VALUES (?, ?)`).run(
        userId,
        nextFrame.frame_key
      );
      grantedFrames.push(nextFrame.frame_key);
    }

    // 5. Grant Chat Perks
    const perks = parsePerksJson(pkg.chat_perks_json);
    grantChatPerks(userId, perks, pkg.title);

    createNotification(
      userId,
      'store',
      `🎉 تم تفعيل ${pkg.title} (المقعد #${slotNumber} من ${updatedPkg.max_purchases})`,
      `حصلت على ${pkg.coins_reward} عملة + هدايا تعديل الملف الشخصي + صندوق رسائل ترحيب + إطار رسائل!`,
      'store'
    );

    return {
      slotNumber,
      maxPurchases: updatedPkg.max_purchases,
      coinsGranted: pkg.coins_reward,
      grantedEntryPacks,
      grantedFrames,
      grantedPerks: perks,
    };
  })();
}

export function fulfillJodCoinPackageForUser(opts: { packageId: number; userId: number; orderId?: number | null }) {
  const { packageId, userId } = opts;
  return db.transaction(() => {
    const pkg = db
      .prepare(`SELECT * FROM JodCoinPackages WHERE id = ?`)
      .get(packageId) as
      | {
          id: number;
          title: string;
          coins_amount: number;
          bonus_coins: number;
          price_jod: number;
          chat_perks_json: string;
        }
      | undefined;

    if (!pkg) {
      throw new Error('باقة العملات غير موجودة');
    }

    const totalCoins = Math.max(0, Number(pkg.coins_amount || 0)) + Math.max(0, Number(pkg.bonus_coins || 0));
    const now = Date.now();

    if (totalCoins > 0) {
      db.prepare(
        `UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`
      ).run(totalCoins, totalCoins, now, userId);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'jod_purchase', ?)`
      ).run(userId, totalCoins, `شحن ${pkg.title} (${pkg.price_jod} د.أ)`);
    }

    const perks = parsePerksJson(pkg.chat_perks_json);
    grantChatPerks(userId, perks, pkg.title);

    createNotification(
      userId,
      'store',
      `🪙 تم شحن ${totalCoins.toLocaleString()} عملة لحسابك`,
      `تم اعتماد طلب ${pkg.title} وتفعيل جميع امتيازات الدردشة المرفقة بنجاح!`,
      'store'
    );

    return {
      totalCoins,
      grantedPerks: perks,
    };
  })();
}
