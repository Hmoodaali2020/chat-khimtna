import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { audioUploadsDir, db } from './db.ts';

const execFileAsync = promisify(execFile);

const MAX_DB_BLOB_BYTES = 55 * 1024 * 1024;
const FFMPEG_TIMEOUT_MS = 90_000;
const FFPROBE_TIMEOUT_MS = 15_000;

export function saveRawTrackBlobToDb(trackId: number, filePath: string, mimeType = 'audio/mpeg'): void {
  try {
    if (!fs.existsSync(filePath)) return;
    const size = fs.statSync(filePath).size;
    if (size <= 0 || size > MAX_DB_BLOB_BYTES) return;
    const buf = fs.readFileSync(filePath);
    db.prepare(
      `INSERT INTO RadioAudioBlobs (track_id, standard_data, standard_mime, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(track_id) DO UPDATE SET
         standard_data = excluded.standard_data,
         standard_mime = excluded.standard_mime,
         updated_at = excluded.updated_at`
    ).run(trackId, buf, mimeType || 'audio/mpeg', Date.now());
  } catch {
    // Non-fatal
  }
}

interface TrackRow {
  id: number;
  filename: string;
  file_path: string;
  mime_type: string;
  file_size: number;
  low_filename: string;
  low_file_size: number;
  is_pinned: number;
  duration_seconds: number;
}

function safeAudioPath(filename: string): string | null {
  if (!filename) return null;
  const resolved = path.resolve(audioUploadsDir, path.basename(filename));
  if (!resolved.startsWith(audioUploadsDir + path.sep)) return null;
  return resolved;
}

export async function probeAudioDuration(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: FFPROBE_TIMEOUT_MS }
    );
    const val = Number.parseFloat(stdout.trim());
    if (Number.isFinite(val) && val >= 2 && val <= 36_000) {
      return Math.round(val);
    }
  } catch {
    // ffprobe optional fallback
  }
  return null;
}

async function transcodeToMp3(inputPath: string, outputPath: string, bitrate: '48k' | '96k', mono: boolean): Promise<boolean> {
  try {
    const args = [
      '-y',
      '-i',
      inputPath,
      '-vn',
      '-map_metadata',
      '-1',
      '-ac',
      mono ? '1' : '2',
      '-ar',
      mono ? '22050' : '44100',
      '-b:a',
      bitrate,
      '-f',
      'mp3',
      outputPath,
    ];
    await execFileAsync('ffmpeg', args, { timeout: FFMPEG_TIMEOUT_MS });
    return fs.existsSync(outputPath) && fs.statSync(outputPath).size > 256;
  } catch {
    if (fs.existsSync(outputPath)) {
      try {
        fs.unlinkSync(outputPath);
      } catch {
        // ignore cleanup failure
      }
    }
    return false;
  }
}

export function restoreTrackFileFromDb(trackId: number, variant: 'standard' | 'low'): string | null {
  const track = db
    .prepare(`SELECT id, filename, low_filename FROM RadioTracks WHERE id = ?`)
    .get(trackId) as { id: number; filename: string; low_filename: string } | undefined;
  if (!track) return null;

  const targetName = variant === 'low' && track.low_filename ? track.low_filename : track.filename;
  const targetPath = safeAudioPath(targetName);
  if (!targetPath) return null;

  if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 0) {
    return targetPath;
  }

  const blobRow = db
    .prepare(`SELECT standard_data, low_data FROM RadioAudioBlobs WHERE track_id = ?`)
    .get(trackId) as { standard_data: Buffer | null; low_data: Buffer | null } | undefined;
  if (!blobRow) return null;

  const buf = variant === 'low' ? blobRow.low_data || blobRow.standard_data : blobRow.standard_data;
  if (!buf || buf.length === 0) return null;

  fs.mkdirSync(audioUploadsDir, { recursive: true });
  fs.writeFileSync(targetPath, buf);
  return targetPath;
}

export async function optimizeRadioTrackFile(trackId: number): Promise<void> {
  const track = db
    .prepare(
      `SELECT id, filename, file_path, mime_type, file_size, low_filename, low_file_size, is_pinned, duration_seconds
       FROM RadioTracks WHERE id = ?`
    )
    .get(trackId) as TrackRow | undefined;

  if (!track) return;

  let srcPath = safeAudioPath(track.filename);
  if (!srcPath || !fs.existsSync(srcPath)) {
    srcPath = restoreTrackFileFromDb(trackId, 'standard');
  }
  if (!srcPath || !fs.existsSync(srcPath)) return;

  const probedDuration = await probeAudioDuration(srcPath);
  const effectiveDuration = probedDuration || Math.max(2, track.duration_seconds || 180);

  let stdFilename = track.filename;
  let stdPath = srcPath;
  let stdMime = track.mime_type || 'audio/mpeg';
  let stdSize = fs.statSync(srcPath).size;

  // Compress bloated standard files (> 128kbps ~ 16KB/sec, or uncompressed wav > 500KB) into crisp 96kbps fast-start MP3
  const bytesPerSec = stdSize / Math.max(1, effectiveDuration);
  const isUncompressedBig = path.extname(stdFilename).toLowerCase() === '.wav' && stdSize > 450 * 1024;
  if (bytesPerSec > 18_000 || isUncompressedBig) {
    const base = path.basename(stdFilename, path.extname(stdFilename)).replace(/\.std$/, '');
    const candidateStdName = `${base}.std.mp3`;
    const candidateStdPath = safeAudioPath(candidateStdName);
    if (candidateStdPath) {
      const ok = await transcodeToMp3(srcPath, candidateStdPath, '96k', false);
      if (ok) {
        const newSize = fs.statSync(candidateStdPath).size;
        if (newSize < stdSize) {
          if (stdPath !== candidateStdPath && fs.existsSync(stdPath)) {
            try {
              fs.unlinkSync(stdPath);
            } catch {
              // keep running
            }
          }
          stdFilename = candidateStdName;
          stdPath = candidateStdPath;
          stdMime = 'audio/mpeg';
          stdSize = newSize;
        } else {
          try {
            fs.unlinkSync(candidateStdPath);
          } catch {
            // ignore
          }
        }
      }
    }
  }

  // Generate ultra-light 48kbps mono stream for instant loading on slow internet connections
  let lowFilename = track.low_filename;
  let lowPath = safeAudioPath(lowFilename);
  let lowSize = lowPath && fs.existsSync(lowPath) ? fs.statSync(lowPath).size : 0;

  if (!lowPath || lowSize <= 0) {
    const base = path.basename(stdFilename, path.extname(stdFilename)).replace(/\.(std|low)$/, '');
    const candidateLowName = `${base}.low.mp3`;
    const candidateLowPath = safeAudioPath(candidateLowName);
    if (candidateLowPath) {
      const ok = await transcodeToMp3(stdPath, candidateLowPath, '48k', true);
      if (ok) {
        lowFilename = candidateLowName;
        lowPath = candidateLowPath;
        lowSize = fs.statSync(candidateLowPath).size;
      }
    }
  }

  db.prepare(
    `UPDATE RadioTracks
     SET filename = ?, file_path = ?, mime_type = ?, file_size = ?,
         low_filename = ?, low_file_size = ?, duration_seconds = ?, is_pinned = 1
     WHERE id = ?`
  ).run(
    stdFilename,
    `/uploads/audio/${stdFilename}`,
    stdMime,
    stdSize,
    lowFilename || '',
    lowSize || 0,
    effectiveDuration,
    trackId
  );

  // Back up standard & low audio streams directly inside SQLite so pinned tracks survive file resets
  try {
    const stdBuf = stdSize > 0 && stdSize <= MAX_DB_BLOB_BYTES ? fs.readFileSync(stdPath) : null;
    const lowBuf =
      lowPath && fs.existsSync(lowPath) && lowSize > 0 && lowSize <= MAX_DB_BLOB_BYTES
        ? fs.readFileSync(lowPath)
        : null;
    if (stdBuf || lowBuf) {
      db.prepare(
        `INSERT INTO RadioAudioBlobs (track_id, standard_data, low_data, standard_mime, low_mime, updated_at)
         VALUES (?, ?, ?, ?, 'audio/mpeg', ?)
         ON CONFLICT(track_id) DO UPDATE SET
           standard_data = COALESCE(excluded.standard_data, standard_data),
           low_data = COALESCE(excluded.low_data, low_data),
           standard_mime = excluded.standard_mime,
           updated_at = excluded.updated_at`
      ).run(trackId, stdBuf, lowBuf, stdMime, Date.now());
    }
  } catch {
    // Non-fatal if DB write limit reached
  }
}

let optimizationRunning = false;

export async function ensureAllTracksOptimized(): Promise<void> {
  if (optimizationRunning) return;
  optimizationRunning = true;
  try {
    const pending = db
      .prepare(
        `SELECT rt.id
         FROM RadioTracks rt
         LEFT JOIN RadioAudioBlobs ab ON ab.track_id = rt.id
         WHERE rt.low_filename = '' OR rt.low_file_size = 0 OR ab.track_id IS NULL
         ORDER BY rt.id ASC`
      )
      .all() as Array<{ id: number }>;

    for (const row of pending) {
      await optimizeRadioTrackFile(row.id);
    }
  } catch {
    // Keep server healthy even if ffmpeg fails on an unusual codec
  } finally {
    optimizationRunning = false;
  }
}
