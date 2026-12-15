import { Router, type RequestHandler } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, audioUploadsDir } from '../db.ts';
import { fulfillFirstTenPackageForUser, getUserChatPerks } from '../storeBundles.ts';
import { CHAT_PERKS_CATALOG, parsePerksJson } from '../../src/constants/chatPerks.ts';
import {
  COUNTRY_FLAGS,
  SEASONAL_OCCASIONS,
  getActiveSeasonalOccasions,
  getFlagByCode,
  isFlagFreeToday,
} from '../seasonal.ts';
import {
  type AuthedRequest,
  getRadioModeratorPermissions,
  hasPermission,
  hasRadioPermission,
  optionalAuth,
  RADIO_MOD_PERMISSIONS,
  requireAuth,
  requireRadioPermission,
  requireSiteOwner,
} from '../auth.ts';
import { optimizeRadioTrackFile, probeAudioDuration, restoreTrackFileFromDb, saveRawTrackBlobToDb } from '../audioOptimizer.ts';
import {
  generateRadioPromoTrack,
  OFFICIAL_KHEIMTNA_PROMO_SCRIPT,
  PROMO_STYLE_PRESETS,
  type PromoVoiceName,
} from '../radioPromo.ts';
import { ensureCuratedKheimtnaTracks } from '../radioCatalogCurated.ts';
import {
  addXpAndCheckLevel,
  advanceRadioTrack,
  advanceTaskProgress,
  createNotification,
  evaluateBadges,
  executeAtomicGiftSend,
  getPeriodKey,
  getSynchronizedRadioSnapshot,
} from '../engine.ts';
import { broadcastAll, sendToUser } from '../ws.ts';

const router = Router();

const ALLOWED_AUDIO_EXTS = new Set([
  '.mp3',
  '.m4a',
  '.aac',
  '.wav',
  '.ogg',
  '.opus',
  '.webm',
  '.flac',
  '.amr',
  '.3gp',
  '.mp4',
  '.wma',
  '.mpeg',
  '.mpga',
]);

function inferAudioExt(originalname: string, mimetype: string): string {
  const ext = path.extname(originalname || '').toLowerCase();
  if (ALLOWED_AUDIO_EXTS.has(ext)) return ext;
  const mt = (mimetype || '').toLowerCase();
  if (mt.includes('mp4') || mt.includes('m4a')) return '.m4a';
  if (mt.includes('aac')) return '.aac';
  if (mt.includes('wav')) return '.wav';
  if (mt.includes('ogg')) return '.ogg';
  if (mt.includes('opus')) return '.opus';
  if (mt.includes('webm')) return '.webm';
  if (mt.includes('flac')) return '.flac';
  if (mt.includes('amr')) return '.amr';
  return '.mp3';
}

const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(audioUploadsDir, { recursive: true });
      cb(null, audioUploadsDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = inferAudioExt(file.originalname, file.mimetype);
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 60 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mt = (file.mimetype || '').toLowerCase();
    const ok =
      ALLOWED_AUDIO_EXTS.has(ext) ||
      mt.startsWith('audio/') ||
      ((mt === 'video/webm' || mt === 'video/mp4') && (!ext || ALLOWED_AUDIO_EXTS.has(ext)));
    if (!ok) {
      cb(new Error('صيغة الملف غير مدعومة. الصيغ المدعومة: MP3, M4A, AAC, WAV, OGG, OPUS, WEBM, FLAC, AMR.'));
      return;
    }
    cb(null, true);
  },
});

const handleAudioUploadMiddleware: RequestHandler = (req, res, next) => {
  audioUpload.array('files', 10)(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'حجم الملف الصوتي كبير جداً. الحد الأقصى هو 60 ميجابايت للملف الواحد.' });
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({ error: 'يمكن رفع 10 ملفات صوتية كحد أقصى في المرة الواحدة.' });
        return;
      }
      res.status(400).json({ error: `تعذر استلام الملف الصوتي (${err.code}).` });
      return;
    }
    res.status(400).json({ error: (err as Error)?.message || 'تعذر حفظ الملف الصوتي.' });
  });
};

// ======================== RADIO SYSTEM ========================
router.get('/radio/state', optionalAuth, (req: AuthedRequest, res) => {
  if (req.authUser) {
    const recentVisit = db
      .prepare(
        `SELECT id FROM ActivityLogs WHERE user_id = ? AND action = 'radio_visit' AND created_at > ? LIMIT 1`
      )
      .get(req.authUser.id, Date.now() - 60000);
    if (!recentVisit) {
      db.prepare(`INSERT INTO ActivityLogs (user_id, action, details) VALUES (?, 'radio_visit', 'استماع لإذاعة خيمتنا')`).run(
        req.authUser.id
      );
      advanceTaskProgress(req.authUser.id, 'radio_visit', 1);
      evaluateBadges(req.authUser.id);
    }
  }
  const snap = getSynchronizedRadioSnapshot();
  const playlists = db.prepare(`SELECT * FROM Playlists ORDER BY id ASC`).all();
  const schedules = db
    .prepare(
      `SELECT rs.*, rt.title as track_title, pl.name as playlist_name
       FROM RadioSchedules rs
       LEFT JOIN RadioTracks rt ON rt.id = rs.track_id
       LEFT JOIN Playlists pl ON pl.id = rs.playlist_id
       ORDER BY rs.scheduled_start ASC`
    )
    .all();
  res.json({
    ...snap,
    playlists,
    schedules,
    myRadioPermissions: req.authUser ? getRadioModeratorPermissions(req.authUser.id) : [],
  });
});

router.get('/radio/moderators', requireAuth, (req: AuthedRequest, res) => {
  const canManage =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'radio.manage') ||
    hasPermission(req.authUser!, 'roles.manage');
  if (!canManage) {
    res.status(403).json({ error: 'صلاحية إدارة مشرفي الراديو محصورة بالإدارة أو مالك الموقع' });
    return;
  }

  const mods = db
    .prepare(
      `SELECT rm.id, rm.user_id, rm.permissions_json, rm.created_at,
              u.username, p.display_name, p.avatar_url,
              ap.display_name as assigned_by_name
       FROM RadioModerators rm
       INNER JOIN Users u ON u.id = rm.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN Profiles ap ON ap.user_id = rm.assigned_by
       ORDER BY rm.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const formattedMods = mods.map((m) => {
    let perms: string[] = [];
    try {
      const parsed = JSON.parse(String(m.permissions_json || '[]'));
      if (Array.isArray(parsed)) perms = parsed;
    } catch {
      perms = [];
    }
    return { ...m, permissions: perms };
  });

  const candidateUsers = db
    .prepare(
      `SELECT u.id, u.username, u.is_site_owner, p.display_name, p.avatar_url
       FROM Users u
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE u.status != 'banned'
       ORDER BY u.id ASC LIMIT 120`
    )
    .all();

  res.json({
    moderators: formattedMods,
    availablePermissions: RADIO_MOD_PERMISSIONS,
    candidateUsers,
  });
});

router.post('/radio/moderators', requireAuth, (req: AuthedRequest, res) => {
  const canManage =
    req.authUser!.is_site_owner === 1 ||
    hasPermission(req.authUser!, 'radio.manage') ||
    hasPermission(req.authUser!, 'roles.manage');
  if (!canManage) {
    res.status(403).json({ error: 'صلاحية تعيين مشرفي الراديو محصورة بالإدارة أو مالك الموقع' });
    return;
  }

  const { userId, permissions } = req.body as { userId?: number; permissions?: string[] };
  const tid = Number(userId);
  if (!tid) {
    res.status(400).json({ error: 'يرجى اختيار المستخدم' });
    return;
  }

  const targetUser = db.prepare(`SELECT id, username FROM Users WHERE id = ? AND status != 'banned'`).get(tid) as
    | { id: number; username: string }
    | undefined;
  if (!targetUser) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }

  const validPerms = Array.isArray(permissions)
    ? Array.from(new Set(permissions.filter((p) => (RADIO_MOD_PERMISSIONS as readonly string[]).includes(p))))
    : [];

  if (validPerms.length === 0) {
    db.prepare(`DELETE FROM RadioModerators WHERE user_id = ?`).run(tid);
    createNotification(tid, 'system', 'تحديث صلاحيات الراديو', 'تمت إزالة مهام إشراف الراديو من حسابك.', 'radio');
  } else {
    db.prepare(
      `INSERT INTO RadioModerators (user_id, permissions_json, assigned_by)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET permissions_json = excluded.permissions_json, assigned_by = excluded.assigned_by`
    ).run(tid, JSON.stringify(validPerms), req.authUser!.id);
    createNotification(
      tid,
      'system',
      'تكليف بإدارة الراديو',
      `تم تعيينك مشرفاً على إذاعة خيمتنا بعدد ${validPerms.length} صلاحية مخصصة.`,
      'radio'
    );
  }

  sendToUser(tid, 'user:refresh', { reason: 'radio_moderator_updated' });
  res.json({ ok: true, permissions: validPerms });
});

router.get('/radio/stream/:id', (req, res) => {
  const trackId = Number(req.params.id);
  if (!Number.isInteger(trackId) || trackId <= 0) {
    res.status(400).end();
    return;
  }
  const track = db
    .prepare(`SELECT id, filename, low_filename, mime_type FROM RadioTracks WHERE id = ?`)
    .get(trackId) as
    | { id: number; filename: string; low_filename: string; mime_type: string }
    | undefined;
  if (!track) {
    res.status(404).end();
    return;
  }

  const qualityParam = String(req.query.q || req.query.quality || '').toLowerCase();
  const useLow = qualityParam === 'low' && Boolean(track.low_filename);
  const chosenFilename = useLow ? track.low_filename : track.filename;

  let resolved = path.resolve(audioUploadsDir, path.basename(chosenFilename));
  if (!resolved.startsWith(audioUploadsDir + path.sep)) {
    res.status(404).end();
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).size <= 0) {
    const restored = restoreTrackFileFromDb(trackId, useLow ? 'low' : 'standard');
    if (restored && fs.existsSync(restored)) {
      resolved = restored;
    } else if (useLow) {
      // Fallback gracefully to standard stream if low variant missing
      const fallbackStd =
        restoreTrackFileFromDb(trackId, 'standard') ||
        path.resolve(audioUploadsDir, path.basename(track.filename));
      if (!fallbackStd.startsWith(audioUploadsDir + path.sep) || !fs.existsSync(fallbackStd)) {
        res.status(404).end();
        return;
      }
      resolved = fallbackStd;
    } else {
      res.status(404).end();
      return;
    }
  }

  const stat = fs.statSync(resolved);
  const fileSize = stat.size;
  if (fileSize <= 0) {
    res.status(404).end();
    return;
  }

  const variantKey = useLow && path.basename(resolved) === path.basename(track.low_filename) ? 'low' : 'std';
  const etag = `"kheimtna-audio-${track.id}-${variantKey}-${fileSize}-${Math.floor(stat.mtimeMs)}"`;
  const lastModified = stat.mtime.toUTCString();
  const cacheControl = 'public, max-age=604800, stale-while-revalidate=86400';
  const contentType = variantKey === 'low' ? 'audio/mpeg' : track.mime_type || 'audio/mpeg';
  const streamHighWaterMark = variantKey === 'low' ? 64 * 1024 : 192 * 1024;
  const range = req.headers.range;

  if (!range) {
    const ifNoneMatch = req.headers['if-none-match'];
    const ifModifiedSince = req.headers['if-modified-since'];
    if (
      ifNoneMatch === etag ||
      (ifModifiedSince && new Date(ifModifiedSince).getTime() >= Math.floor(stat.mtimeMs / 1000) * 1000)
    ) {
      res.writeHead(304, {
        ETag: etag,
        'Last-Modified': lastModified,
        'Cache-Control': cacheControl,
        'Accept-Ranges': 'bytes',
      });
      res.end();
      return;
    }

    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      ETag: etag,
      'Last-Modified': lastModified,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(resolved, { highWaterMark: streamHighWaterMark });
    req.on('close', () => stream.destroy());
    stream.on('error', () => {
      if (!res.headersSent) res.status(500);
      res.end();
    });
    stream.pipe(res);
    return;
  }

  const parts = range.replace(/bytes=/, '').split('-');
  const rawStart = parseInt(parts[0], 10);
  const rawEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
  const start = Number.isFinite(rawStart) ? Math.max(0, rawStart) : 0;
  const end = Number.isFinite(rawEnd) ? Math.min(fileSize - 1, rawEnd) : fileSize - 1;

  if (start >= fileSize || end < start) {
    res.writeHead(416, {
      'Content-Range': `bytes */${fileSize}`,
      'Accept-Ranges': 'bytes',
    });
    res.end();
    return;
  }

  const chunksize = end - start + 1;
  res.writeHead(206, {
    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
    'Accept-Ranges': 'bytes',
    'Content-Length': chunksize,
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
    'Last-Modified': lastModified,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(resolved, { start, end, highWaterMark: streamHighWaterMark });
  req.on('close', () => stream.destroy());
  stream.on('error', () => {
    if (!res.headersSent) res.status(500);
    res.end();
  });
  stream.pipe(res);
});

router.get('/radio/download/:id', (req, res) => {
  const trackId = Number(req.params.id);
  if (!Number.isInteger(trackId) || trackId <= 0) {
    res.status(400).end();
    return;
  }
  const track = db
    .prepare(`SELECT id, title, filename, low_filename, mime_type FROM RadioTracks WHERE id = ?`)
    .get(trackId) as
    | { id: number; title: string; filename: string; low_filename: string; mime_type: string }
    | undefined;
  if (!track) {
    res.status(404).json({ error: 'المقطع غير موجود' });
    return;
  }

  const useLow = String(req.query.q || '').toLowerCase() === 'low' && Boolean(track.low_filename);
  const chosenFilename = useLow ? track.low_filename : track.filename;
  let resolved = path.resolve(audioUploadsDir, path.basename(chosenFilename));
  if (!resolved.startsWith(audioUploadsDir + path.sep)) {
    res.status(404).end();
    return;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).size <= 0) {
    const restored = restoreTrackFileFromDb(trackId, useLow ? 'low' : 'standard');
    if (!restored || !fs.existsSync(restored)) {
      res.status(404).json({ error: 'تعذر العثور على الملف الصوتي' });
      return;
    }
    resolved = restored;
  }

  const ext = path.extname(resolved) || '.mp3';
  const safeAscii = `kheimtna-radio-${track.id}${ext}`;
  const utf8Name = encodeURIComponent(`${track.title}${ext}`);
  res.setHeader('Content-Type', ext === '.wav' ? 'audio/wav' : track.mime_type || 'audio/mpeg');
  res.setHeader('Content-Disposition', `attachment; filename="${safeAscii}"; filename*=UTF-8''${utf8Name}`);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(resolved);
});

router.post('/radio/promo/generate', requireAuth, requireRadioPermission('radio.upload'), async (req: AuthedRequest, res) => {
  const body = (req.body || {}) as {
    title?: string;
    artist?: string;
    script?: string;
    voiceName?: string;
    styleKey?: string;
    withMusicBed?: boolean;
    playNow?: boolean;
  };
  const allowedVoices: PromoVoiceName[] = ['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr'];
  const voiceName: PromoVoiceName = allowedVoices.includes(body.voiceName as PromoVoiceName)
    ? (body.voiceName as PromoVoiceName)
    : 'Charon';
  const styleKey = body.styleKey && PROMO_STYLE_PRESETS[body.styleKey] ? body.styleKey : 'epic_fm';
  const script =
    typeof body.script === 'string' && body.script.trim().length >= 8
      ? body.script.trim().slice(0, 1500)
      : OFFICIAL_KHEIMTNA_PROMO_SCRIPT;

  try {
    const track = (await generateRadioPromoTrack({
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : undefined,
      artist: typeof body.artist === 'string' && body.artist.trim() ? body.artist.trim().slice(0, 80) : undefined,
      script,
      voiceName,
      styleKey,
      withMusicBed: body.withMusicBed !== false,
      uploadedBy: req.authUser!.id,
      pinFirst: true,
    })) as { id: number } | undefined;

    if (track && body.playNow !== false) {
      const now = Date.now();
      db.prepare(
        `UPDATE RadioState SET current_track_id = ?, is_playing = 1, started_at_ms = ?, pause_offset_sec = 0, updated_at = ? WHERE id = 1`
      ).run(track.id, now, now);
    }

    broadcastAll('radio:state', getSynchronizedRadioSnapshot());
    res.status(201).json({ track });
  } catch (err) {
    const msg = (err as Error)?.message || 'تعذر توليد الإعلان الإذاعي';
    const isKeyErr = msg.includes('API_KEY') || msg.includes('PERMISSION_DENIED') || msg.includes('GEMINI_API_KEY');
    res.status(isKeyErr ? 500 : 502).json({
      error: isKeyErr
        ? 'تعذر توليد الصوت الإذاعي: يرجى التحقق من إعداد مفتاح Gemini API في الخادم.'
        : `تعذر توليد الإعلان الإذاعي: ${msg}`,
    });
  }
});

router.post('/radio/curated/sync', requireAuth, requireRadioPermission('radio.upload'), async (_req: AuthedRequest, res) => {
  try {
    const result = await ensureCuratedKheimtnaTracks();
    broadcastAll('radio:state', getSynchronizedRadioSnapshot());
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(502).json({ error: (err as Error)?.message || 'تعذر مزامنة المقاطع الشعرية لخيمتنا.' });
  }
});

router.post('/radio/upload', requireAuth, requireRadioPermission('radio.upload'), handleAudioUploadMiddleware, async (req: AuthedRequest, res) => {
  try {
    const rawFiles = (req.files as Express.Multer.File[]) || [];
    const files = rawFiles.filter((f) => f && f.size > 0 && fs.existsSync(f.path));
    if (files.length === 0) {
      res.status(400).json({ error: 'يرجى اختيار ملف صوتي صالح واحد على الأقل (MP3, M4A, AAC, WAV, OGG, OPUS, WEBM)' });
      return;
    }

    const maxSort = (db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM RadioTracks`).get() as { m: number }).m;
    const bodyDuration = Number(req.body.duration_seconds);
    const fallbackDuration = Number.isFinite(bodyDuration) && bodyDuration >= 3 ? Math.round(bodyDuration) : 180;
    const artist = typeof req.body.artist === 'string' && req.body.artist.trim() ? req.body.artist.trim().slice(0, 100) : 'إذاعة خيمتنا';
    const primaryPlaylist = db.prepare(`SELECT id FROM Playlists ORDER BY id ASC LIMIT 1`).get() as { id: number } | undefined;

    const insertedIds: number[] = [];
    let idx = 1;
    for (const f of files) {
      let decodedOriginal = f.originalname || 'مقطع صوتي';
      try {
        decodedOriginal = Buffer.from(f.originalname, 'latin1').toString('utf8');
      } catch {
        // fallback to raw originalname
      }
      const originalTitle = decodedOriginal.replace(/\.[^.]+$/, '').trim() || `مقطع إذاعي ${idx}`;
      const customTitle =
        files.length === 1 && typeof req.body.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 140)
          : originalTitle.slice(0, 140);

      const quickDuration = await Promise.race([
        probeAudioDuration(f.path),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      const finalDuration = quickDuration || fallbackDuration;
      const sortOrder = maxSort + idx++;
      const effectiveMime =
        f.mimetype && f.mimetype !== 'application/octet-stream' ? f.mimetype : 'audio/mpeg';

      const info = db
        .prepare(
          `INSERT INTO RadioTracks (title, artist, filename, file_path, mime_type, file_size, is_pinned, duration_seconds, sort_order, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
        )
        .run(
          customTitle,
          artist,
          f.filename,
          `/uploads/audio/${f.filename}`,
          effectiveMime,
          f.size,
          finalDuration,
          sortOrder,
          req.authUser!.id
        );

      const trackId = Number(info.lastInsertRowid);
      insertedIds.push(trackId);

      // Persist raw uploaded bytes directly in SQLite immediately so track never disappears
      saveRawTrackBlobToDb(trackId, f.path, effectiveMime);

      if (primaryPlaylist) {
        db.prepare(`INSERT OR IGNORE INTO PlaylistTracks (playlist_id, track_id, sort_order) VALUES (?, ?, ?)`).run(
          primaryPlaylist.id,
          trackId,
          sortOrder
        );
      }
    }

    if (insertedIds.length > 0) {
      const radioState = db.prepare(`SELECT current_track_id FROM RadioState WHERE id = 1`).get() as
        | { current_track_id: number | null }
        | undefined;
      if (!radioState?.current_track_id) {
        db.prepare(`UPDATE RadioState SET current_track_id = ?, updated_at = ? WHERE id = 1`).run(
          insertedIds[0],
          Date.now()
        );
      }
    }

    const inserted = insertedIds
      .map((id) => db.prepare(`SELECT * FROM RadioTracks WHERE id = ?`).get(id))
      .filter(Boolean);

    broadcastAll('radio:state', getSynchronizedRadioSnapshot());
    res.status(201).json({ ok: true, tracks: inserted });

    // Transcode fast low-bandwidth variant + normalize in background without blocking HTTP upload response
    setImmediate(async () => {
      try {
        for (const id of insertedIds) {
          await optimizeRadioTrackFile(id);
        }
        broadcastAll('radio:state', getSynchronizedRadioSnapshot());
      } catch {
        // Keep uploaded raw track working even if background optimization fails
      }
    });
  } catch (err) {
    console.error('Radio upload save error:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء حفظ الملف الصوتي في قاعدة البيانات، يرجى المحاولة مرة أخرى.' });
  }
});

router.patch('/radio/tracks/:id', requireAuth, requireRadioPermission('radio.edit'), (req: AuthedRequest, res) => {
  const { title, artist, duration_seconds, sort_order } = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE RadioTracks SET
       title = COALESCE(?, title),
       artist = COALESCE(?, artist),
       duration_seconds = COALESCE(?, duration_seconds),
       sort_order = COALESCE(?, sort_order)
     WHERE id = ?`
  ).run(
    typeof title === 'string' && title.trim() ? title.trim() : null,
    typeof artist === 'string' && artist.trim() ? artist.trim() : null,
    typeof duration_seconds === 'number' && duration_seconds > 2 ? Math.round(duration_seconds) : null,
    typeof sort_order === 'number' ? sort_order : null,
    Number(req.params.id)
  );
  broadcastAll('radio:state', getSynchronizedRadioSnapshot());
  res.json({ ok: true });
});

router.patch('/radio/tracks/:id/pin', requireSiteOwner, (req: AuthedRequest, res) => {
  const trackId = Number(req.params.id);
  const { pinned } = req.body as { pinned?: boolean };
  const val = pinned === false ? 0 : 1;
  db.prepare(`UPDATE RadioTracks SET is_pinned = ? WHERE id = ?`).run(val, trackId);
  broadcastAll('radio:state', getSynchronizedRadioSnapshot());
  res.json({ ok: true, is_pinned: val });
});

router.post('/radio/tracks/reorder', requireAuth, requireRadioPermission('radio.edit'), (req, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'قائمة الترتيب غير صالحة' });
    return;
  }
  const stmt = db.prepare(`UPDATE RadioTracks SET sort_order = ? WHERE id = ?`);
  orderedIds.forEach((id, i) => stmt.run(i + 1, id));
  broadcastAll('radio:state', getSynchronizedRadioSnapshot());
  res.json({ ok: true });
});

router.delete('/radio/tracks/:id', requireAuth, requireRadioPermission('radio.delete'), (req: AuthedRequest, res) => {
  const trackId = Number(req.params.id);
  const track = db
    .prepare(`SELECT id, filename, low_filename, is_pinned FROM RadioTracks WHERE id = ?`)
    .get(trackId) as { id: number; filename: string; low_filename: string; is_pinned: number } | undefined;

  if (!track) {
    res.status(404).json({ error: 'المقطع غير موجود' });
    return;
  }

  if (track.is_pinned !== 0) {
    if (req.authUser!.is_site_owner !== 1) {
      res.status(403).json({
        error: 'هذا المقطع مثبّت نهائياً في إذاعة الموقع ولا يمكن حذفه إلا بإذن مالك الموقع.',
      });
      return;
    }
    const confirmed =
      req.query.confirm === '1' ||
      (req.body as { confirmOwnerDelete?: boolean } | undefined)?.confirmOwnerDelete === true;
    if (!confirmed) {
      res.status(409).json({
        error: 'هذا المقطع مثبّت نهائياً. يرجى تأكيد الحذف النهائي بصلاحية مالك الموقع.',
      });
      return;
    }
  }

  for (const name of [track.filename, track.low_filename]) {
    if (!name) continue;
    const resolved = path.resolve(audioUploadsDir, path.basename(name));
    if (resolved.startsWith(audioUploadsDir + path.sep) && fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch {
        // continue DB deletion
      }
    }
  }
  db.prepare(`DELETE FROM RadioAudioBlobs WHERE track_id = ?`).run(trackId);
  db.prepare(`DELETE FROM RadioTracks WHERE id = ?`).run(trackId);

  broadcastAll('radio:state', getSynchronizedRadioSnapshot());
  res.json({ ok: true });
});

router.post('/radio/playlists', requireAuth, requireRadioPermission('radio.edit'), (req: AuthedRequest, res) => {
  const { name, description, trackIds } = req.body as { name?: string; description?: string; trackIds?: number[] };
  if (!name || !name.trim()) {
    res.status(400).json({ error: 'اسم قائمة التشغيل مطلوب' });
    return;
  }
  const info = db
    .prepare(`INSERT INTO Playlists (name, description, created_by) VALUES (?, ?, ?)`)
    .run(name.trim(), (description || '').trim(), req.authUser!.id);
  const plId = Number(info.lastInsertRowid);
  if (Array.isArray(trackIds)) {
    const stmt = db.prepare(`INSERT OR IGNORE INTO PlaylistTracks (playlist_id, track_id, sort_order) VALUES (?, ?, ?)`);
    trackIds.forEach((tid, i) => stmt.run(plId, tid, i + 1));
  }
  res.status(201).json({ playlist: db.prepare(`SELECT * FROM Playlists WHERE id = ?`).get(plId) });
});

router.post('/radio/schedules', requireAuth, requireRadioPermission('radio.schedule'), (req: AuthedRequest, res) => {
  const { track_id, playlist_id, scheduled_start, duration_seconds } = req.body as {
    track_id?: number;
    playlist_id?: number;
    scheduled_start?: number;
    duration_seconds?: number;
  };
  if (!scheduled_start || (!track_id && !playlist_id)) {
    res.status(400).json({ error: 'يرجى تحديد المقطع أو القائمة وموعد التشغيل' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO RadioSchedules (track_id, playlist_id, scheduled_start, duration_seconds, created_by)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(track_id || null, playlist_id || null, Number(scheduled_start), Number(duration_seconds) || 0, req.authUser!.id);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/radio/schedules/:id', requireAuth, requireRadioPermission('radio.schedule'), (req, res) => {
  db.prepare(`DELETE FROM RadioSchedules WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/radio/control', requireAuth, requireRadioPermission('radio.control'), (req, res) => {
  const { action, trackId, volume, isShuffle, repeatMode } = req.body as {
    action: 'play' | 'pause' | 'next' | 'prev' | 'select' | 'volume' | 'shuffle' | 'repeat';
    trackId?: number;
    volume?: number;
    isShuffle?: boolean;
    repeatMode?: 'none' | 'one' | 'all';
  };

  const now = Date.now();
  const snap = getSynchronizedRadioSnapshot();

  if (action === 'play') {
    if (snap.state.is_playing !== 1) {
      const offset = snap.state.pause_offset_sec || 0;
      db.prepare(
        `UPDATE RadioState SET is_playing = 1, started_at_ms = ?, current_track_id = COALESCE(current_track_id, ?), updated_at = ? WHERE id = 1`
      ).run(now - offset * 1000, snap.tracks[0]?.id || null, now);
    }
  } else if (action === 'pause') {
    db.prepare(`UPDATE RadioState SET is_playing = 0, pause_offset_sec = ?, updated_at = ? WHERE id = 1`).run(
      snap.positionSec,
      now
    );
  } else if (action === 'next') {
    advanceRadioTrack(1);
    res.json(getSynchronizedRadioSnapshot());
    return;
  } else if (action === 'prev') {
    advanceRadioTrack(-1);
    res.json(getSynchronizedRadioSnapshot());
    return;
  } else if (action === 'select' && trackId) {
    db.prepare(
      `UPDATE RadioState SET current_track_id = ?, is_playing = 1, started_at_ms = ?, pause_offset_sec = 0, updated_at = ? WHERE id = 1`
    ).run(Number(trackId), now, now);
  } else if (action === 'volume' && typeof volume === 'number') {
    db.prepare(`UPDATE RadioState SET volume = ?, updated_at = ? WHERE id = 1`).run(
      Math.max(0, Math.min(1, volume)),
      now
    );
  } else if (action === 'shuffle' && typeof isShuffle === 'boolean') {
    db.prepare(`UPDATE RadioState SET is_shuffle = ?, updated_at = ? WHERE id = 1`).run(isShuffle ? 1 : 0, now);
  } else if (action === 'repeat' && repeatMode) {
    db.prepare(`UPDATE RadioState SET repeat_mode = ?, updated_at = ? WHERE id = 1`).run(repeatMode, now);
  }

  const nextSnap = getSynchronizedRadioSnapshot();
  broadcastAll('radio:state', nextSnap);
  res.json(nextSnap);
});

// ======================== SONG REQUESTS ========================
router.get('/radio/requests', (_req, res) => {
  const requests = db
    .prepare(
      `SELECT sr.*, u.username, p.display_name, p.avatar_url, p.profile_tier,
              hp.display_name as handled_by_name
       FROM SongRequests sr
       INNER JOIN Users u ON u.id = sr.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       LEFT JOIN Profiles hp ON hp.user_id = sr.handled_by
       ORDER BY sr.created_at DESC
       LIMIT 60`
    )
    .all();
  res.json({ requests });
});

router.post('/radio/requests', requireAuth, (req: AuthedRequest, res) => {
  const { song_title, artist_name, dedication } = req.body as {
    song_title?: string;
    artist_name?: string;
    dedication?: string;
  };
  const cleanTitle = (song_title || '').trim().slice(0, 120);
  if (!cleanTitle) {
    res.status(400).json({ error: 'يرجى كتابة اسم الأغنية أو الشيلة المطلوبة' });
    return;
  }
  const cleanArtist = (artist_name || '').trim().slice(0, 80);
  const cleanDedication = (dedication || '').trim().slice(0, 200);
  const info = db
    .prepare(`INSERT INTO SongRequests (user_id, song_title, artist_name, dedication, status) VALUES (?, ?, ?, ?, 'pending')`)
    .run(req.authUser!.id, cleanTitle, cleanArtist, cleanDedication);

  const created = db
    .prepare(
      `SELECT sr.*, u.username, p.display_name, p.avatar_url, p.profile_tier
       FROM SongRequests sr
       INNER JOIN Users u ON u.id = sr.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE sr.id = ?`
    )
    .get(Number(info.lastInsertRowid));

  broadcastAll('radio:requests_updated', { request: created });
  res.status(201).json({ request: created });
});

router.patch('/radio/requests/:id', requireAuth, (req: AuthedRequest, res) => {
  const canHandle =
    req.authUser!.is_site_owner === 1 ||
    hasRadioPermission(req.authUser!, 'radio.control') ||
    hasRadioPermission(req.authUser!, 'radio.schedule') ||
    hasPermission(req.authUser!, 'radio.manage');
  if (!canHandle) {
    res.status(403).json({ error: 'صلاحية إدارة طلبات الأغاني محصورة بمشرفي الراديو والمالك' });
    return;
  }

  const reqId = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!['pending', 'approved', 'played', 'rejected'].includes(status || '')) {
    res.status(400).json({ error: 'حالة الطلب غير صالحة' });
    return;
  }

  const row = db.prepare(`SELECT * FROM SongRequests WHERE id = ?`).get(reqId) as
    | { id: number; user_id: number; song_title: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'طلب الأغنية غير موجود' });
    return;
  }

  db.prepare(`UPDATE SongRequests SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?`).run(
    status,
    req.authUser!.id,
    Date.now(),
    reqId
  );

  const statusLabels: Record<string, string> = {
    approved: 'تمت الموافقة على طلب أغنيتك وسيتم تشغيلها قريباً',
    played: 'تم تشغيل طلب أغنيتك في إذاعة خيمتنا',
    rejected: 'تم الاعتذار عن طلب الأغنية حالياً',
  };
  if (status && statusLabels[status]) {
    createNotification(row.user_id, 'system', 'تحديث طلب الأغنية', `${statusLabels[status]}: ${row.song_title}`, 'radio');
  }
  broadcastAll('radio:requests_updated', { requestId: reqId, status });
  res.json({ ok: true });
});

// ======================== GIFTS & STORE ========================
router.get('/gifts', (_req, res) => {
  const gifts = db.prepare(`SELECT * FROM Gifts WHERE is_active = 1 ORDER BY price ASC`).all();
  res.json({ gifts });
});

router.post('/gifts/send', requireAuth, (req: AuthedRequest, res) => {
  const { receiverId, giftId, roomId, quantity, idempotencyKey } = req.body as {
    receiverId?: number;
    giftId?: number;
    roomId?: number | null;
    quantity?: number;
    idempotencyKey?: string;
  };
  if (!receiverId || !giftId) {
    res.status(400).json({ error: 'يرجى تحديد المستلم والهدية' });
    return;
  }
  const safeQty = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
  try {
    const result = executeAtomicGiftSend({
      senderId: req.authUser!.id,
      receiverId: Number(receiverId),
      giftId: Number(giftId),
      roomId: roomId ? Number(roomId) : null,
      quantity: safeQty,
      idempotencyKey: idempotencyKey || crypto.randomUUID(),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.get('/gifts/history', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const transactions = db
    .prepare(
      `SELECT gt.*, g.name as gift_name, g.icon as gift_icon, g.rarity,
              sp.display_name as sender_name, rp.display_name as receiver_name
       FROM GiftTransactions gt
       INNER JOIN Gifts g ON g.id = gt.gift_id
       INNER JOIN Profiles sp ON sp.user_id = gt.sender_id
       INNER JOIN Profiles rp ON rp.user_id = gt.receiver_id
       WHERE gt.sender_id = ? OR gt.receiver_id = ?
       ORDER BY gt.created_at DESC LIMIT 50`
    )
    .all(uid, uid);
  res.json({ transactions });
});

router.get('/wallet', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const wallet = db.prepare(`SELECT * FROM Wallets WHERE user_id = ?`).get(uid);
  const transactions = db
    .prepare(`SELECT * FROM WalletTransactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`)
    .all(uid);
  res.json({ wallet, transactions });
});

router.get('/subscriptions', (_req, res) => {
  const subscriptions = db.prepare(`SELECT * FROM Subscriptions WHERE is_active = 1 ORDER BY price_coins ASC`).all();
  res.json({ subscriptions });
});

router.post('/subscriptions/subscribe', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { subscriptionId } = req.body as { subscriptionId?: number };
  const sub = db.prepare(`SELECT * FROM Subscriptions WHERE id = ? AND is_active = 1`).get(Number(subscriptionId)) as
    | { id: number; name: string; price_coins: number; duration_days: number }
    | undefined;
  if (!sub) {
    res.status(404).json({ error: 'الباقة غير موجودة' });
    return;
  }

  try {
    db.transaction(() => {
      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number };
      if (!wallet || wallet.balance < sub.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لتفعيل هذا الاشتراك');
      }
      const now = Date.now();
      const endsAt = now + sub.duration_days * 86400000;
      if (sub.price_coins > 0) {
        db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
          sub.price_coins,
          sub.price_coins,
          now,
          uid
        );
        db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(sub.price_coins, now);
        db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'subscription', ?)`).run(
          uid,
          -sub.price_coins,
          `تفعيل ${sub.name}`
        );
      }
      db.prepare(`UPDATE UserSubscriptions SET status = 'expired' WHERE user_id = ? AND status = 'active'`).run(uid);
      db.prepare(
        `INSERT INTO UserSubscriptions (user_id, subscription_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, 'active')`
      ).run(uid, sub.id, now, endsAt);
      db.prepare(`UPDATE Profiles SET has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
    })();

    createNotification(uid, 'subscription', 'تم تفعيل الاشتراك', `أنت الآن مشترك في باقة ${sub.name}!`, 'store');
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Ready-Made Phrase Packs (Store-Exclusive, 10 phrases per pack)
router.get('/phrase-packs', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const packs = db.prepare(`SELECT * FROM PhrasePacks WHERE is_active = 1 ORDER BY id ASC`).all() as Array<{
    id: number;
    pack_key: string;
    name: string;
    description: string;
    price_coins: number;
    frame_css: string;
    badge_color: string;
    icon: string;
  }>;

  const ownedSet = new Set<number>();
  if (uid) {
    const ownedRows = db.prepare(`SELECT pack_id FROM UserPhrasePacks WHERE user_id = ?`).all(uid) as Array<{ pack_id: number }>;
    for (const r of ownedRows) ownedSet.add(r.pack_id);
  }

  const phrasesStmt = db.prepare(`SELECT id, pack_id, phrase_text, smiley, sort_order FROM ReadyPhrases WHERE pack_id = ? ORDER BY sort_order ASC`);
  const result = packs.map((p) => {
    const allPhrases = phrasesStmt.all(p.id) as Array<{ id: number; pack_id: number; phrase_text: string; smiley: string; sort_order: number }>;
    const owned = ownedSet.has(p.id);
    return {
      ...p,
      owned,
      phrase_count: allPhrases.length,
      phrases: owned ? allPhrases : [],
      preview_phrases: allPhrases.slice(0, 2),
    };
  });

  res.json({ packs: result });
});

router.post('/phrase-packs/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const packId = Number(req.params.id);
  const pack = db.prepare(`SELECT * FROM PhrasePacks WHERE id = ? AND is_active = 1`).get(packId) as
    | { id: number; name: string; price_coins: number }
    | undefined;
  if (!pack) {
    res.status(404).json({ error: 'حزمة العبارات غير موجودة' });
    return;
  }

  try {
    db.transaction(() => {
      const already = db.prepare(`SELECT 1 FROM UserPhrasePacks WHERE user_id = ? AND pack_id = ?`).get(uid, pack.id);
      if (already) throw new Error('تمتلك هذه الحزمة مسبقاً');

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
      if (!wallet || wallet.balance < pack.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذه الحزمة');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        pack.price_coins,
        pack.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(pack.price_coins, now);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'phrase_pack', ?, ?)`).run(
        uid,
        -pack.price_coins,
        `شراء ${pack.name}`,
        pack.id
      );
      db.prepare(`INSERT INTO UserPhrasePacks (user_id, pack_id, purchased_at) VALUES (?, ?, ?)`).run(uid, pack.id, now);
      db.prepare(`UPDATE Profiles SET has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
    })();

    const badge = db.prepare(`SELECT id FROM Badges WHERE name = 'جامع العبارات'`).get() as { id: number } | undefined;
    if (badge) {
      db.prepare(`INSERT OR IGNORE INTO UserBadges (user_id, badge_id) VALUES (?, ?)`).run(uid, badge.id);
    }
    addXpAndCheckLevel(uid, 40);
    evaluateBadges(uid);
    createNotification(uid, 'store', 'تم فتح حزمة الرسائل الجاهزة', `أصبحت "${pack.name}" متاحة الآن داخل غرف الدردشة!`, 'chat');
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Special Store Bundles & Offers
router.get('/store/offers', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const offers = db.prepare(`SELECT * FROM StoreOffers WHERE is_active = 1 ORDER BY id ASC`).all() as Array<{
    id: number;
    offer_key: string;
    title: string;
    subtitle: string;
    description: string;
    tag: string;
    price_coins: number;
    original_price: number;
    bonus_coins: number;
    bonus_xp: number;
    includes_phrase_pack_key: string | null;
    includes_subscription_key: string | null;
    accent_color: string;
  }>;

  const packByKey = new Map<string, { id: number; name: string }>();
  for (const p of db.prepare(`SELECT id, pack_key, name FROM PhrasePacks`).all() as Array<{ id: number; pack_key: string; name: string }>) {
    packByKey.set(p.pack_key, { id: p.id, name: p.name });
  }
  const subByKey = new Map<string, { id: number; name: string }>();
  for (const s of db.prepare(`SELECT id, tier_key, name FROM Subscriptions`).all() as Array<{ id: number; tier_key: string; name: string }>) {
    subByKey.set(s.tier_key, { id: s.id, name: s.name });
  }
  const ownedPackIds = new Set<number>();
  if (uid) {
    for (const r of db.prepare(`SELECT pack_id FROM UserPhrasePacks WHERE user_id = ?`).all(uid) as Array<{ pack_id: number }>) {
      ownedPackIds.add(r.pack_id);
    }
  }

  const enriched = offers.map((o) => {
    const p = o.includes_phrase_pack_key ? packByKey.get(o.includes_phrase_pack_key) : undefined;
    const s = o.includes_subscription_key ? subByKey.get(o.includes_subscription_key) : undefined;
    return {
      ...o,
      pack_name: p?.name || null,
      pack_owned: p ? ownedPackIds.has(p.id) : false,
      subscription_name: s?.name || null,
    };
  });
  res.json({ offers: enriched });
});

router.post('/store/offers/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const offerId = Number(req.params.id);
  const offer = db.prepare(`SELECT * FROM StoreOffers WHERE id = ? AND is_active = 1`).get(offerId) as
    | {
        id: number;
        title: string;
        price_coins: number;
        bonus_coins: number;
        bonus_xp: number;
        includes_phrase_pack_key: string | null;
        includes_subscription_key: string | null;
      }
    | undefined;
  if (!offer) {
    res.status(404).json({ error: 'العرض غير متاح' });
    return;
  }

  try {
    db.transaction(() => {
      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
      if (!wallet || wallet.balance < offer.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذه الباقة');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        offer.price_coins,
        offer.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(offer.price_coins, now);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'offer_purchase', ?, ?)`).run(
        uid,
        -offer.price_coins,
        `شراء عرض: ${offer.title}`,
        offer.id
      );

      if (offer.bonus_coins > 0) {
        db.prepare(`UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`).run(
          offer.bonus_coins,
          offer.bonus_coins,
          now,
          uid
        );
        db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'offer_bonus', ?, ?)`).run(
          uid,
          offer.bonus_coins,
          `عملات مكافأة من عرض: ${offer.title}`,
          offer.id
        );
      }

      if (offer.includes_phrase_pack_key) {
        const pack = db.prepare(`SELECT id FROM PhrasePacks WHERE pack_key = ?`).get(offer.includes_phrase_pack_key) as { id: number } | undefined;
        if (pack) {
          db.prepare(`INSERT OR IGNORE INTO UserPhrasePacks (user_id, pack_id, purchased_at) VALUES (?, ?, ?)`).run(uid, pack.id, now);
        }
      }

      if (offer.includes_subscription_key) {
        const sub = db
          .prepare(`SELECT id, duration_days FROM Subscriptions WHERE tier_key = ?`)
          .get(offer.includes_subscription_key) as { id: number; duration_days: number } | undefined;
        if (sub) {
          db.prepare(`UPDATE UserSubscriptions SET status = 'expired' WHERE user_id = ? AND status = 'active'`).run(uid);
          db.prepare(
            `INSERT INTO UserSubscriptions (user_id, subscription_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, 'active')`
          ).run(uid, sub.id, now, now + sub.duration_days * 86400000);
        }
      }
      db.prepare(`UPDATE Profiles SET has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
    })();

    if (offer.bonus_xp > 0) addXpAndCheckLevel(uid, offer.bonus_xp);
    evaluateBadges(uid);
    createNotification(uid, 'store', 'تم تفعيل العرض المميز', `تم شراء "${offer.title}" وإضافة المزايا لحسابك بنجاح!`, 'store');
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Premium Profile Upgrade & Approved Seasonal/Occasion Packages
router.get('/store/profile-packages', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const isOwner = req.authUser?.is_site_owner === 1;
  const packages = db
    .prepare(
      `SELECT * FROM ProfilePackages
       WHERE is_active = 1 AND (package_type != 'seasonal' OR is_owner_approved = 1)
       ORDER BY CASE WHEN package_type = 'seasonal' THEN 0 ELSE 1 END, price_coins ASC, id ASC`
    )
    .all();
  let pendingSeasonalCount: number | undefined;
  if (isOwner) {
    pendingSeasonalCount = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM ProfilePackages WHERE package_type = 'seasonal' AND is_owner_approved = 0`
        )
        .get() as { c: number }
    ).c;
  }
  let ownedTiers: string[] = [];
  let activeTier = 'none';
  let freeCoverChanges = 0;

  if (uid) {
    const prof = db
      .prepare(`SELECT profile_tier, owned_profile_tiers_json, free_cover_changes FROM Profiles WHERE user_id = ?`)
      .get(uid) as
      | { profile_tier?: string; owned_profile_tiers_json?: string; free_cover_changes?: number }
      | undefined;
    activeTier = prof?.profile_tier || 'none';
    freeCoverChanges = prof?.free_cover_changes || 0;
    try {
      ownedTiers = JSON.parse(prof?.owned_profile_tiers_json || '[]');
    } catch {
      ownedTiers = [];
    }
  }

  const avatarCost = Number(
    (db.prepare(`SELECT value FROM SiteSettings WHERE key = 'avatar_change_cost'`).get() as { value: string } | undefined)?.value ??
      250
  );
  const coverCost = Number(
    (db.prepare(`SELECT value FROM SiteSettings WHERE key = 'cover_change_cost'`).get() as { value: string } | undefined)?.value ??
      150
  );

  res.json({
    packages,
    ownedTiers,
    activeTier,
    freeCoverChanges,
    avatarChangeCost: avatarCost,
    coverChangeCost: coverCost,
    ...(isOwner ? { pendingSeasonalCount } : {}),
  });
});

router.post('/store/profile-packages/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const pkgId = Number(req.params.id);
  const pkg = db.prepare(`SELECT * FROM ProfilePackages WHERE id = ? AND is_active = 1`).get(pkgId) as
    | {
        id: number;
        package_key: string;
        name: string;
        tier_grant: string | null;
        free_cover_grant: number;
        price_coins: number;
        included_frame_key: string | null;
        package_type?: string;
        is_owner_approved?: number;
      }
    | undefined;

  if (!pkg) {
    res.status(404).json({ error: 'الباقة غير موجودة' });
    return;
  }

  if (pkg.package_type === 'seasonal' && pkg.is_owner_approved !== 1) {
    res.status(403).json({ error: 'هذه الباقة الموسمية مخفية وتنتظر موافقة مالك الموقع قبل عرضها للشراء' });
    return;
  }

  try {
    db.transaction(() => {
      const prof = db
        .prepare(`SELECT profile_tier, owned_profile_tiers_json, free_cover_changes, active_profile_frame FROM Profiles WHERE user_id = ?`)
        .get(uid) as {
        profile_tier: string;
        owned_profile_tiers_json: string;
        free_cover_changes: number;
        active_profile_frame: string;
      };

      let ownedTiers: string[] = [];
      try {
        ownedTiers = JSON.parse(prof.owned_profile_tiers_json || '[]');
      } catch {
        ownedTiers = [];
      }

      const alreadyOwnsFrame = pkg.included_frame_key
        ? Boolean(
            db
              .prepare(`SELECT 1 FROM UserProfileFrames WHERE user_id = ? AND frame_key = ?`)
              .get(uid, pkg.included_frame_key)
          )
        : false;

      if (pkg.included_frame_key) {
        if (alreadyOwnsFrame && (!pkg.tier_grant || ownedTiers.includes(pkg.tier_grant))) {
          throw new Error('تمتلك هذه الباقة والإطار المضمن داخلها بالفعل');
        }
      } else if (pkg.tier_grant && ownedTiers.includes(pkg.tier_grant)) {
        throw new Error('تمتلك باقة تطوير الملف الشخصي هذه بالفعل');
      }

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
      if (!wallet || wallet.balance < pkg.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذه الباقة');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        pkg.price_coins,
        pkg.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(pkg.price_coins, now);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'profile_package', ?, ?)`).run(
        uid,
        -pkg.price_coins,
        `شراء ${pkg.name}`,
        pkg.id
      );

      if (pkg.free_cover_grant > 0) {
        db.prepare(
          `UPDATE Profiles SET free_cover_changes = free_cover_changes + ?, has_diamond_frame = 1, can_upload_custom_avatar = 1 WHERE user_id = ?`
        ).run(pkg.free_cover_grant, uid);
      }

      if (pkg.tier_grant) {
        if (!ownedTiers.includes(pkg.tier_grant)) ownedTiers.push(pkg.tier_grant);
        const nextTier = pkg.tier_grant === 'custom_upload' ? prof.profile_tier : pkg.tier_grant;
        db.prepare(
          `UPDATE Profiles SET profile_tier = ?, owned_profile_tiers_json = ?, has_diamond_frame = 1, can_upload_custom_avatar = 1 WHERE user_id = ?`
        ).run(nextTier, JSON.stringify(ownedTiers), uid);
      } else {
        db.prepare(`UPDATE Profiles SET can_upload_custom_avatar = 1, has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
      }

      if (pkg.included_frame_key) {
        const frameExists = db.prepare(`SELECT frame_key FROM ProfileFrames WHERE frame_key = ?`).get(pkg.included_frame_key);
        if (frameExists) {
          db.prepare(`INSERT OR IGNORE INTO UserProfileFrames (user_id, frame_key, purchased_at) VALUES (?, ?, ?)`).run(
            uid,
            pkg.included_frame_key,
            now
          );
          db.prepare(`UPDATE Profiles SET active_profile_frame = ? WHERE user_id = ?`).run(pkg.included_frame_key, uid);
        }
      }
    })();

    createNotification(uid, 'store', 'تم ترقية ملفك الشخصي!', `تم تفعيل "${pkg.name}" وفتح الإطار المضمن بنجاح.`, 'settings');
    res.json({ ok: true, includedFrameKey: pkg.included_frame_key || null });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// 10 Luxury Purchasable Profile Avatars
router.get('/store/luxury-avatars', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id;
  const rows = db
    .prepare(`SELECT * FROM LuxuryAvatars WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`)
    .all() as Array<Record<string, unknown>>;
  const ownedSet = new Set<string>();
  let activeUrl = '';
  if (uid) {
    const owned = db
      .prepare(`SELECT avatar_key FROM UserLuxuryAvatars WHERE user_id = ?`)
      .all(uid) as Array<{ avatar_key: string }>;
    for (const o of owned) ownedSet.add(o.avatar_key);
    const p = db.prepare(`SELECT avatar_url FROM Profiles WHERE user_id = ?`).get(uid) as { avatar_url: string } | undefined;
    activeUrl = p?.avatar_url || '';
  }
  res.json({
    avatars: rows.map((r) => ({
      ...r,
      owned: ownedSet.has(String(r.avatar_key)),
      is_active_avatar: activeUrl === String(r.url),
    })),
  });
});

router.post('/store/luxury-avatars/:key/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const key = String(req.params.key || '').trim();
  const item = db.prepare(`SELECT * FROM LuxuryAvatars WHERE avatar_key = ? AND is_active = 1`).get(key) as
    | { id: number; avatar_key: string; name: string; url: string; price_coins: number }
    | undefined;
  if (!item) {
    res.status(404).json({ error: 'الأفتار الفخم غير موجود' });
    return;
  }
  try {
    db.transaction(() => {
      const exists = db.prepare(`SELECT 1 FROM UserLuxuryAvatars WHERE user_id = ? AND avatar_key = ?`).get(uid, key);
      if (exists) throw new Error('تمتلك هذا الأفتار الفخم بالفعل');
      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
      if (!wallet || wallet.balance < item.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذا الأفتار الفخم');
      }
      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        item.price_coins,
        item.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(item.price_coins, now);
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'luxury_avatar', ?, ?)`).run(
        uid,
        -item.price_coins,
        `شراء أفتار فخم: ${item.name}`,
        item.id
      );
      db.prepare(`INSERT INTO UserLuxuryAvatars (user_id, avatar_key, purchased_at) VALUES (?, ?, ?)`).run(uid, key, now);
      if (req.authUser!.is_site_owner !== 1) {
        db.prepare(`UPDATE Profiles SET avatar_url = ?, has_diamond_frame = 1 WHERE user_id = ?`).run(item.url, uid);
      }
    })();
    createNotification(uid, 'store', 'أفتار فخم جديد!', `تم شراء وتفعيل "${item.name}" على ملفك الشخصي.`, 'settings');
    res.json({ ok: true, avatar_key: item.avatar_key, url: item.url });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Automatic Seasonal, Religious & National Offers + Country Flag Badges
router.get('/store/seasonal', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id;
  const isOwner = req.authUser?.is_site_owner === 1;
  const now = new Date();
  const activeOccasions = getActiveSeasonalOccasions(now);
  const ownedFlags = new Set<string>();
  let activeFlagCode = '';
  if (uid) {
    const rows = db.prepare(`SELECT flag_code FROM UserCountryFlags WHERE user_id = ?`).all(uid) as Array<{ flag_code: string }>;
    for (const r of rows) ownedFlags.add(r.flag_code);
    const p = db.prepare(`SELECT active_flag_code FROM Profiles WHERE user_id = ?`).get(uid) as { active_flag_code: string } | undefined;
    activeFlagCode = p?.active_flag_code || '';
  }
  const flags = COUNTRY_FLAGS.map((f) => {
    const freeToday = isOwner || isFlagFreeToday(f, now);
    return {
      ...f,
      is_free_today: freeToday,
      effective_price: freeToday ? 0 : f.price_coins,
      owned: isOwner || ownedFlags.has(f.code),
      is_active: activeFlagCode === f.code,
    };
  });
  res.json({
    activeOccasions,
    allOccasions: SEASONAL_OCCASIONS,
    flags,
    activeFlagCode,
  });
});

router.post('/store/flags/:code/claim', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const isOwner = req.authUser!.is_site_owner === 1;
  const flag = getFlagByCode(req.params.code);
  if (!flag) {
    res.status(404).json({ error: 'العلم المطلوب غير موجود' });
    return;
  }
  const freeToday = isOwner || isFlagFreeToday(flag, new Date());
  try {
    db.transaction(() => {
      const owned = db.prepare(`SELECT 1 FROM UserCountryFlags WHERE user_id = ? AND flag_code = ?`).get(uid, flag.code);
      if (!owned && !freeToday) {
        const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
        if (!wallet || wallet.balance < flag.price_coins) {
          throw new Error(`رصيدك غير كافٍ للحصول على علم ${flag.name_ar} (${flag.price_coins} عملة)`);
        }
        const now = Date.now();
        db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
          flag.price_coins,
          flag.price_coins,
          now,
          uid
        );
        db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(flag.price_coins, now);
        db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'country_flag', ?)`).run(
          uid,
          -flag.price_coins,
          `شراء علم ${flag.name_ar} بجانب الاسم`
        );
      }
      db.prepare(`INSERT OR IGNORE INTO UserCountryFlags (user_id, flag_code, acquired_at) VALUES (?, ?, ?)`).run(
        uid,
        flag.code,
        Date.now()
      );
      db.prepare(`UPDATE Profiles SET active_flag_code = ? WHERE user_id = ?`).run(flag.code, uid);
    })();
    res.json({ ok: true, flag_code: flag.code, emoji: flag.emoji, free: freeToday });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Individual Purchasable Ready-Made Chat Frames (unlocks strictly the purchased frame only)
router.get('/store/chat-frames', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const frames = db
    .prepare(`SELECT * FROM ChatFrames WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`)
    .all() as Array<{
    id: number;
    frame_key: string;
    name: string;
    description: string;
    css_class: string;
    price_coins: number;
    preview_color: string;
    sort_order: number;
  }>;

  const ownedSet = new Set<string>();
  if (uid) {
    for (const r of db.prepare(`SELECT frame_key FROM UserChatFrames WHERE user_id = ?`).all(uid) as Array<{
      frame_key: string;
    }>) {
      ownedSet.add(r.frame_key);
    }
  }

  res.json({
    frames: frames.map((f) => ({
      ...f,
      frame_css: f.css_class,
      accent_color: f.preview_color,
      owned: ownedSet.has(f.frame_key),
    })),
  });
});

router.post('/store/chat-frames/:key/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const keyParam = String(req.params.key || '').trim();
  const frame = db
    .prepare(`SELECT * FROM ChatFrames WHERE (frame_key = ? OR id = ?) AND is_active = 1 LIMIT 1`)
    .get(keyParam, Number(keyParam) || -1) as
    | { id: number; frame_key: string; name: string; css_class: string; price_coins: number }
    | undefined;

  if (!frame) {
    res.status(404).json({ error: 'إطار الدردشة غير موجود' });
    return;
  }

  try {
    db.transaction(() => {
      const already = db
        .prepare(`SELECT 1 FROM UserChatFrames WHERE user_id = ? AND frame_key = ?`)
        .get(uid, frame.frame_key);
      if (already) throw new Error('تمتلك هذا الإطار بالفعل');

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as
        | { balance: number }
        | undefined;
      if (!wallet || wallet.balance < frame.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذا الإطار');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        frame.price_coins,
        frame.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(frame.price_coins, now);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'chat_frame', ?, ?)`
      ).run(uid, -frame.price_coins, `شراء ${frame.name}`, frame.id);
      // Grant ONLY this specific purchased frame
      db.prepare(`INSERT INTO UserChatFrames (user_id, frame_key, purchased_at) VALUES (?, ?, ?)`).run(
        uid,
        frame.frame_key,
        now
      );
      db.prepare(`UPDATE Profiles SET has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
    })();

    createNotification(
      uid,
      'store',
      'تم فتح إطار دردشة جديد!',
      `تم فتح "${frame.name}" فقط في حسابك ويمكنك استخدامه الآن داخل غرف الدردشة.`,
      'chat'
    );
    res.json({ ok: true, frameKey: frame.frame_key });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// 10 Exclusive Purchasable Profile Avatar Frames
router.get('/store/profile-frames', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const frames = db
    .prepare(`SELECT * FROM ProfileFrames WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`)
    .all() as Array<{
    id: number;
    frame_key: string;
    name: string;
    description: string;
    css_class: string;
    price_coins: number;
    accent_color: string;
    icon: string;
    sort_order: number;
  }>;

  const ownedSet = new Set<string>();
  let activeFrame = '';
  if (uid) {
    for (const r of db.prepare(`SELECT frame_key FROM UserProfileFrames WHERE user_id = ?`).all(uid) as Array<{
      frame_key: string;
    }>) {
      ownedSet.add(r.frame_key);
    }
    const pRow = db.prepare(`SELECT active_profile_frame FROM Profiles WHERE user_id = ?`).get(uid) as
      | { active_profile_frame?: string }
      | undefined;
    activeFrame = pRow?.active_profile_frame || '';
  }

  res.json({
    frames: frames.map((f) => ({
      ...f,
      owned: ownedSet.has(f.frame_key),
      active: activeFrame === f.frame_key,
    })),
    activeFrame,
  });
});

router.post('/store/profile-frames/:key/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const keyParam = String(req.params.key || '').trim();
  const frame = db
    .prepare(`SELECT * FROM ProfileFrames WHERE (frame_key = ? OR id = ?) AND is_active = 1 LIMIT 1`)
    .get(keyParam, Number(keyParam) || -1) as
    | { id: number; frame_key: string; name: string; css_class: string; price_coins: number }
    | undefined;
  if (!frame) {
    res.status(404).json({ error: 'إطار الملف الشخصي غير موجود' });
    return;
  }

  try {
    db.transaction(() => {
      const already = db
        .prepare(`SELECT 1 FROM UserProfileFrames WHERE user_id = ? AND frame_key = ?`)
        .get(uid, frame.frame_key);
      if (already) throw new Error('تمتلك إطار الملف الشخصي هذا بالفعل');

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as
        | { balance: number }
        | undefined;
      if (!wallet || wallet.balance < frame.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذا الإطار');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        frame.price_coins,
        frame.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(frame.price_coins, now);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'profile_frame', ?, ?)`
      ).run(uid, -frame.price_coins, `شراء إطار ملف: ${frame.name}`, frame.id);
      db.prepare(`INSERT INTO UserProfileFrames (user_id, frame_key, purchased_at) VALUES (?, ?, ?)`).run(
        uid,
        frame.frame_key,
        now
      );
      db.prepare(`UPDATE Profiles SET active_profile_frame = ? WHERE user_id = ?`).run(frame.frame_key, uid);
    })();

    createNotification(
      uid,
      'store',
      'تم تفعيل إطار ملف جديد!',
      `تم شراء وتفعيل "${frame.name}" حول صورتك الشخصية في جميع أنحاء خيمتنا.`,
      'settings'
    );
    res.json({ ok: true, frameKey: frame.frame_key });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// 10 Exclusive Purchasable Entry Message Packs (باقات رسائل الدخول)
router.get('/store/entry-packs', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const packs = db
    .prepare(`SELECT * FROM EntryMessagePacks WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`)
    .all() as Array<{
    id: number;
    pack_key: string;
    name: string;
    description: string;
    template_text: string;
    icon: string;
    frame_css: string;
    accent_color: string;
    price_coins: number;
    sort_order: number;
  }>;

  const ownedSet = new Set<string>();
  let activePackKey = '';
  if (uid) {
    for (const r of db.prepare(`SELECT pack_key FROM UserEntryMessagePacks WHERE user_id = ?`).all(uid) as Array<{
      pack_key: string;
    }>) {
      ownedSet.add(r.pack_key);
    }
    const pRow = db.prepare(`SELECT active_entry_pack_key FROM Profiles WHERE user_id = ?`).get(uid) as
      | { active_entry_pack_key?: string }
      | undefined;
    activePackKey = pRow?.active_entry_pack_key || '';
  }

  res.json({
    packs: packs.map((p) => ({
      ...p,
      owned: ownedSet.has(p.pack_key),
      active: activePackKey === p.pack_key,
    })),
    activePackKey,
  });
});

router.post('/store/entry-packs/:key/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const keyParam = String(req.params.key || '').trim();
  const pack = db
    .prepare(`SELECT * FROM EntryMessagePacks WHERE (pack_key = ? OR id = ?) AND is_active = 1 LIMIT 1`)
    .get(keyParam, Number(keyParam) || -1) as
    | { id: number; pack_key: string; name: string; price_coins: number }
    | undefined;
  if (!pack) {
    res.status(404).json({ error: 'باقة رسالة الدخول غير موجودة' });
    return;
  }

  try {
    db.transaction(() => {
      const already = db
        .prepare(`SELECT 1 FROM UserEntryMessagePacks WHERE user_id = ? AND pack_key = ?`)
        .get(uid, pack.pack_key);
      if (already) throw new Error('تمتلك باقة رسالة الدخول هذه بالفعل');

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as
        | { balance: number }
        | undefined;
      if (!wallet || wallet.balance < pack.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء باقة رسالة الدخول');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        pack.price_coins,
        pack.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(pack.price_coins, now);
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'entry_pack', ?, ?)`
      ).run(uid, -pack.price_coins, `شراء باقة دخول: ${pack.name}`, pack.id);
      db.prepare(`INSERT INTO UserEntryMessagePacks (user_id, pack_key, purchased_at) VALUES (?, ?, ?)`).run(
        uid,
        pack.pack_key,
        now
      );
      db.prepare(`UPDATE Profiles SET active_entry_pack_key = ?, has_diamond_frame = 1 WHERE user_id = ?`).run(
        pack.pack_key,
        uid
      );
    })();

    createNotification(
      uid,
      'store',
      'تم تفعيل رسالة دخول جديدة!',
      `عند دخولك أي غرفة ستظهر رسالة "${pack.name}" المميزة أمام الجميع.`,
      'chat'
    );
    res.json({ ok: true, packKey: pack.pack_key });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// VIP Purchasable Special IDs (ID 1 is reserved permanently for Site Owner)
router.get('/store/special-ids', optionalAuth, (_req, res) => {
  const specialIds = db
    .prepare(
      `SELECT sid.*, sid.sold_to_user_id as buyer_user_id, p.display_name as buyer_name,
              p.display_name as owner_display_name, u.username as owner_username
       FROM SpecialIds sid
       LEFT JOIN Users u ON u.id = sid.sold_to_user_id
       LEFT JOIN Profiles p ON p.user_id = sid.sold_to_user_id
       ORDER BY sid.is_sold ASC, sid.is_featured_offer DESC, sid.code_id ASC`
    )
    .all();
  res.json({ specialIds });
});

router.post('/store/special-ids/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  if (req.authUser!.is_site_owner === 1) {
    res.status(403).json({ error: 'حساب مالك الموقع يحمل المعرّف الحصري #1 ولا يمكن تغييره' });
    return;
  }

  const sidId = Number(req.params.id);
  const special = db.prepare(`SELECT * FROM SpecialIds WHERE id = ?`).get(sidId) as
    | { id: number; code_id: number; label: string; price_coins: number; is_sold: number }
    | undefined;
  if (!special) {
    res.status(404).json({ error: 'الرقم المميز غير موجود' });
    return;
  }
  if (special.code_id === 1) {
    res.status(403).json({ error: 'الرقم #1 حصري لمالك الموقع فقط' });
    return;
  }

  try {
    db.transaction(() => {
      const current = db.prepare(`SELECT is_sold FROM SpecialIds WHERE id = ?`).get(special.id) as { is_sold: number };
      if (current.is_sold === 1) throw new Error('تم شراء هذا المعرّف المميز مسبقاً');

      const taken = db.prepare(`SELECT id FROM Users WHERE public_id = ?`).get(special.code_id) as { id: number } | undefined;
      if (taken) throw new Error('هذا المعرّف مستخدم بالفعل');

      const wallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(uid) as { balance: number } | undefined;
      if (!wallet || wallet.balance < special.price_coins) {
        throw new Error('رصيد العملات غير كافٍ لشراء هذا المعرّف المميز');
      }

      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        special.price_coins,
        special.price_coins,
        now,
        uid
      );
      db.prepare(`UPDATE PlatformWallet SET balance = balance + ?, updated_at = ? WHERE id = 1`).run(
        special.price_coins,
        now
      );
      db.prepare(
        `INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'special_id', ?, ?)`
      ).run(uid, -special.price_coins, `شراء ID مميز #${special.code_id}`, special.id);

      db.prepare(`UPDATE SpecialIds SET is_sold = 1, sold_to_user_id = ?, sold_at = ? WHERE id = ?`).run(uid, now, special.id);
      db.prepare(`UPDATE Users SET public_id = ? WHERE id = ?`).run(special.code_id, uid);
      db.prepare(`UPDATE Profiles SET has_diamond_frame = 1 WHERE user_id = ?`).run(uid);
    })();

    createNotification(
      uid,
      'store',
      `مبروك! حصلت على المعرّف #${special.code_id}`,
      `تم تحديث معرّف حسابك الرسمي إلى #${special.code_id} (${special.label}) في كافة أنحاء خيمتنا!`,
      'profile'
    );
    res.json({ ok: true, public_id: special.code_id });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Direct P2P Coin Transfer from Chat / Online Users
router.post('/wallet/transfer', requireAuth, (req: AuthedRequest, res) => {
  const senderId = req.authUser!.id;
  const { receiverId, amount, roomId } = req.body as {
    receiverId?: number;
    amount?: number;
    roomId?: number | null;
  };
  const tid = Number(receiverId);
  const transferAmt = Math.floor(Number(amount) || 0);
  if (!tid || tid === senderId) {
    res.status(400).json({ error: 'يرجى تحديد مستلم صالح غير حسابك' });
    return;
  }
  if (transferAmt < 1 || transferAmt > 50000) {
    res.status(400).json({ error: 'المبلغ يجب أن يكون بين 1 و 50000 عملة' });
    return;
  }

  const receiver = db
    .prepare(`SELECT u.id, p.display_name FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ? AND u.status != 'banned'`)
    .get(tid) as { id: number; display_name: string } | undefined;
  if (!receiver) {
    res.status(404).json({ error: 'العضو المستقبل غير موجود' });
    return;
  }
  const senderProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(senderId) as { display_name: string };

  try {
    db.transaction(() => {
      const senderWallet = db.prepare(`SELECT balance FROM Wallets WHERE user_id = ?`).get(senderId) as { balance: number } | undefined;
      if (!senderWallet || senderWallet.balance < transferAmt) {
        throw new Error('رصيد العملات غير كافٍ لإتمام التحويل');
      }
      const now = Date.now();
      db.prepare(`UPDATE Wallets SET balance = balance - ?, total_spent = total_spent + ?, updated_at = ? WHERE user_id = ?`).run(
        transferAmt,
        transferAmt,
        now,
        senderId
      );
      db.prepare(`INSERT OR IGNORE INTO Wallets (user_id, balance) VALUES (?, 0)`).run(tid);
      db.prepare(`UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`).run(
        transferAmt,
        transferAmt,
        now,
        tid
      );
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'transfer_out', ?, ?)`).run(
        senderId,
        -transferAmt,
        `تحويل عملات إلى ${receiver.display_name}`,
        tid
      );
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description, ref_id) VALUES (?, ?, 'transfer_in', ?, ?)`).run(
        tid,
        transferAmt,
        `استلام عملات من ${senderProf.display_name}`,
        senderId
      );
    })();

    createNotification(
      tid,
      'wallet_transfer',
      'وصلك تحويل عملات!',
      `أرسل لك ${senderProf.display_name} مبلغ ${transferAmt} عملة إلى محفظتك.`,
      'store',
      senderId
    );

    if (roomId) {
      const msgText = `🪙 أرسل ${senderProf.display_name} هدية مالية (${transferAmt} عملة) إلى ${receiver.display_name}!`;
      const msgInfo = db
        .prepare(`INSERT INTO Messages (room_id, user_id, content, message_type) VALUES (?, NULL, ?, 'system')`)
        .run(Number(roomId), msgText);
      broadcastAll('message:new', {
        id: Number(msgInfo.lastInsertRowid),
        room_id: Number(roomId),
        user_id: null,
        content: msgText,
        message_type: 'system',
        is_pinned: 0,
        is_edited: 0,
        created_at: Date.now(),
      });
    }

    res.json({ ok: true, amount: transferAmt, receiverName: receiver.display_name });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ======================== LEVELS, BADGES, TASKS ========================
router.get('/levels', (_req, res) => {
  const levels = db.prepare(`SELECT * FROM Levels ORDER BY id ASC`).all();
  res.json({ levels });
});

router.get('/badges', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const badges = db.prepare(`SELECT * FROM Badges ORDER BY id ASC`).all() as Array<Record<string, unknown>>;
  const ownedMap = new Map<number, number>();
  if (uid) {
    const owned = db.prepare(`SELECT badge_id, awarded_at FROM UserBadges WHERE user_id = ?`).all(uid) as Array<{
      badge_id: number;
      awarded_at: number;
    }>;
    for (const o of owned) ownedMap.set(o.badge_id, o.awarded_at);
  }

  const sanitized = badges.map((b) => {
    const ownedAt = ownedMap.get(Number(b.id)) || null;
    if (b.is_secret === 1 && !ownedAt) {
      return {
        ...b,
        description: 'وسام سري — تنكشف تفاصيله عند فتحه',
        condition_type: 'secret',
        condition_value: 0,
        owned_at: null,
      };
    }
    return { ...b, owned_at: ownedAt };
  });
  res.json({ badges: sanitized });
});

router.get('/tasks', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const tasks = db.prepare(`SELECT * FROM Tasks WHERE is_active = 1 ORDER BY id ASC`).all() as Array<Record<string, unknown>>;
  const enriched = tasks.map((t) => {
    const pKey = getPeriodKey(String(t.frequency));
    const ut = db
      .prepare(`SELECT progress, completed_at, claimed_at FROM UserTasks WHERE user_id = ? AND task_id = ? AND period_key = ?`)
      .get(uid, t.id, pKey) as { progress: number; completed_at: number | null; claimed_at: number | null } | undefined;
    if (t.is_secret === 1 && !ut?.completed_at) {
      return {
        ...t,
        title: 'مهمة سرية غامضة',
        description: 'تظهر شروط هذه المهمة بعد إنجازها تلقائياً أثناء تفاعلك في خيمتنا.',
        progress: ut?.progress || 0,
        completed_at: null,
        claimed_at: null,
      };
    }
    return {
      ...t,
      progress: ut?.progress || 0,
      completed_at: ut?.completed_at || null,
      claimed_at: ut?.claimed_at || null,
    };
  });
  res.json({ tasks: enriched });
});

router.post('/tasks/:id/claim', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const taskId = Number(req.params.id);
  const task = db.prepare(`SELECT * FROM Tasks WHERE id = ?`).get(taskId) as
    | { id: number; title: string; frequency: string; reward_coins: number; reward_xp: number; reward_badge_id: number | null }
    | undefined;
  if (!task) {
    res.status(404).json({ error: 'المهمة غير موجودة' });
    return;
  }

  const pKey = getPeriodKey(task.frequency);
  const claimed = db.transaction(() => {
    const ut = db
      .prepare(`SELECT * FROM UserTasks WHERE user_id = ? AND task_id = ? AND period_key = ?`)
      .get(uid, task.id, pKey) as { id: number; completed_at: number | null; claimed_at: number | null } | undefined;
    if (!ut || !ut.completed_at) throw new Error('لم يتم إكمال هذه المهمة بعد');
    if (ut.claimed_at) throw new Error('تم استلام مكافأة هذه المهمة مسبقاً');

    const now = Date.now();
    db.prepare(`UPDATE UserTasks SET claimed_at = ? WHERE id = ?`).run(now, ut.id);
    if (task.reward_coins > 0) {
      db.prepare(`UPDATE Wallets SET balance = balance + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?`).run(
        task.reward_coins,
        task.reward_coins,
        now,
        uid
      );
      db.prepare(`INSERT INTO WalletTransactions (user_id, amount, type, description) VALUES (?, ?, 'task_reward', ?)`).run(
        uid,
        task.reward_coins,
        `مكافأة مهمة: ${task.title}`
      );
    }
    if (task.reward_badge_id) {
      db.prepare(`INSERT OR IGNORE INTO UserBadges (user_id, badge_id) VALUES (?, ?)`).run(uid, task.reward_badge_id);
    }
    return true;
  });

  try {
    claimed();
    addXpAndCheckLevel(uid, task.reward_xp);
    evaluateBadges(uid);
    res.json({ ok: true, reward_coins: task.reward_coins, reward_xp: task.reward_xp });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ======================== COMPETITIONS ========================
function hydrateCompetitionRow(c: Record<string, unknown>, uid: number | null) {
  let questions: Array<{ id: number; q: string; options: string[] }> = [];
  try {
    const parsed = JSON.parse(String(c.questions_json || '[]')) as Array<{ id: number; q: string; options: string[] }>;
    // Never leak correct answer indexes to clients before submission
    questions = parsed.map((q) => ({ id: q.id, q: q.q, options: q.options }));
  } catch {
    questions = [];
  }

  const participantsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM CompetitionParticipants WHERE competition_id = ?`).get(c.id) as { c: number }
  ).c;
  const myEntry = uid
    ? db.prepare(`SELECT * FROM CompetitionParticipants WHERE competition_id = ? AND user_id = ?`).get(c.id, uid)
    : null;
  const topResults = db
    .prepare(
      `SELECT cp.user_id, cp.score, cp.correct_count, cp.time_taken_ms, cp.submitted_at, u.username, p.display_name, p.avatar_url
       FROM CompetitionParticipants cp
       INNER JOIN Users u ON u.id = cp.user_id
       INNER JOIN Profiles p ON p.user_id = u.id
       WHERE cp.competition_id = ? AND cp.submitted_at IS NOT NULL
       ORDER BY cp.score DESC, cp.time_taken_ms ASC LIMIT 10`
    )
    .all(c.id);

  let winnerInfo: {
    winner_name?: string;
    winner_username?: string;
    winner_avatar?: string;
  } = {};
  if (c.approved_winner_id) {
    const w = db
      .prepare(
        `SELECT u.username, p.display_name, p.avatar_url FROM Users u INNER JOIN Profiles p ON p.user_id = u.id WHERE u.id = ?`
      )
      .get(c.approved_winner_id) as { username: string; display_name: string; avatar_url: string } | undefined;
    if (w) {
      winnerInfo = {
        winner_name: w.display_name,
        winner_username: w.username,
        winner_avatar: w.avatar_url,
      };
    }
  }

  const roomRow = c.room_id
    ? (db.prepare(`SELECT name FROM Rooms WHERE id = ?`).get(c.room_id) as { name: string } | undefined)
    : undefined;

  return {
    ...c,
    room_name: roomRow?.name || null,
    question_preview: String(c.winning_question || questions[0]?.q || ''),
    ...winnerInfo,
    questions_json: undefined,
    questions,
    participantsCount,
    myEntry,
    topResults,
  };
}

router.get('/competitions', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const rows = db.prepare(`SELECT * FROM Competitions ORDER BY id DESC`).all() as Array<Record<string, unknown>>;
  res.json({
    competitions: rows.map((c) => hydrateCompetitionRow(c, uid)),
    serverNowMs: Date.now(),
  });
});

router.get('/competitions/room-banner/:roomId', optionalAuth, (req: AuthedRequest, res) => {
  const roomId = Number(req.params.roomId);
  const uid = req.authUser?.id || null;
  const now = Date.now();

  const activeRow = db
    .prepare(
      `SELECT * FROM Competitions
       WHERE status = 'active' AND end_at > ? AND (room_id = ? OR room_id IS NULL)
       ORDER BY CASE WHEN room_id = ? THEN 0 ELSE 1 END,
                CASE WHEN start_at <= ? THEN 0 ELSE 1 END,
                start_at ASC, id DESC
       LIMIT 1`
    )
    .get(now, roomId, roomId, now) as Record<string, unknown> | undefined;

  const recentWinnerRow = db
    .prepare(
      `SELECT * FROM Competitions
       WHERE approved_winner_id IS NOT NULL AND winner_payout_done = 1 AND (room_id = ? OR room_id IS NULL)
       ORDER BY winner_approved_at DESC, id DESC
       LIMIT 1`
    )
    .get(roomId) as Record<string, unknown> | undefined;

  res.json({
    activeCompetition: activeRow ? hydrateCompetitionRow(activeRow, uid) : null,
    latestApprovedWinner: recentWinnerRow ? hydrateCompetitionRow(recentWinnerRow, uid) : null,
    serverNowMs: now,
  });
});

router.post('/competitions/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const compId = Number(req.params.id);
  const uid = req.authUser!.id;
  const now = Date.now();
  const comp = db.prepare(`SELECT * FROM Competitions WHERE id = ?`).get(compId) as
    | { id: number; status: string; max_participants: number; start_at: number; end_at: number }
    | undefined;
  if (!comp || comp.status !== 'active') {
    res.status(400).json({ error: 'هذه المسابقة غير متاحة حالياً' });
    return;
  }
  if (now < comp.start_at) {
    res.status(400).json({ error: 'لم يحن موعد بدء المسابقة بعد — يرجى الانتظار حتى الموعد المحدد' });
    return;
  }
  if (comp.end_at < now) {
    res.status(400).json({ error: 'انتهى وقت هذه المسابقة' });
    return;
  }
  const count = (db.prepare(`SELECT COUNT(*) as c FROM CompetitionParticipants WHERE competition_id = ?`).get(compId) as { c: number }).c;
  if (count >= comp.max_participants) {
    res.status(400).json({ error: 'اكتمل العدد الأقصى للمشاركين' });
    return;
  }
  db.prepare(`INSERT OR IGNORE INTO CompetitionParticipants (competition_id, user_id) VALUES (?, ?)`).run(compId, uid);
  advanceTaskProgress(uid, 'competition_join', 1);
  evaluateBadges(uid);
  res.json({ ok: true });
});

router.post('/competitions/:id/submit', requireAuth, (req: AuthedRequest, res) => {
  const compId = Number(req.params.id);
  const uid = req.authUser!.id;
  const { answers } = req.body as { answers?: Record<string, number> };
  const now = Date.now();

  const comp = db.prepare(`SELECT * FROM Competitions WHERE id = ?`).get(compId) as
    | {
        id: number;
        title: string;
        status: string;
        start_at: number;
        end_at: number;
        questions_json: string;
        reward_coins: number;
        reward_xp: number;
        approved_winner_id: number | null;
      }
    | undefined;
  if (!comp || comp.status !== 'active') {
    res.status(400).json({ error: 'المسابقة مغلقة' });
    return;
  }
  if (now < comp.start_at) {
    res.status(400).json({ error: 'المسابقة لم تبدأ بعد' });
    return;
  }
  if (now > comp.end_at) {
    res.status(400).json({ error: 'انتهى وقت المسابقة' });
    return;
  }

  const entry = db
    .prepare(`SELECT * FROM CompetitionParticipants WHERE competition_id = ? AND user_id = ?`)
    .get(compId, uid) as { id: number; joined_at: number; submitted_at: number | null } | undefined;
  if (!entry) {
    res.status(400).json({ error: 'يرجى الانضمام للمسابقة أولاً' });
    return;
  }
  if (entry.submitted_at) {
    res.status(409).json({ error: 'تم تسجيل إجابتك مسبقاً — لا يمكن تكرار المحاولة' });
    return;
  }

  const questions = JSON.parse(comp.questions_json) as Array<{ id: number; q?: string; answer: number }>;
  let correctCount = 0;
  for (const q of questions) {
    if (answers && Number(answers[String(q.id)]) === q.answer) {
      correctCount++;
    }
  }
  const timeTakenMs = Math.max(1000, now - entry.joined_at);
  const speedBonus = Math.max(0, Math.min(50, Math.round(50 - timeTakenMs / 4000)));
  const score = correctCount * 100 + (correctCount > 0 ? speedBonus : 0);

  db.transaction(() => {
    db.prepare(
      `UPDATE CompetitionParticipants SET score = ?, correct_count = ?, time_taken_ms = ?, submitted_at = ? WHERE id = ?`
    ).run(score, correctCount, timeTakenMs, now, entry.id);

    // Track top scorer candidate automatically while keeping official coin prize payout for Admin approval
    const topCandidate = db
      .prepare(
        `SELECT user_id FROM CompetitionParticipants
         WHERE competition_id = ? AND submitted_at IS NOT NULL
         ORDER BY score DESC, time_taken_ms ASC LIMIT 1`
      )
      .get(compId) as { user_id: number } | undefined;
    if (topCandidate && !comp.approved_winner_id) {
      db.prepare(`UPDATE Competitions SET winner_user_id = ? WHERE id = ?`).run(topCandidate.user_id, compId);
    }
  })();

  addXpAndCheckLevel(uid, Math.max(15, correctCount * 20));
  evaluateBadges(uid);
  broadcastAll('competition:updated', { competitionId: compId });
  res.json({
    score,
    correctCount,
    totalQuestions: questions.length,
    timeTakenMs,
    pendingApproval: true,
    message: 'تم تسجيل إجابتك في لوحة المسابقات! بانتظار اعتماد الفائز وتحويل الجائزة من الإدارة.',
  });
});

// ======================== LEADERBOARDS ========================
router.get('/leaderboards', (req, res) => {
  const period = typeof req.query.period === 'string' ? req.query.period : 'all';
  let sinceMs = 0;
  const now = Date.now();
  if (period === 'daily') sinceMs = now - 86400000;
  else if (period === 'weekly') sinceMs = now - 7 * 86400000;
  else if (period === 'monthly') sinceMs = now - 30 * 86400000;
  else if (period === 'yearly') sinceMs = now - 365 * 86400000;

  const baseSelect = `
    SELECT u.id, u.username, u.total_stay_seconds,
           p.display_name, p.avatar_url,
           l.name as level_name, l.color as level_color,
           ue.xp,
           w.balance as coins_balance,
           (SELECT COUNT(*) FROM Messages m WHERE m.user_id = u.id AND m.is_deleted = 0 AND m.created_at >= ?) as messages_count,
           (SELECT COUNT(*) FROM UserBadges ub WHERE ub.user_id = u.id AND ub.awarded_at >= ?) as badges_count,
           (SELECT COUNT(*) FROM GiftTransactions gt WHERE gt.sender_id = u.id AND gt.created_at >= ?) as gifts_sent_count,
           (SELECT COUNT(*) FROM GiftTransactions gt WHERE gt.receiver_id = u.id AND gt.created_at >= ?) as gifts_received_count,
           (SELECT COUNT(*) FROM CompetitionResults cr WHERE cr.user_id = u.id AND cr.rank = 1 AND cr.awarded_at >= ?) as comp_wins_count,
           (SELECT COUNT(*) FROM UserTasks ut WHERE ut.user_id = u.id AND ut.completed_at IS NOT NULL AND ut.completed_at >= ?) as tasks_count,
           (SELECT COUNT(*) FROM ModerationLogs ml WHERE ml.actor_user_id = u.id AND ml.created_at >= ?) as mod_actions_count,
           (SELECT r.name FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_name,
           (SELECT r.color FROM Roles r INNER JOIN UserRoles ur ON ur.role_id = r.id WHERE ur.user_id = u.id ORDER BY r.sort_order ASC LIMIT 1) as role_color
    FROM Users u
    INNER JOIN Profiles p ON p.user_id = u.id
    LEFT JOIN UserExperience ue ON ue.user_id = u.id
    LEFT JOIN Levels l ON l.id = ue.current_level_id
    LEFT JOIN Wallets w ON w.user_id = u.id
    WHERE u.status != 'banned'
  `;

  const allUsers = db.prepare(baseSelect).all(sinceMs, sinceMs, sinceMs, sinceMs, sinceMs, sinceMs, sinceMs) as Array<
    Record<string, unknown>
  >;

  const topBy = (key: string, limit = 10) =>
    [...allUsers]
      .sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0))
      .slice(0, limit);

  const moderators = allUsers.filter((u) => {
    const rn = String(u.role_name || '');
    return rn.includes('مشرف') || rn.includes('أدمن') || rn.includes('مدير') || rn.includes('مالك');
  });
  const topModBy = (key: string) =>
    [...moderators]
      .sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0))
      .slice(0, 10);

  res.json({
    users: {
      most_active: [...allUsers]
        .sort((a, b) => Number(b.xp || 0) + Number(b.messages_count || 0) * 5 - (Number(a.xp || 0) + Number(a.messages_count || 0) * 5))
        .slice(0, 10),
      longest_stay: topBy('total_stay_seconds'),
      most_messages: topBy('messages_count'),
      highest_level: topBy('xp'),
      most_badges: topBy('badges_count'),
      most_gifts_sent: topBy('gifts_sent_count'),
      most_gifts_received: topBy('gifts_received_count'),
      most_comp_wins: topBy('comp_wins_count'),
      most_tasks: topBy('tasks_count'),
      richest_coins: topBy('coins_balance'),
    },
    moderators: {
      best_mod: topModBy('mod_actions_count'),
      most_active_mod: topModBy('xp'),
      most_helpful_mod: topModBy('messages_count'),
      most_rooms_mod: topModBy('mod_actions_count'),
      highest_rated_mod: topModBy('badges_count'),
    },
  });
});

// ======================== ADS ========================
router.get('/ads/active', (req, res) => {
  const placement = typeof req.query.placement === 'string' ? req.query.placement : null;
  const now = Date.now();
  const rows = placement
    ? db
        .prepare(`SELECT * FROM Ads WHERE is_active = 1 AND placement = ? AND starts_at <= ? AND ends_at >= ? ORDER BY id DESC LIMIT 3`)
        .all(placement, now, now)
    : db
        .prepare(`SELECT * FROM Ads WHERE is_active = 1 AND starts_at <= ? AND ends_at >= ? ORDER BY id DESC LIMIT 10`)
        .all(now, now);

  for (const ad of rows as Array<{ id: number }>) {
    db.prepare(`UPDATE Ads SET impressions = impressions + 1 WHERE id = ?`).run(ad.id);
  }
  res.json({ ads: rows });
});

router.post('/ads/:id/click', (req, res) => {
  db.prepare(`UPDATE Ads SET clicks = clicks + 1 WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// ======================== JOD COIN PACKAGES & FIRST-10 BUNDLE ========================
router.get('/store/jod-packages', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const rows = db
    .prepare(`SELECT * FROM JodCoinPackages WHERE is_active = 1 ORDER BY sort_order ASC, price_jod ASC, id ASC`)
    .all() as Array<Record<string, unknown>>;

  const packages = rows.map((r) => ({
    ...r,
    chat_perks: parsePerksJson(String(r.chat_perks_json || '[]')),
  }));

  const ownedChatPerks = uid ? getUserChatPerks(uid) : [];
  const myOrders = uid
    ? db
        .prepare(`SELECT * FROM JodPurchaseOrders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
        .all(uid)
    : [];

  res.json({
    packages,
    perksCatalog: CHAT_PERKS_CATALOG,
    ownedChatPerks,
    myOrders,
  });
});

router.post('/store/jod-packages/:id/order', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const pkgId = Number(req.params.id);
  const { payment_method, payment_reference, user_note } = req.body as {
    payment_method?: string;
    payment_reference?: string;
    user_note?: string;
  };

  const pkg = db
    .prepare(`SELECT * FROM JodCoinPackages WHERE id = ? AND is_active = 1`)
    .get(pkgId) as
    | { id: number; title: string; coins_amount: number; bonus_coins: number; price_jod: number }
    | undefined;
  if (!pkg) {
    res.status(404).json({ error: 'باقة الدينار الأردني المطلوبة غير موجودة' });
    return;
  }

  const totalCoins = Number(pkg.coins_amount || 0) + Number(pkg.bonus_coins || 0);
  const cleanMethod = (typeof payment_method === 'string' && payment_method.trim() ? payment_method.trim() : 'CliQ').slice(0, 60);
  const cleanRef = (typeof payment_reference === 'string' ? payment_reference.trim() : '').slice(0, 120);
  const cleanNote = (typeof user_note === 'string' ? user_note.trim() : '').slice(0, 300);

  const info = db
    .prepare(
      `INSERT INTO JodPurchaseOrders (
        user_id, order_type, ref_id, title, amount_jod, coins_to_grant, payment_method, payment_reference, user_note, status
      ) VALUES (?, 'jod_coin', ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(uid, pkg.id, pkg.title, pkg.price_jod, totalCoins, cleanMethod, cleanRef, cleanNote);

  const orderId = Number(info.lastInsertRowid);
  const senderProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as
    | { display_name: string }
    | undefined;
  const owner = db.prepare(`SELECT id FROM Users WHERE is_site_owner = 1 LIMIT 1`).get() as { id: number } | undefined;
  if (owner && owner.id !== uid) {
    createNotification(
      owner.id,
      'store_order',
      `💳 طلب شحن جديد (${pkg.price_jod} د.أ)`,
      `طلب ${senderProf?.display_name || req.authUser!.username} شراء "${pkg.title}" عبر ${cleanMethod}.`,
      'admin-gifts',
      orderId
    );
  }

  res.status(201).json({
    ok: true,
    order: db.prepare(`SELECT * FROM JodPurchaseOrders WHERE id = ?`).get(orderId),
  });
});

router.get('/store/first-ten', optionalAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser?.id || null;
  const rows = db
    .prepare(`SELECT * FROM FirstTenPackages WHERE is_active = 1 ORDER BY id ASC`)
    .all() as Array<Record<string, unknown>>;

  const packages = rows.map((r) => {
    const pkgId = Number(r.id);
    const maxP = Number(r.max_purchases || 10);
    const curP = Number(r.purchases_count || 0);
    const myPurchase = uid
      ? (db
          .prepare(`SELECT slot_number FROM FirstTenPurchases WHERE package_id = ? AND user_id = ?`)
          .get(pkgId, uid) as { slot_number: number } | undefined)
      : undefined;
    return {
      ...r,
      chat_perks: parsePerksJson(String(r.chat_perks_json || '[]')),
      remaining_slots: Math.max(0, maxP - curP),
      purchased_by_me: Boolean(myPurchase),
      my_slot_number: myPurchase?.slot_number || null,
    };
  });

  res.json({ packages });
});

router.post('/store/first-ten/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const pkgId = Number(req.params.id);
  try {
    const result = fulfillFirstTenPackageForUser({
      packageId: pkgId,
      userId: uid,
      chargeCoins: true,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.post('/store/first-ten/:id/order', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const pkgId = Number(req.params.id);
  const { payment_method, payment_reference, user_note } = req.body as {
    payment_method?: string;
    payment_reference?: string;
    user_note?: string;
  };

  const pkg = db
    .prepare(`SELECT * FROM FirstTenPackages WHERE id = ? AND is_active = 1`)
    .get(pkgId) as
    | { id: number; title: string; price_jod: number; coins_reward: number; max_purchases: number; purchases_count: number }
    | undefined;
  if (!pkg) {
    res.status(404).json({ error: 'باقة أوائل المشتركين غير موجودة' });
    return;
  }
  if (pkg.purchases_count >= pkg.max_purchases) {
    res.status(400).json({ error: `نفدت جميع المقاعد المخصصة لأول ${pkg.max_purchases} مشتركين بالشراء!` });
    return;
  }
  const already = db
    .prepare(`SELECT slot_number FROM FirstTenPurchases WHERE package_id = ? AND user_id = ?`)
    .get(pkg.id, uid) as { slot_number: number } | undefined;
  if (already) {
    res.status(400).json({ error: `لقد حصلت بالفعل على هذه الباقة (مقعد #${already.slot_number})` });
    return;
  }

  const existingPending = db
    .prepare(
      `SELECT id FROM JodPurchaseOrders WHERE user_id = ? AND order_type = 'first_ten' AND ref_id = ? AND status = 'pending'`
    )
    .get(uid, pkg.id);
  if (existingPending) {
    res.status(400).json({ error: 'لديك طلب قيد المراجعة بالفعل لهذه الباقة الحصرية' });
    return;
  }

  const cleanMethod = (typeof payment_method === 'string' && payment_method.trim() ? payment_method.trim() : 'CliQ').slice(0, 60);
  const cleanRef = (typeof payment_reference === 'string' ? payment_reference.trim() : '').slice(0, 120);
  const cleanNote = (typeof user_note === 'string' ? user_note.trim() : '').slice(0, 300);

  const info = db
    .prepare(
      `INSERT INTO JodPurchaseOrders (
        user_id, order_type, ref_id, title, amount_jod, coins_to_grant, payment_method, payment_reference, user_note, status
      ) VALUES (?, 'first_ten', ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(uid, pkg.id, pkg.title, pkg.price_jod, pkg.coins_reward, cleanMethod, cleanRef, cleanNote);

  const orderId = Number(info.lastInsertRowid);
  const senderProf = db.prepare(`SELECT display_name FROM Profiles WHERE user_id = ?`).get(uid) as
    | { display_name: string }
    | undefined;
  const owner = db.prepare(`SELECT id FROM Users WHERE is_site_owner = 1 LIMIT 1`).get() as { id: number } | undefined;
  if (owner && owner.id !== uid) {
    createNotification(
      owner.id,
      'store_order',
      `👑 طلب باقة أول 10 مشتركين (${pkg.price_jod} د.أ)`,
      `طلب ${senderProf?.display_name || req.authUser!.username} حجز مقعد في "${pkg.title}" عبر ${cleanMethod}.`,
      'admin-gifts',
      orderId
    );
  }

  res.status(201).json({
    ok: true,
    order: db.prepare(`SELECT * FROM JodPurchaseOrders WHERE id = ?`).get(orderId),
  });
});

export default router;
