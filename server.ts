import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, initSchema, uploadsDir } from './server/db.ts';
import { seedCatalogData } from './server/seed.ts';
import { getSynchronizedRadioSnapshot, startRadioScheduler } from './server/engine.ts';
import { initWebSocketServer } from './server/ws.ts';
import authAndUsersRouter from './server/routes/authAndUsers.ts';
import chatAndRoomsRouter from './server/routes/chatAndRooms.ts';
import radioAndStoreRouter from './server/routes/radioAndStore.ts';
import adminRouter from './server/routes/admin.ts';
import broadcastRouter from './server/routes/broadcast.ts';
import { requireSiteOwner } from './server/auth.ts';
import { ensureAllTracksOptimized } from './server/audioOptimizer.ts';
import { ensureOfficialPromoTrack } from './server/radioPromo.ts';
import { ensureCuratedKheimtnaTracks } from './server/radioCatalogCurated.ts';
import { buildSourceZipBuffer, collectProjectSourceFiles } from './server/sourceExport.ts';

async function bootstrap() {
  initSchema();
  seedCatalogData();
  startRadioScheduler();
  setImmediate(() => {
    ensureAllTracksOptimized()
      .then(() => ensureOfficialPromoTrack())
      .then(() => ensureCuratedKheimtnaTracks())
      .catch(() => {});
  });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Baseline security headers (iframe-compatible)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'microphone=(self)');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Serve public assets (/images/*, /avatars/*, PWA icons) with browser caching in both dev and production
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use('/images', express.static(path.resolve(publicDir, 'images'), { maxAge: '7d', etag: true }));
    app.use('/avatars', express.static(path.resolve(publicDir, 'avatars'), { maxAge: '7d', etag: true }));
    app.use(express.static(publicDir, { maxAge: '7d', etag: true, index: false }));
  }

  // Safely serve uploaded media & audio with cache headers
  app.use('/uploads', (req, res) => {
    const cleanRel = req.path.replace(/^\/+/, '');
    const resolved = path.resolve(uploadsDir, cleanRel);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    res.sendFile(resolved);
  });

  app.get('/api/health', (_req, res) => {
    try {
      const usersCount = (db.prepare(`SELECT COUNT(*) as c FROM Users`).get() as { c: number }).c;
      const roomsCount = (db.prepare(`SELECT COUNT(*) as c FROM Rooms`).get() as { c: number }).c;
      res.json({ ok: true, db: 'sqlite', usersCount, roomsCount, time: Date.now() });
    } catch {
      res.status(500).json({ ok: false, error: 'Database unavailable' });
    }
  });

  // Restrict full source archive downloads exclusively to the authenticated Site Owner
  app.get('/api/source-manifest', requireSiteOwner, (_req, res) => {
    try {
      const files = collectProjectSourceFiles();
      res.json({
        fileCount: files.length,
        totalBytes: files.reduce((sum, f) => sum + f.size, 0),
        files: files.map((f) => ({ path: f.relPath, size: f.size })),
      });
    } catch {
      res.status(500).json({ error: 'تعذر قراءة قائمة ملفات المشروع.' });
    }
  });

  app.get('/api/source-archive', requireSiteOwner, (_req, res) => {
    try {
      const { buffer, fileCount } = buildSourceZipBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="kheimtna-full-source.zip"');
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('X-Source-Files-Count', String(fileCount));
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(buffer);
    } catch (err) {
      console.error('Source export error:', err);
      res.status(500).json({ error: 'تعذر إنشاء أرشيف السورس كود.' });
    }
  });

  app.use('/api', authAndUsersRouter);
  app.use('/api', chatAndRoomsRouter);
  app.use('/api', radioAndStoreRouter);
  app.use('/api/broadcast', broadcastRouter);
  app.use('/api/admin', adminRouter);

  const server = http.createServer(app);
  initWebSocketServer(server, () => getSynchronizedRadioSnapshot());

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`KHEIMTNA server running on http://0.0.0.0:${PORT}`);
  });

  const gracefulShutdown = () => {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start KHEIMTNA server:', err);
  process.exit(1);
});
