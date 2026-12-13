import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { audioUploadsDir, db } from './db.ts';
import { optimizeRadioTrackFile, probeAudioDuration, saveRawTrackBlobToDb } from './audioOptimizer.ts';
import { ttsAi, type PromoVoiceName } from './radioPromo.ts';
import { getSynchronizedRadioSnapshot } from './engine.ts';
import { broadcastAll } from './ws.ts';

const execFileAsync = promisify(execFile);

export type SoundscapePreset = 'oud_drone' | 'warm_hearth' | 'night_chime' | 'desert_wind' | 'brass_fanfare';

export interface CuratedTrackSpec {
  slug: string;
  title: string;
  artist: string;
  voiceName: PromoVoiceName;
  preset: SoundscapePreset;
  speechStyle: string;
  script: string;
}

export const CURATED_KHEIMTNA_TRACKS: CuratedTrackSpec[] = [
  {
    slug: 'kheimtna-curated-01',
    title: 'قصيدة: خيمتنا بيت القصيد والأصالة',
    artist: 'شعر خيمتنا الأصيل',
    voiceName: 'Charon',
    preset: 'oud_drone',
    speechStyle:
      'Deep, majestic, classical Arabic poetry recitation with measured rhythmic pauses, dignified warmth, and resonant acoustic clarity.',
    script: `في خَيْمَتِنا يَطيبُ الشِّعْرُ وَالسَّمَرُ... وَيَجْتَمِعُ الأحِبَّةُ حَيْثُ يَزْدهِرُ القَمَرُ.
خَيْمَتُنا بَيْتُ القَصيدِ وَمَوْطِنُ الكَرَمِ... تُضيءُ مَجالِسَها بِالنُّورِ وَالقِيَمِ.
هَهُنا تُرْفَعُ الرَّاياتُ عالِيَةً... بِالمَحَبَّةِ تَجْمَعُنا أَجْمَلُ الشِّيَمِ.
أَهْلاً بِكُلِّ مُحِبٍّ حَلَّ ساحَتَنا... فَخَيْمَتُنا لَكُمْ دارٌ عَلى القِمَمِ.`,
  },
  {
    slug: 'kheimtna-curated-02',
    title: 'شيلة نبطية: شبة النار والدلة في خيمتنا',
    artist: 'قوافي البادية — خيمتنا',
    voiceName: 'Fenrir',
    preset: 'warm_hearth',
    speechStyle:
      'Proud, resonant Jordanian Bedouin poetic delivery, warm and chivalrous hospitality cadence, authentic campfire storytelling tone.',
    script: `شُبّوا الحَطَبَ وَادْنُوا الدِّلالَ المَهايلَ... في خَيْمَتِنا تَرْحيبُنا يَغْمُرُ القَبائِلَ.
يا مَرْحَباً بِالضَّيْفِ وَقْتَ المَسا وَالصُّبْحِ... مَجْلِسُ خَيْمَتِنا عَنِ الطِّيبِ ما يَنْزاحُ.
فِنْجانُ قَهْوَتِنا عَلى الجَمْرِ مَزْعونٌ... وَحَديثُنا بِالوُدِّ وَالعِزِّ مَوْزونٌ.
خَيْمَتُنا مَنْزِلُ الأَجْوادِ وَالأَصْلِ... يَلْقى بِها الزَّائِرُ حَفاوَةَ الأَهْلِ.`,
  },
  {
    slug: 'kheimtna-curated-03',
    title: 'تأملات ليل البادية: نجوم خيمتنا',
    artist: 'همسات السمر — خيمتنا',
    voiceName: 'Kore',
    preset: 'night_chime',
    speechStyle:
      'Calm, lyrical, soothing nocturnal Arabic narrator with gentle poetic phrasing, soft serenity, and dreamy desert night atmosphere.',
    script: `تَتَلَأْلَأُ النُّجومُ فَوْقَ رِمالِ الصَّحْراءِ الصَّافِيَةِ... وَتَرْوي خَيْمَتُنا حِكاياتِ اللَّيالِي الدَّافِئَةِ.
تَنَفَّسْ هُدوءَ اللَّيْلِ بَيْنَ نَسَماتِ البادِيَةِ... وَاسْتَمِعْ لِصَوْتِ السَّكينَةِ في قُلوبٍ راضِيَةٍ.
هُنا في خَيْمَتِنا تَسْتَريحُ الأَرْواحُ مِنْ تَعَبِ النَّهارِ... وَتَزْدانُ الأَوْقاتُ بِالأُنْسِ وَالأَسْمارِ.`,
  },
  {
    slug: 'kheimtna-curated-04',
    title: 'حكاية إذاعية: فنجان قهوة وصباح خيمتنا',
    artist: 'استوديو خيمتنا الإبداعي',
    voiceName: 'Puck',
    preset: 'warm_hearth',
    speechStyle:
      'Cheerful, welcoming, charismatic Arabic morning radio host with lively warmth, natural smile in the voice, and crisp studio articulation.',
    script: `صَباحُ الخَيْرِ وَالأَمَلِ عَلى أَحْلَى مُسْتَمِعينَ في خَيْمَتِنا!
مَعَ نَسَماتِ الصَّباحِ وَرائِحَةِ القَهْوَةِ العَرَبِيَّةِ بِالهَيْلِ... نَفْتَحُ لَكُمْ أَبْوابَ مَجْلِسِنا بِكُلِّ حُبٍّ وَتَفاؤُل.
شارِكوا رِفاقَكُمْ أَطْيَبَ الأُمْنِياتِ وَأَجْمَلَ الكَلِماتِ... فَخَيْمَتُنا بِوُجودِكُمْ تَزْدادُ إِشْراقاً وَحَياةً.`,
  },
  {
    slug: 'kheimtna-curated-05',
    title: 'قصيدة التآخي: من كل ديار العرب إلى خيمتنا',
    artist: 'شعر خيمتنا الأصيل',
    voiceName: 'Charon',
    preset: 'oud_drone',
    speechStyle:
      'Commanding, heartfelt, unifying classical Arabic orator reciting pan-Arab fraternity poetry with noble emotion and steady cadence.',
    script: `مِنْ عَمَّانَ وَالرِّياضِ وَالقاهِرَةِ وَبَغْدادَ... وَمِنْ كُلِّ رَبْعٍ عَرَبِيٍّ عامِرٍ بِالأَمْجادِ.
جَمَعَتْنا خَيْمَتُنا تَحْتَ سَقْفٍ مِنَ الوِئامِ... نَتَبادَلُ التَّحايا وَنَزْرَعُ بِذورَ السَّلامِ.
لا حُدودَ هُنا إِلَّا مَساحاتُ الوُدِّ وَالإِخاءِ... خَيْمَتُنا رَمْزٌ لِلْجَمْعَةِ العَرَبِيَّةِ البَيْضاءِ.`,
  },
  {
    slug: 'kheimtna-curated-06',
    title: 'فاصل إذاعي مبتكر: نبض إذاعة خيمتنا',
    artist: 'إنتاج إذاعة خيمتنا',
    voiceName: 'Zephyr',
    preset: 'brass_fanfare',
    speechStyle:
      'Crisp, modern, dynamic FM radio station imaging announcer with energetic punch, bright pacing, and clear signature branding emphasis.',
    script: `أَنْتُمْ تَسْتَمِعونَ الآنَ إِلَى نَبْضِ المَجْلِسِ العَرَبِيِّ... إِذاعَةُ خَيْمَتِنا!
صَوْتُ الطَّرَبِ وَالشِّعْرِ وَاللَّمَّةِ الحُلْوَةِ عَلى مَدارِ السَّاعَةِ.
خَيْمَتُنا... تَواصُلٌ حَيٌّ، وَأَجْواءٌ أَصيلَةٌ، وَذِكْرَياتٌ لا تُنْسَى!`,
  },
  {
    slug: 'kheimtna-curated-07',
    title: 'حكمة البادية: درر وأمثال من التراث العربي',
    artist: 'ذاكرة خيمتنا التراثية',
    voiceName: 'Fenrir',
    preset: 'desert_wind',
    speechStyle:
      'Wise, grounded, authoritative Arabic elder voice sharing Bedouin proverbs slowly and memorably with calm gravitas.',
    script: `مِنْ حِكَمِ البادِيَةِ الَّتي نَعْتَزُّ بِها في خَيْمَتِنا...
قالَ الأَوَّلونَ: البَيْتُ يَكْبُرُ بِأَهْلِهِ، وَالمَجْلِسُ يَتَّسِعُ بِطِيبِ القُلوبِ قَبْلَ السُّطوحِ.
وَالكَلِمَةُ الطَّيِّبَةُ كَالمَطَرِ عَلى الأَرْضِ العَطْشَى... تُنْبِتُ مَوَدَّةً لا تَذْبولُ أَبَداً.
حافِظْ عَلى وُدِّ رِفاقِكَ في خَيْمَتِنا، فَالرَّفيقُ الأَصيلُ كَنْزُ العُمْرِ.`,
  },
  {
    slug: 'kheimtna-curated-08',
    title: 'قصيدة الوفاء: رفقة خيمتنا لا تغيب',
    artist: 'شعر خيمتنا الأصيل',
    voiceName: 'Puck',
    preset: 'oud_drone',
    speechStyle:
      'Warm, expressive, emotional Arabic poetry reading celebrating friendship and loyalty with natural musical phrasing.',
    script: `لِلْوُدِّ في خَيْمَتِنا مَعْنًى لا يَزولُ... وَلِلصَّداقَةِ عَهْدٌ صادِقٌ لا يَحولُ.
نَضْحَكُ مَعاً وَنَتَقاسَمُ أَطْيَبَ الأَخْبارِ... وَيَبْقى الوَفاءُ نِبْراساً لَنا في كُلِّ مَدارِ.
يا صاحِبي دُمْتَ في خَيْمَتِنا أَنيسَ المَساءِ... فَبِكُمْ تَطيبُ الحَياةُ وَيَصْفو الهَناءُ.`,
  },
  {
    slug: 'kheimtna-curated-09',
    title: 'مشهد صوتي: سهرة السمر والفوانيس في خيمتنا',
    artist: 'مجالس خيمتنا',
    voiceName: 'Kore',
    preset: 'night_chime',
    speechStyle:
      'Intimate, atmospheric, poetic evening lounge host setting a lantern-lit Arabian tent mood with warmth and elegance.',
    script: `أُضِيئَتِ الفَوانيسُ الذَّهَبِيَّةُ عَلى أَرْوِقَةِ خَيْمَتِنا... وَاجْتَمَعَ السُّمَّارُ عَلى بِساطِ الكَرَمِ وَالأَصالَةِ.
هُنا تَنْسابُ الأَنْغامُ الهادِئَةُ، وَتَتَهادَى القَصائِدُ، وَتَفْرَحُ القُلوبُ بِاللِّقاءِ.
مَرْحَباً بِكُمْ في سَهْرَةِ خَيْمَتِنا... حَيْثُ يَطولُ الفَرَحُ وَيَقْصُرُ العَناءُ.`,
  },
  {
    slug: 'kheimtna-curated-10',
    title: 'النشيد الختامي: خيمتنا مكان يجمعنا',
    artist: 'بصوت إذاعة خيمتنا الرسمي',
    voiceName: 'Charon',
    preset: 'brass_fanfare',
    speechStyle:
      'Grand, inspiring, celebratory Arabic anthem narrator with powerful closing resonance, warm pride, and memorable sign-off cadence.',
    script: `خَيْمَتُنا... لَيْسَتْ مُجَرَّدَ مَكانٍ نَزورُهُ، بَلْ هِيَ حِكايَةٌ نَعيشُها مَعاً كُلَّ يَوْمٍ.
هِيَ الشِّعْرُ إِذا صَدَحَ، وَالمَجْلِسُ إِذا عامَرَ بِالأَحْبابِ، وَالصَّوْتُ الَّذي يَسْكُنُ الوِجْدانَ.
أَهْلاً وَسَهْلاً بِكُمْ دائِماً في خَيْمَتِنا... مَكانٌ يَجْمَعُنا، وَلَمَّةٌ تَحْلى بِوُجودِكُمْ!`,
  },
];

function buildSoundscapeExpr(preset: SoundscapePreset): { expr: string; lowpassHz: number; volume: number } {
  switch (preset) {
    case 'oud_drone':
      // Hijaz/Maqam Bayati warm plucked-like harmonic shimmer
      return {
        expr: '0.060*sin(2*PI*110*t)+0.040*sin(2*PI*164.81*t)+0.030*sin(2*PI*233.08*t)*(0.55+0.45*sin(2*PI*0.24*t))+0.018*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.42*t))',
        lowpassHz: 760,
        volume: 0.38,
      };
    case 'warm_hearth':
      // Deep cozy campfire warmth with gentle soft crackle-like subtle modulation
      return {
        expr: '0.065*sin(2*PI*98*t)+0.042*sin(2*PI*146.83*t)+0.025*sin(2*PI*196*t)*(0.65+0.35*sin(2*PI*0.31*t))',
        lowpassHz: 540,
        volume: 0.4,
      };
    case 'night_chime':
      // Delicate shimmering desert starlight harmonic chimes
      return {
        expr: '0.042*sin(2*PI*130.81*t)+0.032*sin(2*PI*261.63*t)*(0.5+0.5*sin(2*PI*0.18*t))+0.024*sin(2*PI*392*t)*(0.5+0.5*cos(2*PI*0.27*t))+0.015*sin(2*PI*523.25*t)*(0.4+0.6*sin(2*PI*0.14*t))',
        lowpassHz: 920,
        volume: 0.34,
      };
    case 'desert_wind':
      // Deep atmospheric Bedouin wind over dunes (warm filtered octave pulse)
      return {
        expr: '0.055*sin(2*PI*82.41*t)*(0.6+0.4*sin(2*PI*0.12*t))+0.035*sin(2*PI*123.47*t)*(0.5+0.5*sin(2*PI*0.19*t))+0.020*sin(2*PI*246.94*t)*(0.4+0.6*cos(2*PI*0.09*t))',
        lowpassHz: 480,
        volume: 0.42,
      };
    case 'brass_fanfare':
      // Uplifting rich radio anthem pad
      return {
        expr: '0.060*sin(2*PI*110*t)+0.048*sin(2*PI*164.81*t)+0.040*sin(2*PI*220*t)+0.028*sin(2*PI*329.63*t)*(0.65+0.35*sin(2*PI*0.35*t))',
        lowpassHz: 880,
        volume: 0.36,
      };
  }
}

async function masterCuratedAudio(
  voiceWavPath: string,
  outMp3Path: string,
  preset: SoundscapePreset
): Promise<boolean> {
  const voiceDur = (await probeAudioDuration(voiceWavPath)) || 18;
  const totalDur = Math.max(4, voiceDur + 2.2);
  const { expr, lowpassHz, volume } = buildSoundscapeExpr(preset);
  const fadeOutStart = Math.max(1, totalDur - 2.2).toFixed(2);

  try {
    const filterComplex =
      `[0:a]adelay=550|550,highpass=f=75,equalizer=f=150:t=q:w=1.2:g=3.0,equalizer=f=3100:t=q:w=1.3:g=2.4,acompressor=threshold=-16dB:ratio=3.0:attack=10:release=140,apad=pad_dur=1.6[v];` +
      `[1:a]lowpass=f=${lowpassHz},volume=${volume},afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.2[b];` +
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
        `aevalsrc=${expr}:s=24000:c=mono`,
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
    // fallback to pure voice master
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

async function synthesizeOneCuratedTrack(spec: CuratedTrackSpec): Promise<number | null> {
  const existing = db
    .prepare(`SELECT id FROM RadioTracks WHERE filename LIKE ? OR title = ? LIMIT 1`)
    .get(`${spec.slug}%`, spec.title) as { id: number } | undefined;
  if (existing) return existing.id;

  if (!process.env.GEMINI_API_KEY) return null;

  let base64Audio: string | undefined;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spec.script,
                speechMetadata: {
                  style: spec.speechStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: spec.voiceName },
            },
          },
        },
      });
      base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) break;
    } catch (err) {
      if (attempt === 3) {
        console.warn(`Curated track "${spec.slug}" TTS failed:`, (err as Error)?.message || err);
        return null;
      }
      await new Promise((r) => setTimeout(r, attempt === 1 ? 2200 : 5000));
    }
  }

  if (!base64Audio) return null;

  fs.mkdirSync(audioUploadsDir, { recursive: true });
  const rawWavName = `${spec.slug}.raw.wav`;
  const rawWavPath = path.resolve(audioUploadsDir, rawWavName);
  const finalMp3Name = `${spec.slug}.mp3`;
  const finalMp3Path = path.resolve(audioUploadsDir, finalMp3Name);

  fs.writeFileSync(rawWavPath, Buffer.from(base64Audio, 'base64'));

  let finalFilename = rawWavName;
  let finalMime = 'audio/wav';
  const mastered = await masterCuratedAudio(rawWavPath, finalMp3Path, spec.preset);
  if (mastered) {
    finalFilename = finalMp3Name;
    finalMime = 'audio/mpeg';
    try {
      fs.unlinkSync(rawWavPath);
    } catch {
      // ignore
    }
  }

  const finalPath = path.resolve(audioUploadsDir, finalFilename);
  const fileSize = fs.statSync(finalPath).size;
  const probedDur = (await probeAudioDuration(finalPath)) || 18;
  const maxSort = (db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM RadioTracks`).get() as { m: number }).m;
  const sortOrder = maxSort + 1;

  const info = db
    .prepare(
      `INSERT INTO RadioTracks (title, artist, filename, file_path, mime_type, file_size, is_pinned, duration_seconds, sort_order, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, NULL)`
    )
    .run(
      spec.title,
      spec.artist,
      finalFilename,
      `/uploads/audio/${finalFilename}`,
      finalMime,
      fileSize,
      probedDur,
      sortOrder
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

  return trackId;
}

let curatedSyncPromise: Promise<{ created: number; totalCurated: number }> | null = null;

export function ensureCuratedKheimtnaTracks(): Promise<{ created: number; totalCurated: number }> {
  if (curatedSyncPromise) return curatedSyncPromise;

  curatedSyncPromise = (async () => {
    if (!process.env.GEMINI_API_KEY) {
      return { created: 0, totalCurated: 0 };
    }

    let created = 0;
    for (const spec of CURATED_KHEIMTNA_TRACKS) {
      const existing = db
        .prepare(`SELECT id FROM RadioTracks WHERE filename LIKE ? OR title = ? LIMIT 1`)
        .get(`${spec.slug}%`, spec.title) as { id: number } | undefined;
      if (existing) continue;

      const trackId = await synthesizeOneCuratedTrack(spec);
      if (trackId) {
        created += 1;
        broadcastAll('radio:state', getSynchronizedRadioSnapshot());
      }
      await new Promise((r) => setTimeout(r, 700));
    }

    const totalCurated = (
      db.prepare(`SELECT COUNT(*) as c FROM RadioTracks WHERE filename LIKE 'kheimtna-curated-%'`).get() as { c: number }
    ).c;

    return { created, totalCurated };
  })().finally(() => {
    curatedSyncPromise = null;
  });

  return curatedSyncPromise;
}
