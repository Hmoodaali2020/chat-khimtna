import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import {
  signOutFirebase,
  subscribeFirebaseAuth,
  syncFirebasePreferences,
  syncFirebaseUserData,
} from '../lib/firebase';
import {
  isNotifSoundsMuted,
  playOwnerEntrySound,
  playPmSound,
  setNotifSoundsMutedStorage,
  unlockWebAudio,
} from '../utils/sound';
import type {
  AuthUserPayload,
  ColorMode,
  HomeContentConfig,
  PageId,
  PrivateMessageItem,
  RadioSnapshot,
  VoiceBroadcastState,
} from '../types/kheimtna';
import {
  DEFAULT_SITE_COLOR_KEY,
  DEFAULT_SITE_TEMPLATE_KEY,
  resolveSiteTheme,
  type SiteTemplateColorDef,
  type SiteTemplateDef,
} from '../constants/siteThemes';
import { buildPathFromRoute, parsePathToRoute, withBasePath } from '../lib/routes';

export const FREE_THEMES = [
  { key: 'obsidian-gold', name: 'منتصف الليل والذهب', swatch: '#E5B84B', bg: '#080B12' },
  { key: 'emerald-oasis', name: 'واحة زمردية', swatch: '#34D399', bg: '#041310' },
  { key: 'royal-sapphire', name: 'ياقوت أزرق', swatch: '#38BDF8', bg: '#060D1F' },
  { key: 'desert-copper', name: 'نحاس الغروب', swatch: '#FB923C', bg: '#130A0E' },
] as const;

export const FONT_FAMILIES = [
  { key: 'Cairo', label: 'القاهرة (Cairo)' },
  { key: 'Tajawal', label: 'تجوّل (Tajawal)' },
  { key: 'Amiri', label: 'أميري (Amiri)' },
  { key: 'IBM Plex Sans Arabic', label: 'IBM عربي' },
] as const;

export const FONT_SIZES = [
  { key: 'sm' as const, label: 'صغير', px: '12px' },
  { key: 'md' as const, label: 'متوسط', px: '13.5px' },
  { key: 'lg' as const, label: 'كبير', px: '15.5px' },
];

export const DEFAULT_HOME_CONTENT_FALLBACK: HomeContentConfig = {
  site_name: 'خيمتنا',
  site_slogan: 'خيمتنا.. جمعتنا أحلى',
  hero_description:
    'منصة عربية تجمع المجالس التفاعلية والدردشة المباشرة، إذاعة خيمتنا المتزامنة، متجر الهدايا، الأوسمة والمستويات، والمسابقات الحية في تجربة مستوحاة من دفء الخيمة العربية.',
  primary_cta: 'دخول سريع للدردشة',
  login_cta: 'تسجيل الدخول',
  register_cta: 'إنشاء حساب',
  rooms_cta: 'استعراض الغرف',
  sections_heading: 'أقسام خيمتنا',
  footer_text: 'خيمتنا – KHEIMTNA · خيمتنا.. جمعتنا أحلى · جميع الحقوق محفوظة',
  slides: [
    { id: 1, title: 'خيمة الضيافة والبدو ليلاً', phrase: 'خيمتنا.. هنا تحلى اللمة', artType: 'camp-lanterns' },
    { id: 2, title: 'قافلة الإبل والبدو عند الغروب', phrase: 'أصالة الصحراء ورفقة الدرب', artType: 'caravan-twilight' },
    { id: 3, title: 'جلسة القهوة العربية والأصحاب', phrase: 'مكانك بين أهلك وناسك', artType: 'dallah-hearth' },
    { id: 4, title: 'أمسية العود والسمر البدوي', phrase: 'سوالفنا ما تنتهي تحت النجوم', artType: 'oud-stargaze' },
    { id: 5, title: 'الصقار والخيمة التراثية', phrase: 'حيّاكم الله في خيمتنا', artType: 'falcon-ridge' },
  ],
};

export interface CelebrationBanner {
  id: string;
  kind: 'gift' | 'badge' | 'level' | 'info' | 'owner';
  title: string;
  subtitle: string;
  icon?: string;
  kingImage?: string;
}

interface AppContextValue {
  page: PageId;
  navigate: (p: PageId, opts?: { roomId?: number; profileUsername?: string; pmUserId?: number }) => void;
  activeRoomId: number;
  setActiveRoomId: (id: number) => void;
  profileUsername: string | null;
  pmTargetUserId: number | null;
  setPmTargetUserId: (id: number | null) => void;
  pmBoxOpen: boolean;
  setPmBoxOpen: (open: boolean) => void;
  openPmBoxWithUser: (userId: number) => void;
  supportPrefill: { subject?: string; message?: string } | null;
  setSupportPrefill: (prefill: { subject?: string; message?: string } | null) => void;
  openQuickOwnerContact: (subject: string, message: string) => void;
  user: AuthUserPayload | null;
  hasSiteOwner: boolean;
  onlineCount: number;
  siteSettings: Record<string, string>;
  homeContent: HomeContentConfig;
  refreshHomeContent: () => Promise<void>;
  theme: string;
  siteTemplateKey: string;
  siteTemplateColorKey: string;
  activeTemplate: SiteTemplateDef;
  activeTemplateColor: SiteTemplateColorDef;
  activateSiteTheme: (templateKey: string, colorKey: string) => Promise<void>;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  fontFamily: string;
  fontSize: 'sm' | 'md' | 'lg';
  fontColor: string;
  updateAppearance: (opts: { theme_key?: string; font_family?: string; font_size?: 'sm' | 'md' | 'lg'; font_color?: string }) => Promise<void>;
  notifSoundsMuted: boolean;
  setNotifSoundsMuted: (muted: boolean) => void;
  refreshAuth: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  loginSuccess: (token: string, user: AuthUserPayload) => void;
  logout: () => Promise<void>;
  celebrations: CelebrationBanner[];
  pushCelebration: (c: Omit<CelebrationBanner, 'id'>) => void;
  dismissCelebration: (id: string) => void;
  wsSubscribe: (listener: (event: string, payload: unknown) => void) => () => void;
  wsSend: (event: string, payload?: unknown) => void;
  radio: RadioSnapshot | null;
  radioMuted: boolean;
  setRadioMuted: (m: boolean) => void;
  localVolume: number;
  setLocalVolume: (v: number) => void;
  audioUnlocked: boolean;
  radioBuffering: boolean;
  radioLowBandwidth: boolean;
  setRadioLowBandwidth: (low: boolean) => void;
  unlockAudio: () => void;
  refreshRadio: () => Promise<void>;
  getLiveRadioPosition: (snapOverride?: RadioSnapshot | null) => number;
  broadcast: VoiceBroadcastState | null;
  refreshBroadcast: () => Promise<void>;
  isBroadcastingMic: boolean;
  isListeningBroadcast: boolean;
  broadcastMuted: boolean;
  setBroadcastMuted: (m: boolean) => void;
  broadcastError: string | null;
  startMicBroadcast: (title?: string) => Promise<void>;
  stopMicBroadcast: () => Promise<void>;
  enableBroadcastListening: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialRoute = typeof window !== 'undefined' ? parsePathToRoute(window.location.pathname) : { page: 'hero' as PageId };
  const [page, setPage] = useState<PageId>(initialRoute.page);
  const [activeRoomId, setActiveRoomId] = useState<number>(initialRoute.roomId || 1);
  const [profileUsername, setProfileUsername] = useState<string | null>(initialRoute.profileUsername || null);
  const [pmTargetUserId, setPmTargetUserId] = useState<number | null>(null);
  const [pmBoxOpen, setPmBoxOpen] = useState<boolean>(false);
  const [supportPrefill, setSupportPrefill] = useState<{ subject?: string; message?: string } | null>(null);
  const [user, setUser] = useState<AuthUserPayload | null>(null);
  const [hasSiteOwner, setHasSiteOwner] = useState<boolean>(true);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [homeContent, setHomeContent] = useState<HomeContentConfig>(DEFAULT_HOME_CONTENT_FALLBACK);
  const [siteTemplateKey, setSiteTemplateKey] = useState<string>(
    () => localStorage.getItem('kheimtna_site_template') || DEFAULT_SITE_TEMPLATE_KEY
  );
  const [siteTemplateColorKey, setSiteTemplateColorKey] = useState<string>(
    () => localStorage.getItem('kheimtna_site_color') || DEFAULT_SITE_COLOR_KEY
  );
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('kheimtna_theme') || 'obsidian-gold');
  const [colorMode] = useState<ColorMode>('dark');
  const [fontFamily, setFontFamily] = useState<string>(() => localStorage.getItem('kheimtna_font_family') || 'Cairo');
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => (localStorage.getItem('kheimtna_font_size') as 'sm' | 'md' | 'lg') || 'md');
  const [fontColor, setFontColor] = useState<string>(() => localStorage.getItem('kheimtna_font_color') || '#F8FAFC');
  const [notifSoundsMuted, setNotifSoundsMutedState] = useState<boolean>(() => isNotifSoundsMuted());
  const [fbVerifiedUid, setFbVerifiedUid] = useState<string | null>(null);
  const [celebrations, setCelebrations] = useState<CelebrationBanner[]>([]);
  const [radio, setRadio] = useState<RadioSnapshot | null>(null);
  const [radioMuted, setRadioMuted] = useState<boolean>(false);
  const [localVolume, setLocalVolume] = useState<number>(0.75);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [radioBuffering, setRadioBuffering] = useState<boolean>(false);
  const [radioLowBandwidth, setRadioLowBandwidthState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kheimtna_radio_low_bw');
      if (saved === '1') return true;
      if (saved === '0') return false;
      const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
      if (nav.connection?.saveData) return true;
      if (nav.connection?.effectiveType && ['slow-2g', '2g', '3g'].includes(nav.connection.effectiveType)) {
        return true;
      }
    } catch {
      // ignore navigator/storage issues
    }
    return false;
  });
  const setRadioLowBandwidth = useCallback((low: boolean) => {
    setRadioLowBandwidthState(low);
    try {
      localStorage.setItem('kheimtna_radio_low_bw', low ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);
  const [broadcast, setBroadcast] = useState<VoiceBroadcastState | null>(null);
  const [isBroadcastingMic, setIsBroadcastingMic] = useState<boolean>(false);
  const [isListeningBroadcast, setIsListeningBroadcast] = useState<boolean>(false);
  const [broadcastMuted, setBroadcastMutedState] = useState<boolean>(false);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  const setColorMode = useCallback((_mode: ColorMode) => {
    document.documentElement.classList.add('dark');
    document.documentElement.setAttribute('data-color-mode', 'dark');
    localStorage.setItem('kheimtna_color_mode', 'dark');
  }, []);

  const toggleColorMode = useCallback(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.setAttribute('data-color-mode', 'dark');
    localStorage.setItem('kheimtna_color_mode', 'dark');
  }, []);

  const setNotifSoundsMuted = useCallback((muted: boolean) => {
    setNotifSoundsMutedStorage(muted);
    setNotifSoundsMutedState(muted);
  }, []);

  const openPmBoxWithUser = useCallback((userId: number) => {
    setPmTargetUserId(userId);
    setPmBoxOpen(true);
  }, []);

  const openQuickOwnerContact = useCallback((subject: string, message: string) => {
    setSupportPrefill({ subject, message });
    const nextPage: PageId = userRef.current ? 'contact-admin' : 'login';
    setPage(nextPage);
    try {
      const nextPath = withBasePath(buildPathFromRoute(nextPage));
      if (window.location.pathname !== nextPath) {
        window.history.pushState(null, '', nextPath);
      }
    } catch {
      // ignore history errors inside sandboxed iframes
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const unlockOnce = () => unlockWebAudio();
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeFirebaseAuth(({ firebaseUser }) => {
      if (firebaseUser && firebaseUser.emailVerified) {
        setFbVerifiedUid(firebaseUser.uid);
      } else {
        setFbVerifiedUid(null);
      }
    });
    return unsub;
  }, []);

  const { template: activeTemplate, color: activeTemplateColor } = resolveSiteTheme(
    siteTemplateKey,
    siteTemplateColorKey
  );

  useEffect(() => {
    const { template, color } = resolveSiteTheme(siteTemplateKey, siteTemplateColorKey);
    const root = document.documentElement;
    root.setAttribute('data-template', template.key);
    root.setAttribute('data-template-color', color.key);
    root.style.setProperty('--theme-bg', color.bg);
    root.style.setProperty('--theme-surface', color.surface);
    root.style.setProperty('--theme-surface-2', color.surface2);
    root.style.setProperty('--theme-accent', color.accent);
    root.style.setProperty('--theme-accent-strong', color.accentStrong);
    root.style.setProperty('--theme-on-accent', color.onAccent);
    root.style.setProperty('--theme-text', color.text);
    root.style.setProperty('--theme-muted', color.muted);
    root.style.setProperty('--theme-border', color.border);
    localStorage.setItem('kheimtna_site_template', template.key);
    localStorage.setItem('kheimtna_site_color', color.key);
  }, [siteTemplateKey, siteTemplateColorKey]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.setAttribute('data-color-mode', 'dark');
    localStorage.setItem('kheimtna_color_mode', 'dark');
  }, []);

  useEffect(() => {
    const px = FONT_SIZES.find((s) => s.key === fontSize)?.px || '13.5px';
    document.documentElement.style.setProperty('--user-font-family', `'${fontFamily}', system-ui, sans-serif`);
    document.documentElement.style.setProperty('--user-font-size', px);
    document.documentElement.style.setProperty('--user-font-color', fontColor);
    localStorage.setItem('kheimtna_font_family', fontFamily);
    localStorage.setItem('kheimtna_font_size', fontSize);
    localStorage.setItem('kheimtna_font_color', fontColor);
  }, [fontFamily, fontSize, fontColor]);

  useEffect(() => {
    if (user?.profile) {
      if (user.profile.theme_key) setTheme(user.profile.theme_key);
      if (user.profile.font_family) setFontFamily(user.profile.font_family);
      if (user.profile.font_size) setFontSize(user.profile.font_size);
      if (user.profile.font_color) setFontColor(user.profile.font_color);
    }
  }, [user?.id, user?.profile?.theme_key, user?.profile?.font_family, user?.profile?.font_size, user?.profile?.font_color]);

  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Set<(event: string, payload: unknown) => void>>(new Set());
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const prefetchedTrackIdsRef = useRef<Set<string>>(new Set());
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightBlobRef = useRef<Set<string>>(new Set());
  const loadedTrackKeyRef = useRef<string>('');
  const lastSeekAtRef = useRef<number>(0);
  const errorRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const radioRef = useRef<RadioSnapshot | null>(null);
  const radioClockOffsetRef = useRef<number>(0);
  const radioMutedRef = useRef<boolean>(false);
  const radioLowBandwidthRef = useRef<boolean>(radioLowBandwidth);
  const stallFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userRef = useRef<AuthUserPayload | null>(null);
  const lastFbSyncRef = useRef<string>('');
  const refreshRadioRef = useRef<() => Promise<void>>(async () => {});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isBroadcastingMicRef = useRef<boolean>(false);
  const broadcastMutedRef = useRef<boolean>(false);
  const isListeningBroadcastRef = useRef<boolean>(false);
  const broadcastAudioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaSourceRef = useRef<MediaSource | null>(null);
  const sourceBufferRef = useRef<SourceBuffer | null>(null);
  const mseQueueRef = useRef<Uint8Array[]>([]);
  const mseMimeRef = useRef<string>('');
  const fallbackBlobQueueRef = useRef<Blob[]>([]);
  const fallbackPlayingRef = useRef<boolean>(false);
  const broadcastInitChunkSentRef = useRef<boolean>(false);
  userRef.current = user;
  radioRef.current = radio;
  radioMutedRef.current = radioMuted;
  radioLowBandwidthRef.current = radioLowBandwidth;
  isBroadcastingMicRef.current = isBroadcastingMic;
  broadcastMutedRef.current = broadcastMuted;
  isListeningBroadcastRef.current = isListeningBroadcast;

  useEffect(() => {
    if (!fbVerifiedUid || !user) return;
    const sig = `${fbVerifiedUid}|${user.profile.display_name}|${user.profile.avatar_url}|${user.roles[0]?.name || ''}|${user.profile.has_diamond_frame || 0}|${user.email_verified}|${theme}|${fontFamily}|${fontSize}|${fontColor}|${notifSoundsMuted}`;
    if (lastFbSyncRef.current === sig) return;
    lastFbSyncRef.current = sig;
    syncFirebaseUserData({
      displayName: user.profile.display_name,
      avatarUrl: user.profile.avatar_url,
      roleName: user.roles[0]?.name || 'عضو',
      hasDiamondFrame: Boolean(user.profile.has_diamond_frame),
      emailConfirmed: user.email_verified === 1,
    }).catch(() => {});
    syncFirebasePreferences({
      themeKey: theme,
      fontFamily,
      fontSize,
      fontColor,
      soundEnabled: !notifSoundsMuted,
    }).catch(() => {});
  }, [
    fbVerifiedUid,
    user?.id,
    user?.profile.display_name,
    user?.profile.avatar_url,
    user?.profile.has_diamond_frame,
    user?.email_verified,
    theme,
    fontFamily,
    fontSize,
    fontColor,
    notifSoundsMuted,
  ]);

  const pushCelebration = useCallback((c: Omit<CelebrationBanner, 'id'>) => {
    const id = `${Date.now()}-${Math.random()}`;
    setCelebrations((prev) => [...prev.slice(-2), { ...c, id }]);
    setTimeout(() => {
      setCelebrations((prev) => prev.filter((x) => x.id !== id));
    }, 5500);
  }, []);

  const dismissCelebration = useCallback((id: string) => {
    setCelebrations((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await apiFetch<{
        hasSiteOwner: boolean;
        onlineCount: number;
        settings: Record<string, string>;
        homeContent?: HomeContentConfig;
      }>('/api/auth/status');
      setHasSiteOwner(data.hasSiteOwner);
      setOnlineCount(data.onlineCount || 1);
      const nextSettings = data.settings || {};
      setSiteSettings(nextSettings);
      if (nextSettings.site_template_key || nextSettings.site_template_color_key) {
        const resolved = resolveSiteTheme(nextSettings.site_template_key, nextSettings.site_template_color_key);
        setSiteTemplateKey(resolved.template.key);
        setSiteTemplateColorKey(resolved.color.key);
      }
      if (data.homeContent) setHomeContent(data.homeContent);
    } catch {
      // ignore initial transient error
    }
  }, []);

  const refreshHomeContent = useCallback(async () => {
    try {
      const d = await apiFetch<{ content: HomeContentConfig }>('/api/home-content');
      if (d.content) setHomeContent(d.content);
    } catch {
      // ignore
    }
  }, []);

  const activateSiteTheme = useCallback(async (templateKey: string, colorKey: string) => {
    const res = await apiFetch<{
      ok: boolean;
      site_template_key: string;
      site_template_color_key: string;
    }>('/api/admin/site-theme', {
      method: 'PUT',
      body: JSON.stringify({ template_key: templateKey, color_key: colorKey }),
    });
    const resolved = resolveSiteTheme(res.site_template_key || templateKey, res.site_template_color_key || colorKey);
    setSiteTemplateKey(resolved.template.key);
    setSiteTemplateColorKey(resolved.color.key);
    setSiteSettings((prev) => ({
      ...prev,
      site_template_key: resolved.template.key,
      site_template_color_key: resolved.color.key,
    }));
  }, []);

  const updateAppearance = useCallback(
    async (opts: { theme_key?: string; font_family?: string; font_size?: 'sm' | 'md' | 'lg'; font_color?: string }) => {
      if (opts.theme_key) setTheme(opts.theme_key);
      if (opts.font_family) setFontFamily(opts.font_family);
      if (opts.font_size) setFontSize(opts.font_size);
      if (opts.font_color) setFontColor(opts.font_color);
      if (getAuthToken()) {
        try {
          const res = await apiFetch<{ user: AuthUserPayload }>('/api/profile', {
            method: 'PUT',
            body: JSON.stringify(opts),
          });
          if (res.user) setUser(res.user);
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const refreshAuth = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const data = await apiFetch<{ user: AuthUserPayload }>('/api/auth/me');
      setUser(data.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const getLiveRadioPosition = useCallback((snapOverride?: RadioSnapshot | null): number => {
    const r = snapOverride ?? radioRef.current;
    if (!r || !r.currentTrack) return 0;
    const dur = Math.max(1, r.currentTrack.duration_seconds || 180);
    if (r.state.is_playing !== 1) {
      return Math.max(0, Math.min(dur, r.state.pause_offset_sec || r.positionSec || 0));
    }
    if (r.state.started_at_ms > 0) {
      const serverNow = Date.now() + radioClockOffsetRef.current;
      const elapsed = (serverNow - r.state.started_at_ms) / 1000;
      return Math.max(0, Math.min(dur, elapsed));
    }
    return Math.max(0, Math.min(dur, r.positionSec || 0));
  }, []);

  const refreshRadio = useCallback(async () => {
    try {
      const reqStart = Date.now();
      const snap = await apiFetch<RadioSnapshot>('/api/radio/state');
      const rtt = Math.max(0, Date.now() - reqStart);
      if (snap.serverNowMs) {
        radioClockOffsetRef.current = snap.serverNowMs - (reqStart + Math.round(rtt / 2));
      }
      setRadio(snap);
    } catch {
      // ignore
    }
  }, []);
  refreshRadioRef.current = refreshRadio;

  const refreshBroadcast = useCallback(async () => {
    try {
      const snap = await apiFetch<VoiceBroadcastState>('/api/broadcast/state');
      setBroadcast(snap);
    } catch {
      // ignore
    }
  }, []);

  const cleanupBroadcastPlayback = useCallback(() => {
    mseQueueRef.current = [];
    fallbackBlobQueueRef.current = [];
    fallbackPlayingRef.current = false;
    sourceBufferRef.current = null;
    mseMimeRef.current = '';
    if (mediaSourceRef.current) {
      try {
        if (mediaSourceRef.current.readyState === 'open') {
          mediaSourceRef.current.endOfStream();
        }
      } catch {
        // ignore
      }
      mediaSourceRef.current = null;
    }
    if (broadcastAudioElRef.current) {
      try {
        broadcastAudioElRef.current.pause();
        const prevSrc = broadcastAudioElRef.current.src;
        broadcastAudioElRef.current.removeAttribute('src');
        if (prevSrc && prevSrc.startsWith('blob:')) URL.revokeObjectURL(prevSrc);
      } catch {
        // ignore
      }
    }
    setIsListeningBroadcast(false);
  }, []);

  const cleanupMicCapture = useCallback(() => {
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      mediaRecorderRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current = null;
    }
    broadcastInitChunkSentRef.current = false;
    setIsBroadcastingMic(false);
  }, []);

  const flushMseQueue = useCallback(() => {
    const sb = sourceBufferRef.current;
    if (!sb || sb.updating || mseQueueRef.current.length === 0) return;
    const next = mseQueueRef.current.shift();
    if (!next) return;
    try {
      sb.appendBuffer(next.buffer.slice(next.byteOffset, next.byteOffset + next.byteLength) as ArrayBuffer);
      const audio = broadcastAudioElRef.current;
      if (audio && audio.buffered.length > 0) {
        const end = audio.buffered.end(audio.buffered.length - 1);
        if (end - audio.currentTime > 2.5) {
          audio.currentTime = Math.max(0, end - 0.35);
        }
      }
    } catch {
      // reset queue on codec hiccup
      mseQueueRef.current = [];
    }
  }, []);

  const playNextFallbackBlob = useCallback(() => {
    if (fallbackPlayingRef.current || broadcastMutedRef.current) return;
    const blob = fallbackBlobQueueRef.current.shift();
    if (!blob) return;
    fallbackPlayingRef.current = true;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.volume = 1;
    const done = () => {
      URL.revokeObjectURL(url);
      fallbackPlayingRef.current = false;
      if (fallbackBlobQueueRef.current.length > 0) {
        playNextFallbackBlob();
      }
    };
    audio.onended = done;
    audio.onerror = done;
    audio
      .play()
      .then(() => setIsListeningBroadcast(true))
      .catch(done);
  }, []);

  const ingestBroadcastChunk = useCallback(
    (base64Data: string, mimeType: string) => {
      if (broadcastMutedRef.current || isBroadcastingMicRef.current) return;
      if (!isListeningBroadcastRef.current) return;
      try {
        const binary = atob(base64Data);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const safeMime = mimeType || 'audio/webm;codecs=opus';
        const canMse = typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(safeMime);

        if (canMse) {
          if (!mediaSourceRef.current || mseMimeRef.current !== safeMime) {
            const ms = new MediaSource();
            mediaSourceRef.current = ms;
            mseMimeRef.current = safeMime;
            mseQueueRef.current = [];
            sourceBufferRef.current = null;
            if (!broadcastAudioElRef.current) {
              const el = new Audio();
              el.autoplay = true;
              broadcastAudioElRef.current = el;
            }
            const el = broadcastAudioElRef.current;
            const prevSrc = el.src;
            el.src = URL.createObjectURL(ms);
            if (prevSrc && prevSrc.startsWith('blob:')) URL.revokeObjectURL(prevSrc);
            el.muted = broadcastMutedRef.current;
            ms.addEventListener(
              'sourceopen',
              () => {
                try {
                  if (mediaSourceRef.current !== ms) return;
                  const sb = ms.addSourceBuffer(safeMime);
                  sb.mode = 'sequence';
                  sb.addEventListener('updateend', flushMseQueue);
                  sourceBufferRef.current = sb;
                  flushMseQueue();
                } catch {
                  // fallback silently
                }
              },
              { once: true }
            );
            el.play().catch(() => {});
          }
          if (mseQueueRef.current.length > 12) {
            mseQueueRef.current.splice(0, mseQueueRef.current.length - 4);
          }
          mseQueueRef.current.push(bytes);
          flushMseQueue();
        } else {
          const blob = new Blob([bytes], { type: safeMime });
          if (fallbackBlobQueueRef.current.length > 6) {
            fallbackBlobQueueRef.current.shift();
          }
          fallbackBlobQueueRef.current.push(blob);
          playNextFallbackBlob();
        }
      } catch {
        // ignore malformed chunk
      }
    },
    [flushMseQueue, playNextFallbackBlob]
  );

  const ingestBroadcastChunkRef = useRef(ingestBroadcastChunk);
  ingestBroadcastChunkRef.current = ingestBroadcastChunk;

  const setBroadcastMuted = useCallback((m: boolean) => {
    setBroadcastMutedState(m);
    if (broadcastAudioElRef.current) {
      broadcastAudioElRef.current.muted = m;
    }
    if (m) {
      fallbackBlobQueueRef.current = [];
    } else if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      setIsListeningBroadcast(true);
      wsRef.current.send(JSON.stringify({ event: 'broadcast:request_init', payload: {} }));
    }
  }, []);

  const enableBroadcastListening = useCallback(() => {
    setBroadcastMutedState(false);
    setIsListeningBroadcast(true);
    isListeningBroadcastRef.current = true;
    broadcastMutedRef.current = false;
    if (broadcastAudioElRef.current) {
      broadcastAudioElRef.current.muted = false;
      broadcastAudioElRef.current.play().catch(() => {});
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event: 'broadcast:request_init', payload: {} }));
    }
  }, []);

  const stopMicBroadcast = useCallback(async () => {
    cleanupMicCapture();
    setBroadcastError(null);
    try {
      const res = await apiFetch<{ state: VoiceBroadcastState }>('/api/broadcast/stop', { method: 'POST' });
      if (res.state) setBroadcast(res.state);
    } catch {
      refreshBroadcast();
    }
  }, [cleanupMicCapture, refreshBroadcast]);

  const startMicBroadcast = useCallback(
    async (title?: string) => {
      setBroadcastError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setBroadcastError('المتصفح الحالي لا يدعم الوصول إلى الميكروفون.');
        return;
      }
      if (typeof MediaRecorder === 'undefined') {
        setBroadcastError('المتصفح الحالي لا يدعم تسجيل وبث الصوت المباشر.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
        const chosenMime = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'audio/webm;codecs=opus';

        const res = await apiFetch<{ state: VoiceBroadcastState }>('/api/broadcast/start', {
          method: 'POST',
          body: JSON.stringify({ title: (title || '').trim(), mimeType: chosenMime }),
        });
        if (res.state) setBroadcast(res.state);

        mediaStreamRef.current = stream;
        broadcastInitChunkSentRef.current = false;
        const recorder = new MediaRecorder(stream, { mimeType: chosenMime, audioBitsPerSecond: 48000 });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (!ev.data || ev.data.size === 0) return;
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const isInit = !broadcastInitChunkSentRef.current;
          broadcastInitChunkSentRef.current = true;
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const base64 = result.includes(',') ? result.split(',')[1] : '';
            if (!base64 || base64.length > 175_000) return;
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  event: 'broadcast:audio_chunk',
                  payload: { data: base64, mimeType: chosenMime, isInit },
                })
              );
            }
          };
          reader.readAsDataURL(ev.data);
        };

        recorder.onstop = () => {
          setIsBroadcastingMic(false);
        };

        recorder.start(350);
        setIsBroadcastingMic(true);
        cleanupBroadcastPlayback();
      } catch (err) {
        cleanupMicCapture();
        setBroadcastError(err instanceof Error ? err.message : 'تعذر بدء البث الصوتي — تأكد من منح إذن الميكروفون.');
      }
    },
    [cleanupBroadcastPlayback, cleanupMicCapture]
  );

  useEffect(() => {
    refreshStatus();
    refreshRadio();
    refreshBroadcast();
    return () => {
      cleanupMicCapture();
      cleanupBroadcastPlayback();
    };
  }, [refreshStatus, refreshRadio, refreshBroadcast, cleanupMicCapture, cleanupBroadcastPlayback]);

  // WebSocket Connection & Auto-Reconnect
  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const sendClockPing = (ws: WebSocket) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ event: 'radio:ping', payload: { clientTs: Date.now() } }));
      }
    };

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        const tok = getAuthToken();
        if (tok) {
          ws.send(JSON.stringify({ event: 'auth', payload: { token: tok } }));
        }
        sendClockPing(ws);
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => sendClockPing(ws), 45_000);
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as { event: string; payload: unknown };
          if (parsed.event === 'presence:global') {
            const p = parsed.payload as { onlineCount: number };
            setOnlineCount(Math.max(1, p.onlineCount));
          } else if (parsed.event === 'radio:pong') {
            const p = parsed.payload as { clientTs?: number; serverNowMs?: number };
            if (p.clientTs && p.serverNowMs) {
              const rtt = Math.max(0, Date.now() - p.clientTs);
              if (rtt < 4000) {
                radioClockOffsetRef.current = p.serverNowMs - (p.clientTs + Math.round(rtt / 2));
              }
            }
          } else if (parsed.event === 'radio:state') {
            const snap = parsed.payload as RadioSnapshot;
            if (snap.serverNowMs && radioClockOffsetRef.current === 0) {
              radioClockOffsetRef.current = snap.serverNowMs - Date.now();
            }
            setRadio(snap);
          } else if (parsed.event === 'user:refresh') {
            refreshAuth();
          } else if (parsed.event === 'competition:started') {
            const c = parsed.payload as { title: string; question?: string; reward_coins: number };
            pushCelebration({
              kind: 'info',
              title: `🏆 بدأت مسابقة: ${c.title}`,
              subtitle: `${c.question ? `${c.question} · ` : ''}الجائزة: ${c.reward_coins} عملة`,
            });
          } else if (parsed.event === 'competition:winner_approved') {
            const w = parsed.payload as {
              competitionTitle: string;
              winnerName: string;
              questionText: string;
              prizeCoins: number;
            };
            pushCelebration({
              kind: 'gift',
              icon: '🏆',
              title: `الفائز في ${w.competitionTitle}: ${w.winnerName}`,
              subtitle: `السؤال: ${w.questionText} · الجائزة المحوّلة: ${w.prizeCoins} عملة`,
            });
            refreshAuth();
          } else if (parsed.event === 'badge:unlocked') {
            const b = parsed.payload as { name: string; points: number };
            pushCelebration({
              kind: 'badge',
              title: `وسام جديد: ${b.name}`,
              subtitle: `حصلت على +${b.points} نقطة خبرة`,
            });
            refreshAuth();
          } else if (parsed.event === 'level:up') {
            const l = parsed.payload as { name: string };
            pushCelebration({
              kind: 'level',
              title: 'ترقية مستوى!',
              subtitle: `ارتقيت إلى ${l.name}`,
            });
            refreshAuth();
          } else if (parsed.event === 'gift:received') {
            const g = parsed.payload as {
              senderName: string;
              quantity?: number;
              totalPrice?: number;
              gift: { name: string; icon: string; price?: number };
              receiverShare: number;
            };
            const qty = g.quantity && g.quantity > 1 ? g.quantity : 1;
            const totalVal = g.totalPrice ?? (g.gift.price || 0) * qty;
            pushCelebration({
              kind: 'gift',
              icon: g.gift.icon,
              title: `هدية من ${g.senderName}: ${g.gift.name}${qty > 1 ? ` × ${qty}` : ''}`,
              subtitle: `القيمة ${totalVal} عملة · نصيبك (5%): +${g.receiverShare} عملة`,
            });
            refreshAuth();
          } else if (parsed.event === 'notification:new') {
            refreshAuth();
          } else if (parsed.event === 'pm:new') {
            const pm = parsed.payload as PrivateMessageItem;
            if (userRef.current && pm.sender_id !== userRef.current.id) {
              playPmSound();
              refreshAuth();
              pushCelebration({
                kind: 'info',
                title: `رسالة خاصة من ${pm.sender_name || 'عضو'}`,
                subtitle: pm.content.length > 75 ? `${pm.content.slice(0, 75)}...` : pm.content,
              });
            }
          } else if (parsed.event === 'support:reply') {
            refreshAuth();
            pushCelebration({
              kind: 'info',
              title: 'رد جديد من إدارة خيمتنا',
              subtitle: 'وصلتك رسالة جديدة في صفحة التواصل مع الإدارة.',
            });
          } else if (parsed.event === 'support:accepted') {
            refreshAuth();
            pushCelebration({
              kind: 'info',
              title: 'تم قبول طلب التواصل ونقله للخاص',
              subtitle: 'قبل شيخ الخيمه محادثتك ونقل جميع الرسائل إلى صندوق الرسائل الخاصة.',
            });
          } else if (parsed.event === 'store:order_approved') {
            const ord = parsed.payload as { title?: string };
            refreshAuth();
            pushCelebration({
              kind: 'level',
              title: 'تم اعتماد طلب الشحن وتفعيله!',
              subtitle: `تم تفعيل "${ord.title || 'باقتك'}" وإضافة العملات والامتيازات إلى حسابك.`,
            });
          } else if (parsed.event === 'user:warning') {
            const w = parsed.payload as { reason?: string; actorName?: string };
            pushCelebration({
              kind: 'info',
              title: `⚠️ تنبيه إشرافي${w.actorName ? ` من ${w.actorName}` : ''}`,
              subtitle: w.reason || 'يرجى الالتزام بآداب وقوانين خيمتنا.',
            });
            refreshAuth();
          } else if (parsed.event === 'owner:entered') {
            const o = parsed.payload as { ownerName: string; roomName: string; kingImage?: string };
            playOwnerEntrySound();
            pushCelebration({
              kind: 'owner',
              title: `👑 تشريف ملكي: ${o.ownerName}`,
              subtitle: `حلّ ضيفاً مكرّماً في غرفة ${o.roomName}`,
              kingImage: o.kingImage || '/images/sheikh-owner.jpg',
            });
          } else if (parsed.event === 'broadcast:state') {
            const bs = parsed.payload as VoiceBroadcastState;
            setBroadcast(bs);
            if (bs.is_live !== 1) {
              cleanupBroadcastPlayback();
              if (isBroadcastingMicRef.current) {
                cleanupMicCapture();
              }
            } else if (isBroadcastingMicRef.current && userRef.current && bs.broadcaster_user_id !== userRef.current.id) {
              cleanupMicCapture();
            }
          } else if (parsed.event === 'broadcast:audio_chunk') {
            const chunk = parsed.payload as { data?: string; mimeType?: string };
            if (chunk.data) {
              ingestBroadcastChunkRef.current(chunk.data, chunk.mimeType || 'audio/webm;codecs=opus');
            }
          } else if (parsed.event === 'broadcast:denied') {
            const d = parsed.payload as { error?: string };
            setBroadcastError(d.error || 'غير مصرح بإرسال البث الصوتي');
            cleanupMicCapture();
          } else if (parsed.event === 'settings:updated') {
            const p = (parsed.payload || {}) as Record<string, string>;
            if (p.site_template_key || p.site_template_color_key) {
              const resolved = resolveSiteTheme(p.site_template_key, p.site_template_color_key);
              setSiteTemplateKey(resolved.template.key);
              setSiteTemplateColorKey(resolved.color.key);
            }
            refreshStatus();
          } else if (parsed.event === 'account:kicked') {
            const p = parsed.payload as { reason?: string };
            setAuthToken(null);
            setUser(null);
            setPage('hero');
            pushCelebration({
              kind: 'info',
              title: 'تنبيه من الإدارة',
              subtitle: p.reason || 'تم إنهاء جلستك من قبل الإدارة.',
            });
          }
          for (const fn of listenersRef.current) {
            fn(parsed.event, parsed.payload);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      for (const objUrl of blobCacheRef.current.values()) {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {
          // ignore
        }
      }
      blobCacheRef.current.clear();
      wsRef.current?.close();
    };
  }, [pushCelebration, refreshAuth, refreshStatus]);

  const wsSend = useCallback((event: string, payload?: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, payload }));
    }
  }, []);

  const wsSubscribe = useCallback((listener: (event: string, payload: unknown) => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Active Stay Heartbeat every 30s (only when visible and authenticated)
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await apiFetch<{ user: AuthUserPayload }>('/api/activity/heartbeat', {
          method: 'POST',
          body: JSON.stringify({ visible: true }),
        });
        if (res.user) setUser(res.user);
      } catch {
        // ignore
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  const getStreamPath = useCallback((trackId: number, low: boolean) => {
    return low ? `/api/radio/stream/${trackId}?q=low` : `/api/radio/stream/${trackId}`;
  }, []);

  const getTrackSourceUrl = useCallback(
    (trackId: number, low: boolean) => {
      const exactKey = `${trackId}:${low ? 'low' : 'std'}`;
      const cachedExact = blobCacheRef.current.get(exactKey);
      if (cachedExact) return cachedExact;
      if (low) {
        const cachedStd = blobCacheRef.current.get(`${trackId}:std`);
        if (cachedStd) return cachedStd;
      } else if (radioLowBandwidthRef.current) {
        const cachedLow = blobCacheRef.current.get(`${trackId}:low`);
        if (cachedLow) return cachedLow;
      }
      return getStreamPath(trackId, low);
    },
    [getStreamPath]
  );

  // Full-track RAM Blob pre-caching for upcoming tracks (up to 5MB) -> 0ms gapless switching even on weak/dropping internet
  const prefetchFullTrackBlob = useCallback(
    async (trackId: number, low = radioLowBandwidthRef.current) => {
      if (!trackId) return;
      const cacheKey = `${trackId}:${low ? 'low' : 'std'}`;
      if (blobCacheRef.current.has(cacheKey) || inFlightBlobRef.current.has(cacheKey)) return;
      inFlightBlobRef.current.add(cacheKey);
      try {
        const res = await fetch(getStreamPath(trackId, low));
        if (!res.ok) return;
        const lenHeader = Number(res.headers.get('content-length') || 0);
        if (lenHeader > 5 * 1024 * 1024) return;
        const blob = await res.blob();
        if (blob.size <= 0 || blob.size > 5 * 1024 * 1024) return;
        const objUrl = URL.createObjectURL(blob);
        if (blobCacheRef.current.size >= 8) {
          const oldestKey = blobCacheRef.current.keys().next().value;
          if (oldestKey) {
            const oldUrl = blobCacheRef.current.get(oldestKey);
            blobCacheRef.current.delete(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
          }
        }
        blobCacheRef.current.set(cacheKey, objUrl);
      } catch {
        // Fallback silently to HTTP streaming
      } finally {
        inFlightBlobRef.current.delete(cacheKey);
      }
    },
    [getStreamPath]
  );

  // Warm initial audio bytes immediately + pre-cache upcoming tracks once current stream is ready
  const warmTrackChunk = useCallback(
    (trackId: number, low = radioLowBandwidthRef.current) => {
      if (!trackId) return;
      const cacheKey = `${trackId}:${low ? 'low' : 'std'}`;
      if (blobCacheRef.current.has(cacheKey) || prefetchedTrackIdsRef.current.has(cacheKey)) return;
      prefetchedTrackIdsRef.current.add(cacheKey);
      const byteRange = low ? 'bytes=0-65535' : 'bytes=0-196607';
      fetch(getStreamPath(trackId, low), {
        headers: { Range: byteRange },
      }).catch(() => {
        prefetchedTrackIdsRef.current.delete(cacheKey);
      });
    },
    [getStreamPath]
  );

  // Synchronized Live Radio HTMLAudioElement controller:
  // Uses glitch-free playbackRate catch-up for small drift (0.45s..4.0s) and seeks only on large jumps (>4s) or track init
  const syncAudioToLiveNow = useCallback(
    (forceHardSeek = false) => {
      const audio = audioElRef.current;
      const r = radioRef.current;
      if (!audio || !r || !r.currentTrack || audio.readyState < 1 || audio.seeking) return;

      const dur = Math.max(1, r.currentTrack.duration_seconds || audio.duration || 180);
      const targetPos = Math.max(0, Math.min(Math.max(0, dur - 0.3), getLiveRadioPosition(r)));
      if (!Number.isFinite(targetPos)) return;

      const drift = targetPos - (audio.currentTime || 0);
      const absDrift = Math.abs(drift);
      const now = Date.now();

      if (forceHardSeek || absDrift > 4.0) {
        if (forceHardSeek || now - lastSeekAtRef.current >= 3500) {
          lastSeekAtRef.current = now;
          try {
            audio.playbackRate = 1.0;
            audio.currentTime = targetPos;
          } catch {
            // retry on next tick
          }
        }
        return;
      }

      if (absDrift > 0.45 && !audio.paused) {
        const nextRate = drift > 0 ? 1.04 : 0.96;
        if (Math.abs(audio.playbackRate - nextRate) > 0.005) {
          audio.playbackRate = nextRate;
        }
      } else if (Math.abs(audio.playbackRate - 1.0) > 0.005) {
        audio.playbackRate = 1.0;
      }
    },
    [getLiveRadioPosition]
  );

  useEffect(() => {
    if (!audioElRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audioElRef.current = audio;

      const clearStallTimer = () => {
        if (stallFallbackTimerRef.current) {
          clearTimeout(stallFallbackTimerRef.current);
          stallFallbackTimerRef.current = null;
        }
      };

      const onMetaOrReady = () => {
        clearStallTimer();
        setRadioBuffering(false);
        syncAudioToLiveNow(loadedTrackKeyRef.current !== '');
      };

      const onCanPlayThrough = () => {
        clearStallTimer();
        setRadioBuffering(false);
        // Once active track has plenty of buffer, pre-cache upcoming tracks completely in RAM
        const r = radioRef.current;
        const tracks = r?.tracks || [];
        if (r?.currentTrack && tracks.length > 1) {
          const curIdx = tracks.findIndex((t) => t.id === r.currentTrack!.id);
          if (curIdx >= 0) {
            const next1 = tracks[(curIdx + 1) % tracks.length];
            const useLow1 = radioLowBandwidthRef.current && Boolean(next1?.low_file_size);
            if (next1) prefetchFullTrackBlob(next1.id, useLow1).catch(() => {});
            if (tracks.length > 2) {
              const next2 = tracks[(curIdx + 2) % tracks.length];
              const useLow2 = radioLowBandwidthRef.current && Boolean(next2?.low_file_size);
              if (next2) prefetchFullTrackBlob(next2.id, useLow2).catch(() => {});
            }
          }
        }
      };

      const onWaiting = () => {
        setRadioBuffering(true);
        if (!radioLowBandwidthRef.current && !stallFallbackTimerRef.current) {
          stallFallbackTimerRef.current = setTimeout(() => {
            stallFallbackTimerRef.current = null;
            if (!radioLowBandwidthRef.current && audio.readyState < 3 && !audio.paused) {
              setRadioLowBandwidthState(true);
            }
          }, 2000);
        }
      };

      const onPause = () => {
        clearStallTimer();
        setRadioBuffering(false);
      };

      const onError = () => {
        clearStallTimer();
        setRadioBuffering(false);
        const r = radioRef.current;
        if (!r?.currentTrack || r.state.is_playing !== 1 || radioMutedRef.current) return;
        if (!radioLowBandwidthRef.current && r.currentTrack.low_file_size) {
          setRadioLowBandwidthState(true);
        }
        if (errorRetryTimerRef.current) clearTimeout(errorRetryTimerRef.current);
        errorRetryTimerRef.current = setTimeout(() => {
          errorRetryTimerRef.current = null;
          const latest = radioRef.current;
          if (!latest?.currentTrack || latest.state.is_playing !== 1 || radioMutedRef.current) return;
          loadedTrackKeyRef.current = '';
          const useLow = Boolean(latest.currentTrack.low_file_size) && (radioLowBandwidthRef.current || true);
          audio.src = getStreamPath(latest.currentTrack.id, useLow);
          audio.load();
          audio.play().catch(() => {});
        }, 1200);
      };

      const onTrackEnded = () => {
        clearStallTimer();
        setRadioBuffering(false);
        audio.playbackRate = 1.0;
        refreshRadioRef.current().catch(() => {});
      };

      audio.addEventListener('waiting', onWaiting);
      audio.addEventListener('stalled', onWaiting);
      audio.addEventListener('loadedmetadata', onMetaOrReady);
      audio.addEventListener('canplay', () => {
        clearStallTimer();
        setRadioBuffering(false);
      });
      audio.addEventListener('canplaythrough', onCanPlayThrough);
      audio.addEventListener('playing', () => {
        clearStallTimer();
        setRadioBuffering(false);
        syncAudioToLiveNow(false);
      });
      audio.addEventListener('pause', onPause);
      audio.addEventListener('error', onError);
      audio.addEventListener('ended', onTrackEnded);
    }
    const duckForVoice = isBroadcastingMic || (broadcast?.is_live === 1 && isListeningBroadcast && !broadcastMuted);
    audioElRef.current.muted = radioMuted || duckForVoice;
    audioElRef.current.volume = radioMuted || duckForVoice ? 0 : localVolume;
  }, [
    radioMuted,
    localVolume,
    syncAudioToLiveNow,
    prefetchFullTrackBlob,
    getStreamPath,
    isBroadcastingMic,
    broadcast?.is_live,
    isListeningBroadcast,
    broadcastMuted,
  ]);

  // Pre-warm initial chunk of current + next track, and full-cache next track right away in low-bandwidth mode
  useEffect(() => {
    if (!radio || !radio.currentTrack) return;
    warmTrackChunk(radio.currentTrack.id, radioLowBandwidth);
    const tracks = radio.tracks || [];
    if (tracks.length > 1) {
      const curIdx = tracks.findIndex((t) => t.id === radio.currentTrack!.id);
      if (curIdx >= 0) {
        const next1 = tracks[(curIdx + 1) % tracks.length];
        if (next1) {
          warmTrackChunk(next1.id, radioLowBandwidth);
        }
        if (tracks.length > 2) {
          const next2 = tracks[(curIdx + 2) % tracks.length];
          if (next2) warmTrackChunk(next2.id, radioLowBandwidth);
        }
      }
    }
  }, [radio?.currentTrack?.id, radio?.tracks?.length, radioLowBandwidth, warmTrackChunk]);

  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio || !radio || !radio.currentTrack) return;

    const useLow = radioLowBandwidth && Boolean(radio.currentTrack.low_file_size);
    const desiredKey = `${radio.currentTrack.id}:${useLow ? 'low' : 'std'}`;
    const srcUrl = getTrackSourceUrl(radio.currentTrack.id, useLow);
    const trackChanged = loadedTrackKeyRef.current !== desiredKey;

    if (trackChanged) {
      loadedTrackKeyRef.current = desiredKey;
      const isBlob = srcUrl.startsWith('blob:');
      setRadioBuffering(!isBlob);
      audio.playbackRate = 1.0;
      audio.src = srcUrl;
      audio.load();
    }

    if (radio.state.is_playing === 1) {
      if (audio.readyState >= 1) {
        syncAudioToLiveNow(trackChanged || audio.paused);
      }
      if (!radioMuted && (audio.paused || trackChanged)) {
        audio
          .play()
          .then(() => {
            setAudioUnlocked(true);
            setRadioBuffering(false);
            syncAudioToLiveNow(trackChanged);
          })
          .catch(() => {
            setRadioBuffering(false);
            // Browser blocked autoplay before user gesture; user gesture listener will auto-unlock
          });
      }
    } else {
      if (!audio.paused) {
        audio.pause();
      }
      audio.playbackRate = 1.0;
      setRadioBuffering(false);
    }
  }, [radio, radioMuted, radioLowBandwidth, getTrackSourceUrl, syncAudioToLiveNow]);

  // Continuous smooth drift check every 2s while live stream is playing (micro-adjusts rate without cuts)
  useEffect(() => {
    if (!radio || radio.state.is_playing !== 1 || !audioUnlocked || radioMuted) return;
    const timer = setInterval(() => {
      syncAudioToLiveNow(false);
    }, 2000);
    return () => clearInterval(timer);
  }, [radio, audioUnlocked, radioMuted, syncAudioToLiveNow]);

  // Auto-unlock and seek to exact live broadcast offset on first user interaction
  const unlockAudio = useCallback(() => {
    setAudioUnlocked(true);
    const audio = audioElRef.current;
    const r = radioRef.current;
    if (audio && r?.currentTrack && r.state.is_playing === 1 && !radioMutedRef.current) {
      const useLow = radioLowBandwidthRef.current && Boolean(r.currentTrack.low_file_size);
      const desiredKey = `${r.currentTrack.id}:${useLow ? 'low' : 'std'}`;
      const srcUrl = getTrackSourceUrl(r.currentTrack.id, useLow);
      const trackChanged = loadedTrackKeyRef.current !== desiredKey;

      if (trackChanged) {
        loadedTrackKeyRef.current = desiredKey;
        setRadioBuffering(!srcUrl.startsWith('blob:'));
        audio.playbackRate = 1.0;
        audio.src = srcUrl;
        audio.load();
      }
      if (audio.readyState >= 1) {
        syncAudioToLiveNow(true);
      }
      audio
        .play()
        .then(() => {
          setRadioBuffering(false);
          syncAudioToLiveNow(true);
        })
        .catch(() => setRadioBuffering(false));
    }
  }, [getTrackSourceUrl, syncAudioToLiveNow]);

  useEffect(() => {
    if (audioUnlocked) return;
    const handleFirstGesture = () => {
      if (radioRef.current?.state.is_playing === 1 && !radioMutedRef.current) {
        unlockAudio();
      }
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [audioUnlocked, unlockAudio]);

  // Keep browser Back/Forward navigation synchronized with clean short paths
  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePathToRoute(window.location.pathname);
      if (parsed.roomId) setActiveRoomId(parsed.roomId);
      if (parsed.profileUsername) setProfileUsername(parsed.profileUsername);
      else if (parsed.page === 'profile') setProfileUsername(null);
      setPage(parsed.page);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushCleanUrl = useCallback(
    (p: PageId, opts?: { roomId?: number; profileUsername?: string | null }) => {
      try {
        const nextPath = withBasePath(buildPathFromRoute(p, opts));
        if (window.location.pathname !== nextPath) {
          window.history.pushState(null, '', nextPath);
        }
      } catch {
        // ignore history errors inside sandboxed contexts
      }
    },
    []
  );

  const loginSuccess = useCallback(
    (token: string, u: AuthUserPayload) => {
      setAuthToken(token);
      setUser(u);
      setHasSiteOwner(true);
      wsSend('auth', { token });
      setPage('rooms');
      pushCleanUrl('rooms');
    },
    [wsSend, pushCleanUrl]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    signOutFirebase().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setPmBoxOpen(false);
    setPage('hero');
    pushCleanUrl('hero');
  }, [pushCleanUrl]);

  const navigate = useCallback(
    (p: PageId, opts?: { roomId?: number; profileUsername?: string; pmUserId?: number }) => {
      const nextRoomId = opts?.roomId ?? activeRoomId;
      const nextProfileUser = opts?.profileUsername !== undefined ? opts.profileUsername : p === 'profile' ? null : profileUsername;
      if (opts?.roomId) setActiveRoomId(opts.roomId);
      if (opts?.profileUsername !== undefined) setProfileUsername(opts.profileUsername);
      else if (p === 'profile') setProfileUsername(null);
      if (opts?.pmUserId) setPmTargetUserId(opts.pmUserId);
      setPage(p);
      pushCleanUrl(p, { roomId: nextRoomId, profileUsername: nextProfileUser });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeRoomId, profileUsername, pushCleanUrl]
  );

  return (
    <AppContext.Provider
      value={{
        page,
        navigate,
        activeRoomId,
        setActiveRoomId,
        profileUsername,
        pmTargetUserId,
        setPmTargetUserId,
        pmBoxOpen,
        setPmBoxOpen,
        openPmBoxWithUser,
        supportPrefill,
        setSupportPrefill,
        openQuickOwnerContact,
        user,
        hasSiteOwner,
        onlineCount,
        siteSettings,
        homeContent,
        refreshHomeContent,
        theme,
        siteTemplateKey,
        siteTemplateColorKey,
        activeTemplate,
        activeTemplateColor,
        activateSiteTheme,
        colorMode,
        setColorMode,
        toggleColorMode,
        fontFamily,
        fontSize,
        fontColor,
        updateAppearance,
        notifSoundsMuted,
        setNotifSoundsMuted,
        refreshAuth,
        refreshStatus,
        loginSuccess,
        logout,
        celebrations,
        pushCelebration,
        dismissCelebration,
        wsSubscribe,
        wsSend,
        radio,
        radioMuted,
        setRadioMuted,
        localVolume,
        setLocalVolume,
        audioUnlocked,
        radioBuffering,
        radioLowBandwidth,
        setRadioLowBandwidth,
        unlockAudio,
        refreshRadio,
        getLiveRadioPosition,
        broadcast,
        refreshBroadcast,
        isBroadcastingMic,
        isListeningBroadcast,
        broadcastMuted,
        setBroadcastMuted,
        broadcastError,
        startMicBroadcast,
        stopMicBroadcast,
        enableBroadcastListening,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
