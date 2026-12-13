import { Router } from 'express';
import { db } from '../db.ts';
import { type AuthedRequest, optionalAuth, requireAuth, requireSiteOwner } from '../auth.ts';
import { broadcastAll, getVoiceBroadcastSnapshot, isAuthorizedBroadcaster, stopVoiceBroadcast } from '../ws.ts';
import { createNotification } from '../engine.ts';

const router = Router();

// Public/optional-auth snapshot of live voice broadcast state across the whole site
router.get('/state', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const isOwner = req.authUser?.is_site_owner === 1;
  const snapshot = getVoiceBroadcastSnapshot();
  res.json({
    ...snapshot,
    canBroadcast: Boolean(uid && snapshot.is_enabled === 1 && isAuthorizedBroadcaster(uid, isOwner)),
    isSiteOwner: isOwner,
  });
});

// Site Owner ONLY: Enable or disable the live voice broadcast system globally
router.patch('/settings', requireSiteOwner, (req: AuthedRequest, res) => {
  const { is_enabled } = req.body as { is_enabled?: boolean };
  const enabledVal = is_enabled ? 1 : 0;
  const now = Date.now();
  db.prepare(`UPDATE VoiceBroadcastState SET is_enabled = ?, updated_at = ? WHERE id = 1`).run(enabledVal, now);
  if (enabledVal === 0) {
    stopVoiceBroadcast('تم إيقاف نظام البث الصوتي المباشر من قبل مالك الموقع');
  } else {
    broadcastAll('broadcast:state', getVoiceBroadcastSnapshot());
  }
  res.json({ ok: true, state: getVoiceBroadcastSnapshot() });
});

// Site Owner ONLY: List authorized voice broadcast moderators
router.get('/broadcasters', requireSiteOwner, (_req, res) => {
  const broadcasters = db
    .prepare(
      `SELECT vb.user_id, vb.granted_at, vb.note,
              u.username, COALESCE(u.public_id, u.id) as public_id,
              p.display_name, p.avatar_url,
              gp.display_name as granted_by_name
       FROM VoiceBroadcasters vb
       INNER JOIN Users u ON u.id = vb.user_id
       INNER JOIN Profiles p ON p.user_id = vb.user_id
       LEFT JOIN Profiles gp ON gp.user_id = vb.granted_by
       ORDER BY vb.granted_at DESC`
    )
    .all();
  res.json({ broadcasters });
});

// Site Owner ONLY: Grant a moderator/user permission to host live global voice broadcasts
router.post('/broadcasters', requireSiteOwner, (req: AuthedRequest, res) => {
  const { userId, note } = req.body as { userId?: number; note?: string };
  const tid = Number(userId);
  if (!Number.isSafeInteger(tid) || tid <= 0) {
    res.status(400).json({ error: 'يرجى اختيار عضو أو مشرف صالح' });
    return;
  }
  const exists = db.prepare(`SELECT id, status FROM Users WHERE id = ?`).get(tid) as
    | { id: number; status: string }
    | undefined;
  if (!exists || exists.status === 'banned') {
    res.status(404).json({ error: 'المستخدم غير موجود أو محظور' });
    return;
  }
  db.prepare(
    `INSERT INTO VoiceBroadcasters (user_id, granted_by, granted_at, note)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET granted_by = excluded.granted_by, granted_at = excluded.granted_at, note = excluded.note`
  ).run(tid, req.authUser!.id, Date.now(), typeof note === 'string' ? note.trim().slice(0, 120) : '');

  createNotification(
    tid,
    'system',
    'صلاحية البث الصوتي المباشر 🎙️',
    'منحك مالك الموقع إذن إدارة وتشغيل البث الصوتي المباشر في جميع غرف خيمتنا.',
    'rooms'
  );
  broadcastAll('broadcast:state', getVoiceBroadcastSnapshot());
  res.status(201).json({ ok: true });
});

// Site Owner ONLY: Revoke a user's voice broadcast permission (and force-stop if currently live)
router.delete('/broadcasters/:userId', requireSiteOwner, (req, res) => {
  const tid = Number(req.params.userId);
  if (!Number.isSafeInteger(tid) || tid <= 0) {
    res.status(400).json({ error: 'معرّف غير صالح' });
    return;
  }
  db.prepare(`DELETE FROM VoiceBroadcasters WHERE user_id = ?`).run(tid);
  const snap = getVoiceBroadcastSnapshot();
  if (snap.is_live === 1 && snap.broadcaster_user_id === tid) {
    stopVoiceBroadcast('تم سحب صلاحية البث الصوتي المباشر من المذيع');
  } else {
    broadcastAll('broadcast:state', getVoiceBroadcastSnapshot());
  }
  res.json({ ok: true });
});

// Start a global live voice broadcast (Site Owner OR authorized VoiceBroadcaster)
router.post('/start', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const isOwner = req.authUser!.is_site_owner === 1;
  const current = getVoiceBroadcastSnapshot();

  if (current.is_enabled !== 1 && !isOwner) {
    res.status(403).json({ error: 'نظام البث الصوتي المباشر متوقف حالياً من قبل مالك الموقع' });
    return;
  }
  if (!isAuthorizedBroadcaster(uid, isOwner)) {
    res.status(403).json({ error: 'لا تملك إذن البث الصوتي المباشر — يتطلب تفويض مالك الموقع' });
    return;
  }
  if (current.is_live === 1 && current.broadcaster_user_id && current.broadcaster_user_id !== uid && !isOwner) {
    res.status(409).json({ error: `يوجد بث صوتي مباشر نشط حالياً بواسطة ${current.broadcaster_name || 'مشرف آخر'}` });
    return;
  }

  const { title, mimeType } = req.body as { title?: string; mimeType?: string };
  const cleanTitle = (typeof title === 'string' ? title.trim() : '').slice(0, 80) || 'بث صوتي مباشر في خيمتنا';
  const allowedMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  const safeMime = typeof mimeType === 'string' && allowedMimes.includes(mimeType) ? mimeType : 'audio/webm;codecs=opus';
  const now = Date.now();

  db.prepare(
    `UPDATE VoiceBroadcastState
     SET is_enabled = 1, is_live = 1, broadcaster_user_id = ?, title = ?, mime_type = ?, started_at = ?, updated_at = ?
     WHERE id = 1`
  ).run(uid, cleanTitle, safeMime, now, now);

  const nextSnap = getVoiceBroadcastSnapshot();
  broadcastAll('broadcast:state', nextSnap);
  res.json({ ok: true, state: nextSnap });
});

// Stop active live voice broadcast (Active broadcaster OR Site Owner)
router.post('/stop', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const isOwner = req.authUser!.is_site_owner === 1;
  const current = getVoiceBroadcastSnapshot();
  if (current.is_live === 1 && current.broadcaster_user_id !== uid && !isOwner) {
    res.status(403).json({ error: 'يمكن للمذيع الحالي أو مالك الموقع فقط إيقاف البث' });
    return;
  }
  stopVoiceBroadcast('انتهى البث الصوتي المباشر');
  res.json({ ok: true, state: getVoiceBroadcastSnapshot() });
});

export default router;
