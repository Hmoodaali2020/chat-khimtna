import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { dataDir, uploadsDir } from './db.ts';

const EXCLUDED_DIRS = new Set(['node_modules', 'dist', '.git', '.aistudio', 'data', 'uploads', '.cache', '671999']);
const EXCLUDED_FILES = new Set(['.env', '.env.local', '.env.production', '.DS_Store']);
const EXCLUDED_EXTS = new Set(['.db', '.db-wal', '.db-shm', '.db-journal']);

// Standard IEEE 802.3 CRC-32 lookup table (compatible with every Node.js version)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

export interface SourceFileEntry {
  relPath: string;
  absPath: string;
  size: number;
}

export function collectProjectSourceFiles(rootDir: string = process.cwd()): SourceFileEntry[] {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedDataDir = path.resolve(dataDir);
  const resolvedUploadsDir = path.resolve(uploadsDir);
  const files: SourceFileEntry[] = [];

  function walk(currentDir: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isSymbolicLink()) continue;

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        const resolvedSub = path.resolve(fullPath);
        if (resolvedSub === resolvedDataDir || resolvedSub === resolvedUploadsDir) continue;
        walk(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;
      if (EXCLUDED_FILES.has(entry.name)) continue;
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;

      const lower = entry.name.toLowerCase();
      if (Array.from(EXCLUDED_EXTS).some((ext) => lower.endsWith(ext))) continue;

      const relPath = path.relative(resolvedRoot, fullPath).split(path.sep).join('/');
      if (!relPath || relPath.startsWith('..')) continue;

      const stat = fs.statSync(fullPath);
      files.push({ relPath, absPath: fullPath, size: stat.size });
    }
  }

  walk(resolvedRoot);
  return files;
}

export function buildSourceZipBuffer(rootDir: string = process.cwd()): {
  buffer: Buffer;
  fileCount: number;
  files: string[];
} {
  const entries = collectProjectSourceFiles(rootDir);
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const item of entries) {
    const raw = fs.readFileSync(item.absPath);
    const stat = fs.statSync(item.absPath);
    const { dosTime, dosDate } = getDosDateTime(stat.mtime);
    const crc = computeCrc32(raw);

    const deflated = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;

    const nameBuf = Buffer.from(item.relPath, 'utf8');

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename encoding
    localHeader.writeUInt16LE(method, 8); // Compression method
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra field length

    localChunks.push(localHeader, nameBuf, payload);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed to extract
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra length
    centralHeader.writeUInt16LE(0, 32); // Comment length
    centralHeader.writeUInt16LE(0, 34); // Disk number start
    centralHeader.writeUInt16LE(0, 36); // Internal file attributes
    centralHeader.writeUInt32LE(0, 38); // External file attributes
    centralHeader.writeUInt32LE(offset, 42); // Relative offset of local header

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuffer = Buffer.concat(centralChunks);

  // End of Central Directory Record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // Number of this disk
  eocd.writeUInt16LE(0, 6); // Disk where central dir starts
  eocd.writeUInt16LE(entries.length, 8); // Entries on this disk
  eocd.writeUInt16LE(entries.length, 10); // Total entries
  eocd.writeUInt32LE(centralDirBuffer.length, 12); // Size of central directory
  eocd.writeUInt32LE(offset, 16); // Offset of central directory
  eocd.writeUInt16LE(0, 20); // Comment length

  const buffer = Buffer.concat([...localChunks, centralDirBuffer, eocd]);
  return {
    buffer,
    fileCount: entries.length,
    files: entries.map((e) => e.relPath),
  };
}
