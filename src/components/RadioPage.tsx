import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Download,
  ListMusic,
  Lock,
  Mic,
  Music,
  Pause,
  Play,
  Radio as RadioIcon,
  Repeat,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { ProfileTierBadge } from './SapphireAvatar';
import type { RadioModeratorItem, SongRequestItem } from '../types/kheimtna';

const RADIO_PERM_LABELS: Array<{ key: string; label: string }> = [
  { key: 'radio.control', label: 'التحكم بالبث (تشغيل/إيقاف/تقديم)' },
  { key: 'radio.upload', label: 'رفع مقاطع صوتية جديدة' },
  { key: 'radio.edit', label: 'تعديل المقاطع وقوائم التشغيل' },
  { key: 'radio.delete', label: 'حذف المقاطع الصوتية' },
  { key: 'radio.schedule', label: 'جدولة مواعيد البث التلقائي' },
];

const DEFAULT_PROMO_SCRIPT = `خَيْمَتُنا... المَوْقِعُ العَرَبِيُّ الأَوَّل، حَيْثُ تَلْتَقي الأَصالَةُ بِرُوحِ الجَمْعَةِ العَرَبِيَّةِ الدَّافِئَة.
تَتَمَيَّزُ خَيْمَتُنا بِمَجالِسَ تَفاعُلِيَّةٍ حَيَّة، وَإِذاعَةٍ مُباشِرَةٍ تَنْبِضُ بِالطَّرَبِ وَالسَّمَرِ عَلى مَدارِ السَّاعَة، وَمَتْجَرِ هَدايا وَأَوْسِمَةٍ وَمُسابَقاتٍ يَوْمِيَّةٍ تَصْنَعُ البَهْجَةَ لِكُلِّ ضَيْف.
رِسالَتُنا... أَنْ نَبْنِيَ مَكاناً عَرَبِيّاً يَجْمَعُنا عَلى المَوَدَّةِ وَالِاحْتِرام، فَيَشْعُرُ كُلُّ زائِرٍ أَنَّهُ بَيْنَ أَهْلِهِ وَناسِهِ.
تَواصَلْ مَعَنا الآنَ، وَادْخُلْ مَجالِسَنا، فَاللَّمَّةُ تَحْلى بِوُجودِكُم... خَيْمَتُنا، جَمْعَتُنا أَحْلى!`;

const PROMO_VOICE_OPTIONS = [
  { key: 'Charon', label: 'Charon — صوت إذاعي عميق وفخم' },
  { key: 'Fenrir', label: 'Fenrir — نبرة جهورية حماسية' },
  { key: 'Puck', label: 'Puck — صوت دافئ وحيوي' },
  { key: 'Kore', label: 'Kore — نبرة إذاعية أنيقة' },
];

const PROMO_STYLE_OPTIONS = [
  { key: 'epic_fm', label: 'صوت إذاعي فخم وحماسي (FM)' },
  { key: 'warm_majlis', label: 'نبرة بدوية دافئة ومهيبة' },
  { key: 'energetic_ad', label: 'إعلان ترويجي سريع ومؤثر' },
];

function formatSec(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function RadioPage({ adminMode = false }: { adminMode?: boolean }) {
  const {
    user,
    radio,
    refreshRadio,
    getLiveRadioPosition,
    radioMuted,
    setRadioMuted,
    localVolume,
    setLocalVolume,
    audioUnlocked,
    radioBuffering,
    radioLowBandwidth,
    setRadioLowBandwidth,
    unlockAudio,
    pushCelebration,
    wsSubscribe,
    navigate,
  } = useApp();

  const [livePos, setLivePos] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadDuration, setUploadDuration] = useState('180');
  const [playlistName, setPlaylistName] = useState('');
  const [schedTrackId, setSchedTrackId] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [editingTrackId, setEditingTrackId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<number | null>(null);
  const [errMsg, setErrMsg] = useState('');
  const [uploadErrMsg, setUploadErrMsg] = useState('');
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState('');

  // Radio Promo Studio state
  const [promoTitle, setPromoTitle] = useState('دعاية خيمتنا الرسمية — الموقع العربي الأول');
  const [promoScript, setPromoScript] = useState(DEFAULT_PROMO_SCRIPT);
  const [promoVoice, setPromoVoice] = useState('Charon');
  const [promoStyle, setPromoStyle] = useState('epic_fm');
  const [promoWithBed, setPromoWithBed] = useState(true);
  const [promoGenerating, setPromoGenerating] = useState(false);

  // Song Requests State
  const [songRequests, setSongRequests] = useState<SongRequestItem[]>([]);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [reqTitle, setReqTitle] = useState('');
  const [reqArtist, setReqArtist] = useState('');
  const [reqDedication, setReqDedication] = useState('');
  const [reqBusy, setReqBusy] = useState(false);

  // Radio Moderators Management state
  const [moderators, setModerators] = useState<RadioModeratorItem[]>([]);
  const [candidateUsers, setCandidateUsers] = useState<
    Array<{ id: number; username: string; display_name: string; avatar_url: string; is_site_owner: number }>
  >([]);
  const [selectedModUserId, setSelectedModUserId] = useState('');
  const [selectedModPerms, setSelectedModPerms] = useState<string[]>(['radio.control', 'radio.upload']);
  const [savingMod, setSavingMod] = useState(false);

  const isFullRadioAdmin = Boolean(
    user && (user.is_site_owner === 1 || user.permissions.includes('radio.manage'))
  );
  const effectivePerms = new Set<string>([
    ...(user?.radioPermissions || []),
    ...(radio?.myRadioPermissions || []),
  ]);
  const hasPerm = (key: string) => isFullRadioAdmin || effectivePerms.has(key);

  const canControl = hasPerm('radio.control');
  const canUpload = hasPerm('radio.upload');
  const canEdit = hasPerm('radio.edit');
  const canDelete = hasPerm('radio.delete');
  const canSchedule = hasPerm('radio.schedule');
  const canAnyRadioMod = canControl || canUpload || canEdit || canDelete || canSchedule;
  const canManageModerators = Boolean(
    user &&
      (user.is_site_owner === 1 ||
        user.permissions.includes('radio.manage') ||
        user.permissions.includes('roles.manage'))
  );

  const loadSongRequests = useCallback(async () => {
    try {
      const data = await apiFetch<{ requests: SongRequestItem[] }>('/api/radio/requests');
      setSongRequests(data.requests || []);
    } catch {
      // ignore
    }
  }, []);

  const loadModerators = useCallback(async () => {
    if (!canManageModerators) return;
    try {
      const data = await apiFetch<{
        moderators: RadioModeratorItem[];
        candidateUsers: Array<{
          id: number;
          username: string;
          display_name: string;
          avatar_url: string;
          is_site_owner: number;
        }>;
      }>('/api/radio/moderators');
      setModerators(data.moderators || []);
      setCandidateUsers(data.candidateUsers || []);
    } catch {
      // ignore if user lacks permission
    }
  }, [canManageModerators]);

  useEffect(() => {
    refreshRadio();
    loadSongRequests();
  }, [refreshRadio, loadSongRequests]);

  useEffect(() => {
    const unsub = wsSubscribe((event) => {
      if (event === 'radio:requests_updated') {
        loadSongRequests();
      }
    });
    return unsub;
  }, [wsSubscribe, loadSongRequests]);

  useEffect(() => {
    loadModerators();
  }, [loadModerators]);

  useEffect(() => {
    if (!radio) return;
    setLivePos(getLiveRadioPosition(radio));
    if (radio.state.is_playing !== 1) return;
    const t = setInterval(() => {
      setLivePos(getLiveRadioPosition());
    }, 500);
    return () => clearInterval(t);
  }, [radio, getLiveRadioPosition]);

  const control = async (payload: Record<string, unknown>) => {
    setErrMsg('');
    try {
      await apiFetch('/api/radio/control', { method: 'POST', body: JSON.stringify(payload) });
      await refreshRadio();
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrMsg('');
    setUploadErrMsg('');
    setUploadSuccessMsg('');
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append('files', f);
      if (uploadTitle.trim()) fd.append('title', uploadTitle.trim());
      if (uploadArtist.trim()) fd.append('artist', uploadArtist.trim());
      if (uploadDuration.trim()) fd.append('duration_seconds', uploadDuration.trim());
      const res = await apiFetch<{ tracks?: Array<{ id: number; title: string }> }>('/api/radio/upload', {
        method: 'POST',
        body: fd,
      });
      const count = res?.tracks?.length || files.length;
      setUploadTitle('');
      await refreshRadio();
      setUploadSuccessMsg(`تم حفظ ${count} ${count === 1 ? 'مقطع صوتي' : 'مقاطع صوتية'} وتثبيتها في قاعدة البيانات وقائمة الإذاعة بنجاح.`);
      pushCelebration({ kind: 'info', title: 'تم حفظ المقاطع الصوتية', subtitle: 'أصبحت محفوظة ومثبتة في قائمة إذاعة خيمتنا.' });
    } catch (err) {
      const msg = (err as Error).message || 'تعذر حفظ الملف الصوتي.';
      setUploadErrMsg(msg);
      setErrMsg(msg);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const moveTrack = async (index: number, dir: -1 | 1) => {
    if (!radio?.tracks) return;
    const arr = [...radio.tracks];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    try {
      await apiFetch('/api/radio/tracks/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: arr.map((t) => t.id) }),
      });
      await refreshRadio();
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const saveRename = async (id: number) => {
    if (!editingTitle.trim()) return;
    try {
      await apiFetch(`/api/radio/tracks/${id}`, { method: 'PATCH', body: JSON.stringify({ title: editingTitle.trim() }) });
      setEditingTrackId(null);
      await refreshRadio();
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const deleteTrack = async (id: number, confirmOwnerDelete = false) => {
    setErrMsg('');
    try {
      await apiFetch(`/api/radio/tracks/${id}`, {
        method: 'DELETE',
        body: JSON.stringify({ confirmOwnerDelete }),
      });
      setConfirmDeleteTrackId(null);
      await refreshRadio();
      pushCelebration({
        kind: 'info',
        title: 'تم حذف المقطع الصوتي',
        subtitle: 'تمت إزالة المقطع نهائياً بإذن مالك الموقع.',
      });
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const toggleTrackPin = async (id: number, currentlyPinned: boolean) => {
    setErrMsg('');
    try {
      await apiFetch(`/api/radio/tracks/${id}/pin`, {
        method: 'PATCH',
        body: JSON.stringify({ pinned: !currentlyPinned }),
      });
      await refreshRadio();
      pushCelebration({
        kind: 'info',
        title: currentlyPinned ? 'تم فك تثبيت المقطع' : 'تم تثبيت المقطع نهائياً',
        subtitle: currentlyPinned
          ? 'يمكن الآن تعديل حالة التثبيت من قبل مالك الموقع.'
          : 'المقطع محمي الآن ولا يمكن حذفه إلا بإذن مالك الموقع.',
      });
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const createPlaylist = async () => {
    if (!playlistName.trim()) return;
    try {
      await apiFetch('/api/radio/playlists', {
        method: 'POST',
        body: JSON.stringify({ name: playlistName.trim(), trackIds: (radio?.tracks || []).map((t) => t.id) }),
      });
      setPlaylistName('');
      await refreshRadio();
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const createSchedule = async () => {
    if (!schedTrackId || !schedDate) return;
    try {
      await apiFetch('/api/radio/schedules', {
        method: 'POST',
        body: JSON.stringify({
          track_id: Number(schedTrackId),
          scheduled_start: new Date(schedDate).getTime(),
        }),
      });
      setSchedDate('');
      await refreshRadio();
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const toggleModPerm = (key: string) => {
    setSelectedModPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const saveRadioModerator = async (targetUserId?: number, permsOverride?: string[]) => {
    const uid = targetUserId ?? Number(selectedModUserId);
    const perms = permsOverride ?? selectedModPerms;
    if (!uid) return;
    setSavingMod(true);
    setErrMsg('');
    try {
      await apiFetch('/api/radio/moderators', {
        method: 'POST',
        body: JSON.stringify({ userId: uid, permissions: perms }),
      });
      await loadModerators();
      if (!targetUserId) {
        setSelectedModUserId('');
      }
      pushCelebration({
        kind: 'info',
        title: perms.length === 0 ? 'تم سحب صلاحيات مشرف الراديو' : 'تم تحديث مشرف الراديو',
        subtitle: perms.length === 0 ? 'تمت إزالة صلاحيات الراديو من الحساب المحدد.' : 'تم حفظ صلاحيات إدارة الراديو بنجاح.',
      });
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setSavingMod(false);
    }
  };

  const generatePromoTrack = async () => {
    if (!promoScript.trim()) return;
    setPromoGenerating(true);
    setErrMsg('');
    try {
      await apiFetch('/api/radio/promo/generate', {
        method: 'POST',
        body: JSON.stringify({
          title: promoTitle.trim() || 'دعاية خيمتنا الرسمية — الموقع العربي الأول',
          script: promoScript.trim(),
          voiceName: promoVoice,
          styleKey: promoStyle,
          withMusicBed: promoWithBed,
          playNow: true,
        }),
      });
      await refreshRadio();
      pushCelebration({
        kind: 'info',
        title: 'تم إنتاج الدعاية الإذاعية بنجاح 🎙️',
        subtitle: 'تم تثبيت المقطع الصوتي الجديد في قائمة الإذاعة وهو متاح للاستماع والتحميل الآن.',
      });
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setPromoGenerating(false);
    }
  };

  const current = radio?.currentTrack;
  const promoTrack =
    (radio?.tracks || []).find(
      (t) => t.filename.includes('kheimtna-official-promo') || t.title.includes('دعاية خيمتنا')
    ) || current;
  const dur = current?.duration_seconds || 1;
  const pct = Math.min(100, Math.round((livePos / dur) * 100));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-8">
      {/* Luxury Synchronized Player Card */}
      <section className="rounded-3xl overflow-hidden bg-[#14100C] border border-[#D4AF37]/30 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[240px] bg-[#1C1610]">
            <img
              src="/src/assets/images/hero_campfire_coffee_1796823664098.jpg"
              alt="إذاعة خيمتنا"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14100C] via-[#14100C]/30 to-transparent" />
            <div className="absolute bottom-4 right-4 left-4 flex items-center gap-2 text-xs text-[#D4AF37]">
              <RadioIcon className="w-4 h-4" />
              <span>بث مباشر متزامن — يدخل كل مستمع على التوقيت الحقيقي</span>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#B87333] font-semibold flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      radio?.state.is_playing === 1
                        ? radioBuffering
                          ? 'bg-amber-300 animate-ping'
                          : 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-400'
                    }`}
                  />
                  {radio?.state.is_playing === 1
                    ? radioBuffering
                      ? 'جاري التحميل السريع للبث...'
                      : 'بث مباشر متزامن الآن'
                    : 'البث متوقف مؤقتاً'}
                </p>
                {canAnyRadioMod && !isFullRadioAdmin && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[11px] font-bold text-[#D4AF37]">
                    مشرف راديو ({effectivePerms.size} صلاحيات)
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1">
                {current ? current.title : 'لا توجد مقاطع مرفوعة بعد'}
              </h1>
              <p className="text-sm text-[#D9C3A3] mt-1">{current?.artist || 'إذاعة خيمتنا'}</p>
            </div>

            {/* Progress Bar */}
            <div>
              <div className="h-2 rounded-full bg-[#0B0907] overflow-hidden border border-[#D4AF37]/20">
                <div className="h-full bg-[#D4AF37] transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between text-xs text-[#D9C3A3] font-mono-nums mt-1.5">
                <span>{formatSec(livePos)}</span>
                <span>{formatSec(dur)}</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {!audioUnlocked ? (
                  <button
                    onClick={unlockAudio}
                    className="px-5 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-2 hover:bg-[#E5C158]"
                  >
                    <Play className="w-4 h-4" />
                    الاستماع للبث المباشر الآن ({formatSec(livePos)})
                  </button>
                ) : (
                  <button
                    onClick={() => setRadioMuted(!radioMuted)}
                    className="px-4 py-2.5 rounded-xl bg-[#1C1610] border border-[#D4AF37]/30 text-xs font-semibold text-[#F5EFE6] flex items-center gap-2"
                  >
                    {radioMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-[#D4AF37]" />}
                    {radioMuted ? 'إلغاء الكتم' : 'كتم الصوت المحلي'}
                  </button>
                )}

                {canControl && (
                  <>
                    <button
                      onClick={() => control({ action: 'prev' })}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex items-center justify-center text-[#F5EFE6]"
                      title="المقطع السابق"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => control({ action: radio?.state.is_playing === 1 ? 'pause' : 'play' })}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[#D4AF37] text-[#0B0907] flex items-center justify-center"
                      title="تشغيل/إيقاف الخادم"
                    >
                      {radio?.state.is_playing === 1 ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                    </button>
                    <button
                      onClick={() => control({ action: 'next' })}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex items-center justify-center text-[#F5EFE6]"
                      title="المقطع التالي"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => control({ action: 'shuffle', isShuffle: radio?.state.is_shuffle !== 1 })}
                      className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center ${
                        radio?.state.is_shuffle === 1 ? 'border-[#D4AF37] text-[#D4AF37]' : 'border-white/10 text-[#D9C3A3]'
                      }`}
                      title="تشغيل عشوائي"
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        control({
                          action: 'repeat',
                          repeatMode: radio?.state.repeat_mode === 'all' ? 'one' : radio?.state.repeat_mode === 'one' ? 'none' : 'all',
                        })
                      }
                      className={`min-h-[42px] px-3 rounded-xl border text-xs flex items-center gap-1 ${
                        radio?.state.repeat_mode !== 'none' ? 'border-[#D4AF37] text-[#D4AF37]' : 'border-white/10 text-[#D9C3A3]'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      {radio?.state.repeat_mode === 'one' ? 'مقطع' : radio?.state.repeat_mode === 'all' ? 'القائمة' : 'بدون'}
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setRadioLowBandwidth(!radioLowBandwidth)}
                  title="تقليل جودة البث قليلاً لتشغيل فوري على الإنترنت البطيء"
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    radioLowBandwidth
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                      : 'bg-[#0B0907] border-[#D4AF37]/30 text-[#D9C3A3] hover:border-[#D4AF37]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  {radioLowBandwidth ? 'البث السريع مفعل (48kbps)' : 'وضع الإنترنت البطيء'}
                </button>
                {promoTrack && (
                  <a
                    href={`/api/radio/download/${promoTrack.id}`}
                    download
                    className="px-3.5 py-2 rounded-xl bg-[#1C1610] border border-[#D4AF37]/40 text-xs font-bold text-[#F5EFE6] hover:border-[#D4AF37] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                    تحميل الدعاية (MP3)
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      navigate('login');
                      return;
                    }
                    setShowRequestModal(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Music className="w-4 h-4" />
                  طلب أغنية
                </button>
                <Volume2 className="w-4 h-4 text-[#D9C3A3]" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={localVolume}
                  onChange={(e) => setLocalVolume(Number(e.target.value))}
                  className="w-24 accent-[#D4AF37]"
                />
              </div>
            </div>

            {errMsg && <p className="text-xs text-rose-300">{errMsg}</p>}
          </div>
        </div>
      </section>

      {/* Live Song Requests Section */}
      <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
              <Music className="w-5 h-5 text-[#D4AF37]" />
              طلبات الأغاني والشيلات ({songRequests.length})
            </h2>
            <p className="text-xs text-[#D9C3A3] mt-0.5">اطلب أغنيتك أو شيلتك المفضلة مع إهداء يظهر لمشرفي الإذاعة.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                navigate('login');
                return;
              }
              setShowRequestModal(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1.5"
          >
            <Music className="w-4 h-4" />
            طلب أغنية جديدة
          </button>
        </div>

        {songRequests.length === 0 ? (
          <p className="text-xs text-[#D9C3A3]/75 py-3 text-center">لا توجد طلبات أغاني حالياً — كن أول من يطلب!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto">
            {songRequests.map((req) => {
              const badgeMap: Record<SongRequestItem['status'], { label: string; cls: string }> = {
                pending: { label: 'قيد المراجعة', cls: 'bg-amber-500/15 border-amber-400/35 text-amber-300' },
                approved: { label: 'تمت الموافقة', cls: 'bg-sky-500/15 border-sky-400/35 text-sky-300' },
                played: { label: 'تم التشغيل ✓', cls: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' },
                rejected: { label: 'معتذر عنه', cls: 'bg-rose-500/15 border-rose-400/35 text-rose-300' },
              };
              const st = badgeMap[req.status] || badgeMap.pending;
              return (
                <div key={req.id} className="p-3.5 rounded-xl bg-[#0B0907]/85 border border-[#D4AF37]/20 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F5EFE6] truncate">
                        {req.song_title} {req.artist_name ? `— ${req.artist_name}` : ''}
                      </p>
                      <p className="text-[11px] text-[#D9C3A3] flex items-center gap-1 mt-0.5">
                        <span>طلب: {req.display_name}</span>
                        <ProfileTierBadge tier={req.profile_tier} compact />
                      </p>
                      {req.dedication && (
                        <p className="text-[11px] text-[#D4AF37] mt-1">«{req.dedication}»</p>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  {(canControl || canSchedule || isFullRadioAdmin) && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                      {(['approved', 'played', 'rejected'] as const).map((nextSt) => (
                        <button
                          key={nextSt}
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/radio/requests/${req.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: nextSt }),
                            });
                            await loadSongRequests();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#14100C] border border-[#D4AF37]/25 text-[10px] font-bold text-[#F5EFE6] hover:border-[#D4AF37]"
                        >
                          {nextSt === 'approved' ? 'موافقة' : nextSt === 'played' ? 'تم التشغيل' : 'رفض'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={() => setShowRequestModal(false)}>
          <div className="w-full max-w-md glass-majlis-strong rounded-2xl p-6 flex flex-col gap-3.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <Music className="w-4 h-4 text-[#D4AF37]" /> طلب أغنية لإذاعة خيمتنا
              </h3>
              <button onClick={() => setShowRequestModal(false)} className="text-[#D9C3A3]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder="اسم الأغنية أو الشيلة *"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <input
              value={reqArtist}
              onChange={(e) => setReqArtist(e.target.value)}
              placeholder="اسم الفنان أو المنشد (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <textarea
              rows={2}
              value={reqDedication}
              onChange={(e) => setReqDedication(e.target.value)}
              placeholder="إهداء أو رسالة للمستمعين (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <button
              type="button"
              disabled={reqBusy || !reqTitle.trim()}
              onClick={async () => {
                setReqBusy(true);
                setErrMsg('');
                try {
                  await apiFetch('/api/radio/requests', {
                    method: 'POST',
                    body: JSON.stringify({
                      song_title: reqTitle.trim(),
                      artist_name: reqArtist.trim(),
                      dedication: reqDedication.trim(),
                    }),
                  });
                  setReqTitle('');
                  setReqArtist('');
                  setReqDedication('');
                  setShowRequestModal(false);
                  await loadSongRequests();
                  pushCelebration({
                    kind: 'info',
                    title: 'تم استلام طلب الأغنية 🎵',
                    subtitle: 'وصل طلبك إلى مشرفي الإذاعة بنجاح.',
                  });
                } catch (err) {
                  setErrMsg((err as Error).message);
                } finally {
                  setReqBusy(false);
                }
              }}
              className="py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold disabled:opacity-50"
            >
              {reqBusy ? 'جاري الإرسال...' : 'إرسال طلب الأغنية'}
            </button>
          </div>
        </div>
      )}

      {/* Upcoming Tracks Queue */}
      <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-[#D4AF37]" />
            قائمة المقاطع ({radio?.tracks.length || 0})
          </h2>
        </div>

        <div className="flex flex-col gap-2">
          {(radio?.tracks || []).map((t, idx) => {
            const isCurrent = t.id === current?.id;
            const isPinned = t.is_pinned !== 0;
            const isOwner = user?.is_site_owner === 1;
            const sizeKb = t.low_file_size ? Math.round(t.low_file_size / 1024) : 0;
            return (
              <div
                key={t.id}
                className={`p-3 rounded-xl border flex flex-col gap-2.5 ${
                  isCurrent ? 'bg-[#D4AF37]/10 border-[#D4AF37]/50' : 'bg-[#0B0907]/70 border-white/10'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs text-[#D4AF37] font-mono-nums w-6">{idx + 1}</span>
                    {editingTrackId === t.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="px-2.5 py-1 rounded bg-[#14100C] border border-[#D4AF37]/40 text-xs"
                        />
                        <button onClick={() => saveRename(t.id)} className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#0B0907] text-xs font-bold">
                          حفظ
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-[#F5EFE6] truncate">{t.title}</p>
                          {isPinned && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[10px] font-bold text-[#D4AF37] shrink-0">
                              <Lock className="w-3 h-3" />
                              مثبّت للموقع
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#D9C3A3] truncate">
                          {t.artist} · {formatSec(t.duration_seconds)}
                          {sizeKb > 0 ? ` · نسخة سريعة (${sizeKb} KB)` : ''}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <a
                      href={`/api/radio/download/${t.id}`}
                      download
                      title="تحميل الملف الصوتي بصيغة MP3"
                      className="px-2.5 py-1.5 rounded-lg bg-[#1C1610] border border-[#D4AF37]/25 text-[#F5EFE6] hover:border-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                      تحميل
                    </a>
                    {canAnyRadioMod && (
                      <>
                        {canControl && (
                          <button
                            onClick={() => control({ action: 'select', trackId: t.id })}
                            className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] text-xs font-semibold whitespace-nowrap"
                          >
                            تشغيل الآن
                          </button>
                        )}
                        {canEdit && (
                          <>
                            <button onClick={() => moveTrack(idx, -1)} className="p-1.5 rounded hover:bg-white/10 text-[#D9C3A3]"><ArrowUp className="w-4 h-4" /></button>
                            <button onClick={() => moveTrack(idx, 1)} className="p-1.5 rounded hover:bg-white/10 text-[#D9C3A3]"><ArrowDown className="w-4 h-4" /></button>
                            <button
                              onClick={() => {
                                setEditingTrackId(t.id);
                                setEditingTitle(t.title);
                              }}
                              className="px-2.5 py-1 rounded hover:bg-white/10 text-xs text-[#D9C3A3]"
                            >
                              تعديل
                            </button>
                          </>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => toggleTrackPin(t.id, isPinned)}
                            title={isPinned ? 'فك تثبيت المقطع (مالك الموقع فقط)' : 'تثبيت المقطع نهائياً'}
                            className={`p-1.5 rounded hover:bg-white/10 ${isPinned ? 'text-[#D4AF37]' : 'text-[#D9C3A3]'}`}
                          >
                            {isPinned ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          </button>
                        )}
                        {canDelete && (isOwner || !isPinned) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isPinned) {
                                setConfirmDeleteTrackId(confirmDeleteTrackId === t.id ? null : t.id);
                              } else {
                                deleteTrack(t.id, false);
                              }
                            }}
                            title={isPinned ? 'حذف نهائي بإذن مالك الموقع' : 'حذف المقطع'}
                            className="p-1.5 rounded hover:bg-rose-500/20 text-rose-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {isOwner && confirmDeleteTrackId === t.id && (
                  <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-rose-200 font-semibold">
                      هذا المقطع مثبّت نهائياً — هل تأذن بصفتك مالك الموقع بحذفه نهائياً؟
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => deleteTrack(t.id, true)}
                        className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-500"
                      >
                        تأكيد الحذف النهائي
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTrackId(null)}
                        className="px-3 py-1 rounded-lg border border-white/20 text-[#D9C3A3]"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Official Radio Promo Studio (FM Voice + Mastering) */}
      {canUpload && (
        <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <Mic className="w-5 h-5 text-[#D4AF37]" />
                استوديو إنتاج الدعاية الإذاعية لخيمتنا
              </h3>
              <p className="text-xs text-[#D9C3A3] mt-0.5">
                أنتج دعاية إذاعية احترافية بصوت مذيع FM فخم مع خلفية موسيقية هادئة، تُضاف وتُثبّت مباشرة في الراديو وتكون جاهزة للتحميل.
              </p>
            </div>
            {promoTrack && (
              <a
                href={`/api/radio/download/${promoTrack.id}`}
                download
                className="px-4 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 inline-flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-4 h-4" />
                تحميل الدعاية الحالية (MP3)
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              value={promoTitle}
              onChange={(e) => setPromoTitle(e.target.value)}
              placeholder="عنوان الدعاية في قائمة الراديو"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
            />
            <select
              value={promoVoice}
              onChange={(e) => setPromoVoice(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
            >
              {PROMO_VOICE_OPTIONS.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label}
                </option>
              ))}
            </select>
            <select
              value={promoStyle}
              onChange={(e) => setPromoStyle(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
            >
              {PROMO_STYLE_OPTIONS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={4}
            value={promoScript}
            onChange={(e) => setPromoScript(e.target.value)}
            placeholder="نص الدعاية الإذاعية (خيمتنا · الموقع العربي الأول · تتميز · رسالتنا · تواصل معنا)"
            className="px-3.5 py-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#D9C3A3] cursor-pointer">
              <input
                type="checkbox"
                checked={promoWithBed}
                onChange={(e) => setPromoWithBed(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4"
              />
              <span>إضافة خلفية موسيقية دافئة ومعالجة صوتية إذاعية (FM Mastering)</span>
            </label>
            <button
              type="button"
              disabled={promoGenerating || !promoScript.trim()}
              onClick={generatePromoTrack}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:bg-[#E5C158] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              <Mic className="w-4 h-4" />
              {promoGenerating ? 'جاري تسجيل وإخراج الدعاية...' : 'توليد وبث الدعاية في الراديو الآن'}
            </button>
          </div>
        </section>
      )}

      {/* Granular Radio Upload / Edit / Schedule Panels */}
      {(canUpload || canEdit || canSchedule || adminMode) && canAnyRadioMod && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(canUpload || canEdit) && (
            <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-6 flex flex-col gap-4">
              {canUpload && (
                <>
                  <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                    <Upload className="w-5 h-5 text-[#D4AF37]" />
                    رفع ملفات صوتية من الهاتف أو الجهاز
                  </h3>
                  <p className="text-xs text-[#D9C3A3]">
                    يدعم صيغ MP3 و M4A و AAC و WAV و OGG و OPUS و WEBM و FLAC و AMR (حتى 60 ميجابايت للملف) مع حفظ فوري في قاعدة البيانات.
                  </p>
                  <input
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="اسم المقطع (اختياري عند رفع ملف واحد)"
                    className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      value={uploadArtist}
                      onChange={(e) => setUploadArtist(e.target.value)}
                      placeholder="اسم المقدم أو المنشد"
                      className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                    />
                    <input
                      type="number"
                      value={uploadDuration}
                      onChange={(e) => setUploadDuration(e.target.value)}
                      placeholder="المدة بالثواني"
                      className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums"
                    />
                  </div>
                  {uploadErrMsg && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-red-950/60 border border-red-400/40 text-xs text-red-200">
                      {uploadErrMsg}
                    </div>
                  )}
                  {uploadSuccessMsg && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/50 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>{uploadSuccessMsg}</span>
                    </div>
                  )}
                  <label className={`cursor-pointer py-3 px-4 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold text-center hover:bg-[#E5C158] transition-colors ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                    {uploading ? 'جاري الرفع والحفظ في قاعدة البيانات...' : 'اختيار ملفات صوتية للرفع'}
                    <input
                      type="file"
                      multiple
                      disabled={uploading}
                      accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.webm,.flac,.amr,.3gp,.mp4,.wma"
                      onChange={handleUpload}
                      className="hidden"
                    />
                  </label>
                </>
              )}

              {canEdit && (
                <div className={`${canUpload ? 'pt-4 border-t border-[#D4AF37]/15' : ''} flex gap-2`}>
                  <input
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="إنشاء قائمة تشغيل جديدة"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                  />
                  <button onClick={createPlaylist} className="px-4 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37]">
                    حفظ القائمة
                  </button>
                </div>
              )}
            </section>
          )}

          {canSchedule && (
            <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-6 flex flex-col gap-4">
              <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#D4AF37]" />
                جدولة البث التلقائي من الخادم
              </h3>
              <p className="text-xs text-[#D9C3A3]">تعمل الجدولة تلقائياً من الخادم حتى عند إغلاق متصفح المشرف.</p>
              <select
                value={schedTrackId}
                onChange={(e) => setSchedTrackId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
              >
                <option value="">اختر المقطع الصوتي المجدول</option>
                {(radio?.tracks || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={schedDate}
                onChange={(e) => setSchedDate(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
              />
              <button onClick={createSchedule} className="py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold">
                إضافة لجدول البث
              </button>

              <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pt-2">
                {(radio?.schedules || []).map((s) => (
                  <div key={s.id} className="p-2.5 rounded-lg bg-[#0B0907] border border-white/10 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#F5EFE6]">{s.track_title || s.playlist_name}</p>
                      <p className="text-[11px] text-[#D9C3A3] font-mono-nums">
                        {new Date(s.scheduled_start).toLocaleString('ar-SA')} · {s.status === 'played' ? 'تم التشغيل' : 'مجدول'}
                      </p>
                    </div>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/radio/schedules/${s.id}`, { method: 'DELETE' });
                        await refreshRadio();
                      }}
                      className="text-rose-300 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Radio Moderators Assignment & Granular Permissions */}
      {canManageModerators && (
        <section className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#D4AF37]" />
                إدارة مشرفي الراديو وصلاحياتهم
              </h3>
              <p className="text-xs text-[#D9C3A3] mt-1">
                عيّن مشرفين مخصصين لإدارة الراديو وحدد بدقة الصلاحيات المسموح بها لكل مشرف.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Assign / Update Form */}
            <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/20 flex flex-col gap-3">
              <label className="text-xs font-bold text-[#D9C3A3] flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-[#D4AF37]" />
                اختيار عضو لتعيينه أو تعديل صلاحياته
              </label>
              <select
                value={selectedModUserId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedModUserId(val);
                  const existing = moderators.find((m) => String(m.user_id) === val);
                  if (existing) {
                    setSelectedModPerms(existing.permissions);
                  }
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
              >
                <option value="">-- اختر العضو --</option>
                {candidateUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} (@{u.username})
                  </option>
                ))}
              </select>

              <div className="flex flex-col gap-2 pt-1">
                <p className="text-xs font-semibold text-[#D4AF37]">الصلاحيات الممنوحة لمشرف الراديو:</p>
                {RADIO_PERM_LABELS.map((perm) => {
                  const checked = selectedModPerms.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`p-2.5 rounded-lg border text-xs flex items-center gap-2.5 cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#D4AF37]/10 border-[#D4AF37]/50 text-[#F5EFE6]'
                          : 'bg-[#14100C] border-white/10 text-[#D9C3A3]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModPerm(perm.key)}
                        className="accent-[#D4AF37] w-4 h-4"
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>

              <button
                disabled={!selectedModUserId || savingMod}
                onClick={() => saveRadioModerator()}
                className="py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold disabled:opacity-50"
              >
                {savingMod ? 'جاري الحفظ...' : 'حفظ صلاحيات مشرف الراديو'}
              </button>
            </div>

            {/* Active Radio Moderators List */}
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-bold text-[#D9C3A3]">
                مشرفو الراديو الحاليون ({moderators.length})
              </p>
              {moderators.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#0B0907] border border-white/10 text-center text-xs text-[#D9C3A3]/70">
                  لم يتم تعيين مشرفي راديو إضافيين حتى الآن.
                </div>
              ) : (
                moderators.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/20 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#1C1610] border border-[#D4AF37]/40 flex items-center justify-center text-xs font-bold text-[#D4AF37] overflow-hidden shrink-0">
                          {m.avatar_url ? (
                            <img src={m.avatar_url} alt={m.display_name} className="w-full h-full object-cover" />
                          ) : (
                            m.display_name.slice(0, 1)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#F5EFE6] truncate">{m.display_name}</p>
                          <p className="text-[11px] text-[#D9C3A3] truncate">@{m.username}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedModUserId(String(m.user_id));
                            setSelectedModPerms(m.permissions);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/30 text-[11px] text-[#D4AF37] hover:bg-[#D4AF37]/10"
                        >
                          تعديل
                        </button>
                        <button
                          onClick={() => saveRadioModerator(m.user_id, [])}
                          className="px-2.5 py-1 rounded-lg border border-rose-500/30 text-[11px] text-rose-300 hover:bg-rose-500/10"
                        >
                          سحب
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.permissions.map((pk) => {
                        const meta = RADIO_PERM_LABELS.find((x) => x.key === pk);
                        return (
                          <span
                            key={pk}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] text-[10px] font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {meta?.label || pk}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
