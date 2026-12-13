import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import { audioUploadsDir, db } from './db.ts';
import { optimizeRadioTrackFile, probeAudioDuration, saveRawTrackBlobToDb } from './audioOptimizer.ts';

const execFileAsync = promisify(execFile);

export const OFFICIAL_PROMO_TITLE = 'دعاية خيمتنا الرسمية — الموقع العربي الأول';
export const OFFICIAL_PROMO_ARTIST = 'بصوت إذاعة خيمتنا الرسمي';

export const OFFICIAL_KHEIMTNA_PROMO_SCRIPT = `خَيْمَتُنا... المَوْقِعُ العَرَبِيُّ الأَوَّل، حَيْثُ تَلْتَقي الأَصالَةُ بِرُوحِ الجَمْعَةِ العَرَبِيَّةِ الدَّافِئَة.
تَتَمَيَّزُ خَيْمَتُنا بِمَجالِسَ تَفاعُلِيَّةٍ حَيَّة، وَإِذاعَةٍ مُباشِرَةٍ تَنْبِضُ بِالطَّرَبِ وَالسَّمَرِ عَلى مَدارِ السَّاعَة، وَمَتْجَرِ هَدايا وَأَوْسِمَةٍ وَمُسابَقاتٍ يَوْمِيَّةٍ تَصْنَعُ البَهْجَةَ لِكُلِّ ضَيْف.
رِسالَتُنا... أَنْ نَبْنِيَ مَكاناً عَرَبِيّاً يَجْمَعُنا عَلى المَوَدَّةِ وَالِاحْتِرام، فَيَشْعُرُ كُلُّ زائِرٍ أَنَّهُ بَيْنَ أَهْلِهِ وَناسِهِ.
تَواصَلْ مَعَنا الآنَ، وَادْخُلْ مَجالِسَنا، فَاللَّمَّةُ تَحْلى بِوُجودِكُم... خَيْمَتُنا، جَمْعَتُنا أَحْلى!`;

export type PromoVoiceName = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export const PROMO_STYLE_PRESETS: Record<string, { label: string; direction: string }> = {
  epic_fm: {
    label: 'صوت إذاعي فخم وحماسي (FM)',
    direction:
      'Deep, commanding, resonant Arabic FM radio broadcast announcer. Authoritative, charismatic, cinematic commercial delivery with warm pauses, crystal-clear diction, and inspiring hospitality energy.',
  },
  warm_majlis: {
    label: 'نبرة بدوية دافئة ومهيبة',
    direction:
      'Warm, dignified, welcoming Arabic host voice with deep poetic gravitas, calm storytelling pace, and heartfelt hospitality.',
  },
  energetic_ad: {
    label: 'إعلان ترويجي سريع ومؤثر',
    direction:
      'Upbeat, crisp, vibrant Arabic commercial announcer with high energy, clear emphasis on key phrases, and memorable punchy cadence.',
  },
};

// Dedicated module-scope TTS client with v1beta for speechMetadata/speechConfig support
export const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function masterVoiceWithStudioBed(
  voiceWavPath: string,
  outMp3Path: string,
  withMusicBed: boolean
): Promise<boolean> {
  const voiceDur = (await probeAudioDuration(voiceWavPath)) || 24;
  const totalDur = Math.max(4, voiceDur + 2);

  if (withMusicBed) {
    try {
      // Layer subtle warm Arabic pentatonic/Hijaz-inspired harmonic drone bed (-22dB) beneath mastered FM voice
      const bedExpr =
        '0.055*sin(2*PI*110*t)+0.035*sin(2*PI*164.81*t)+0.025*sin(2*PI*220*t)+0.018*sin(2*PI*277.18*t)*(0.6+0.4*sin(2*PI*0.18*t))';
      const fadeOutStart = Math.max(1, totalDur - 2.2).toFixed(2);
      const filterComplex =
        `[0:a]adelay=550|550,highpass=f=75,equalizer=f=145:t=q:w=1.2:g=3.2,equalizer=f=3200:t=q:w=1.4:g=2.5,acompressor=threshold=-16dB:ratio=3.2:attack=10:release=140,apad=pad_dur=1.5[v];` +
        `[1:a]lowpass=f=680,volume=0.38,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.2[b];` +
        `[v][b]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=7[out]`;

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          voiceWavPath,
          '-f',
          'lavfi',
          '-t',
          String(totalDur),
          '-i',
          `aevalsrc=${bedExpr}:s=24000:c=mono`,
          '-filter_complex',
          filterComplex,
          '-map',
          '[out]',
          '-ac',
          '2',
          '-ar',
          '44100',
          '-b:a',
          '128k',
          '-f',
          'mp3',
          outMp3Path,
        ],
        { timeout: 90_000 }
      );
      if (fs.existsSync(outMp3Path) && fs.statSync(outMp3Path).size > 1000) {
        return true;
      }
    } catch {
      // Fallback to clean voice mastering without music bed
    }
  }

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        voiceWavPath,
        '-af',
        'highpass=f=75,equalizer=f=145:t=q:w=1.2:g=3,acompressor=threshold=-16dB:ratio=3:attack=10:release=120,loudnorm=I=-14:TP=-1.5:LRA=7',
        '-ac',
        '2',
        '-ar',
        '44100',
        '-b:a',
        '128k',
        '-f',
        'mp3',
        outMp3Path,
      ],
      { timeout: 60_000 }
    );
    return fs.existsSync(outMp3Path) && fs.statSync(outMp3Path).size > 512;
  } catch {
    return false;
  }
}

export async function generateRadioPromoTrack(options?: {
  title?: string;
  artist?: string;
  script?: string;
  voiceName?: PromoVoiceName;
  styleKey?: string;
  withMusicBed?: boolean;
  uploadedBy?: number | null;
  pinFirst?: boolean;
}) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('مفتاح الخدمة الصوتية غير مضبوط على الخادم (GEMINI_API_KEY).');
  }

  const title = (options?.title || OFFICIAL_PROMO_TITLE).trim();
  const artist = (options?.artist || OFFICIAL_PROMO_ARTIST).trim();
  const script = (options?.script || OFFICIAL_KHEIMTNA_PROMO_SCRIPT).trim();
  const voiceName: PromoVoiceName = options?.voiceName || 'Charon';
  const stylePreset = PROMO_STYLE_PRESETS[options?.styleKey || 'epic_fm'] || PROMO_STYLE_PRESETS.epic_fm;
  const withMusicBed = options?.withMusicBed !== false;

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: script,
            speechMetadata: {
              style: stylePreset.direction,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('لم يُرجع نموذج الصوت بيانات صوتية صالحة.');
  }

  fs.mkdirSync(audioUploadsDir, { recursive: true });
  const idToken = crypto.randomUUID().slice(0, 12);
  const rawWavName = `kheimtna-promo-${idToken}.wav`;
  const rawWavPath = path.resolve(audioUploadsDir, rawWavName);
  const masteredMp3Name = `kheimtna-official-promo-${idToken}.mp3`;
  const masteredMp3Path = path.resolve(audioUploadsDir, masteredMp3Name);

  const wavBuffer = Buffer.from(base64Audio, 'base64');
  fs.writeFileSync(rawWavPath, wavBuffer);

  let finalFilename = rawWavName;
  let finalMime = 'audio/wav';
  const masteredOk = await masterVoiceWithStudioBed(rawWavPath, masteredMp3Path, withMusicBed);
  if (masteredOk) {
    finalFilename = masteredMp3Name;
    finalMime = 'audio/mpeg';
    try {
      fs.unlinkSync(rawWavPath);
    } catch {
      // ignore cleanup
    }
  }

  const finalPath = path.resolve(audioUploadsDir, finalFilename);
  const fileSize = fs.statSync(finalPath).size;
  const probedDur = (await probeAudioDuration(finalPath)) || 24;

  let sortOrder = 1;
  if (options?.pinFirst) {
    db.prepare(`UPDATE RadioTracks SET sort_order = sort_order + 1`).run();
    sortOrder = 1;
  } else {
    const maxSort = (db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM RadioTracks`).get() as { m: number }).m;
    sortOrder = maxSort + 1;
  }

  const info = db
    .prepare(
      `INSERT INTO RadioTracks (title, artist, filename, file_path, mime_type, file_size, is_pinned, duration_seconds, sort_order, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    )
    .run(
      title,
      artist,
      finalFilename,
      `/uploads/audio/${finalFilename}`,
      finalMime,
      fileSize,
      probedDur,
      sortOrder,
      options?.uploadedBy ?? null
    );

  const trackId = Number(info.lastInsertRowid);
  saveRawTrackBlobToDb(trackId, finalPath, finalMime);
  await optimizeRadioTrackFile(trackId);

  const playlist = db.prepare(`SELECT id FROM Playlists ORDER BY id ASC LIMIT 1`).get() as { id: number } | undefined;
  if (playlist) {
    db.prepare(`INSERT OR IGNORE INTO PlaylistTracks (playlist_id, track_id, sort_order) VALUES (?, ?, ?)`).run(
      playlist.id,
      trackId,
      sortOrder
    );
  }

  return db.prepare(`SELECT * FROM RadioTracks WHERE id = ?`).get(trackId);
}

let promoBootstrapAttempted = false;

export async function ensureOfficialPromoTrack(): Promise<void> {
  if (promoBootstrapAttempted) return;
  promoBootstrapAttempted = true;
  if (!process.env.GEMINI_API_KEY) return;

  const existing = db
    .prepare(`SELECT id FROM RadioTracks WHERE filename LIKE 'kheimtna-official-promo%' OR title = ? LIMIT 1`)
    .get(OFFICIAL_PROMO_TITLE) as { id: number } | undefined;
  if (existing) return;

  try {
    await generateRadioPromoTrack({
      title: OFFICIAL_PROMO_TITLE,
      artist: OFFICIAL_PROMO_ARTIST,
      script: OFFICIAL_KHEIMTNA_PROMO_SCRIPT,
      voiceName: 'Charon',
      styleKey: 'epic_fm',
      withMusicBed: true,
      uploadedBy: null,
      pinFirst: true,
    });
  } catch (err) {
    console.warn('Official promo auto-generation skipped:', (err as Error)?.message || err);
  }
}
