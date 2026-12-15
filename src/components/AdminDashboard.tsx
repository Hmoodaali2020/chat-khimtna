import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Crown,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Globe,
  Headphones,
  Image as ImageIcon,
  Lock,
  Mic,
  MicOff,
  Palette,
  Plus,
  Radio as RadioIcon,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken } from '../lib/api';
import { getPublicOrigin } from '../lib/routes';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import {
  CHAT_BACKDROP_PRESETS,
  ChatBoxBackdrop,
  DEFAULT_CHAT_BG_COLOR,
  DEFAULT_CHAT_BG_IMAGE,
  DEFAULT_CHAT_BG_OPACITY,
  isLightBackgroundHex,
} from './ChatBoxBackdrop';
import { HERO_ANIMATED_SCENE_OPTIONS, resolveHeroArtType } from './HeroAnimatedScenes';
import { RadioPage } from './RadioPage';
import { AdminStoreManager } from './AdminStoreManager';
import { ROOM_BACKGROUND_PRESETS, RoomBackdrop } from './RoomCountryArtworks';
import { SapphireAvatar } from './SapphireAvatar';
import { SITE_TEMPLATES } from '../constants/siteThemes';
import type {
  BadgeItem,
  GiftItem,
  HomeContentConfig,
  LevelItem,
  PageId,
  RolePresetItem,
  RoomItem,
  SpecialIdItem,
  SupportMessageItem,
  SupportThreadItem,
  VoiceBroadcasterItem,
} from '../types/kheimtna';
import { getModFlairClass } from '../utils/flags';

const ADMIN_TABS: Array<{ id: PageId; label: string; icon: React.ReactNode; ownerOnly?: boolean }> = [
  { id: 'admin-overview', label: 'الإحصاءات والإعدادات', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'admin-themes', label: 'قوالب وألوان الموقع (5×5)', icon: <Palette className="w-4 h-4" />, ownerOnly: true },
  { id: 'admin-support', label: 'رسائل الإدارة', icon: <Headphones className="w-4 h-4" />, ownerOnly: true },
  { id: 'admin-broadcast', label: 'البث الصوتي المباشر', icon: <Mic className="w-4 h-4" />, ownerOnly: true },
  { id: 'admin-home-content', label: 'محتوى وصور الرئيسية', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'admin-users', label: 'المستخدمون', icon: <Users className="w-4 h-4" /> },
  { id: 'admin-moderators', label: 'الرتب والمشرفون', icon: <Shield className="w-4 h-4" /> },
  { id: 'admin-rooms', label: 'الغرف والخاصة', icon: <Compass className="w-4 h-4" /> },
  { id: 'admin-effects', label: 'مؤثرات الرسائل (25)', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'admin-radio', label: 'الراديو', icon: <RadioIcon className="w-4 h-4" /> },
  { id: 'admin-gifts', label: 'إدارة المتجر والباقات', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'admin-badges', label: 'الأوسمة', icon: <Award className="w-4 h-4" /> },
  { id: 'admin-levels', label: 'المستويات', icon: <Star className="w-4 h-4" /> },
  { id: 'admin-competitions', label: 'المسابقات', icon: <Trophy className="w-4 h-4" /> },
  { id: 'admin-ads', label: 'الإعلانات', icon: <Settings className="w-4 h-4" /> },
  { id: 'admin-logs', label: 'التقارير والسجلات', icon: <FileText className="w-4 h-4" /> },
];

export function AdminDashboard() {
  const { page, navigate, user, pushCelebration, siteSettings, refreshStatus, refreshHomeContent, wsSubscribe } = useApp();

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <button onClick={() => navigate('login')} className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold">
          سجّل الدخول للوصول إلى لوحة الإدارة
        </button>
      </div>
    );
  }

  const hasAnyRadioPerm = Boolean(user.radioPermissions && user.radioPermissions.length > 0);
  const hasAdminPanel = user.is_site_owner === 1 || user.permissions.includes('admin.panel');
  const canViewRoles = hasAdminPanel || user.permissions.includes('roles.manage');
  const canViewUsers = hasAdminPanel || user.permissions.includes('users.view') || user.permissions.includes('roles.manage');
  const visibleTabs = ADMIN_TABS.filter((t) => {
    if (user.is_site_owner === 1) return true;
    if (t.ownerOnly) return false;
    if (t.id === 'admin-moderators') return canViewRoles;
    if (t.id === 'admin-users') return canViewUsers;
    if (t.id === 'admin-radio') return hasAdminPanel || user.permissions.includes('radio.manage') || hasAnyRadioPerm;
    if (t.id === 'admin-competitions') return hasAdminPanel || user.permissions.includes('competitions.manage');
    return hasAdminPanel;
  });

  if (visibleTabs.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25">
          <Lock className="w-8 h-8 text-[#D4AF37] mx-auto mb-2" />
          <p className="text-sm text-[#F5EFE6] font-bold">ليس لديك صلاحية الوصول إلى لوحة التحكم.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F5EFE6]">لوحة التحكم الإدارية</h1>
            <p className="text-xs text-[#D9C3A3]">
              {user.is_site_owner === 1
                ? 'صلاحيات مالك الموقع الكاملة'
                : hasAdminPanel
                  ? `رتبة: ${user.roles[0]?.name || 'مشرف'}`
                  : hasAnyRadioPerm
                    ? 'صلاحيات إشراف الراديو المباشر'
                    : `رتبة: ${user.roles[0]?.name || 'مشرف'}`}
            </p>
          </div>
        </div>
        {user.is_site_owner !== 1 && (
          <button
            type="button"
            onClick={() => navigate('contact-admin')}
            className="w-fit inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-300 hover:bg-amber-500/25 text-xs font-bold transition-colors shrink-0"
          >
            <Crown className="w-4 h-4" />
            <span>تواصل سريع مع المالك</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#D4AF37]/15">
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            onClick={() => navigate(t.id)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors ${
              page === t.id ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#14100C] border border-white/10 text-[#D9C3A3] hover:text-[#F5EFE6]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {page === 'admin-overview' && hasAdminPanel && <OverviewTab siteSettings={siteSettings} refreshStatus={refreshStatus} notify={pushCelebration} isOwner={user.is_site_owner === 1} navigate={navigate} />}
      {page === 'admin-themes' && user.is_site_owner === 1 && <SiteThemesTab notify={pushCelebration} />}
      {page === 'admin-support' && user.is_site_owner === 1 && <SupportInboxTab notify={pushCelebration} wsSubscribe={wsSubscribe} navigate={navigate} />}
      {page === 'admin-broadcast' && user.is_site_owner === 1 && <VoiceBroadcastAdminTab notify={pushCelebration} />}
      {page === 'admin-home-content' && hasAdminPanel && <HomeContentTab notify={pushCelebration} refreshHomeContent={refreshHomeContent} refreshStatus={refreshStatus} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-users' && canViewUsers && <UsersTab notify={pushCelebration} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-moderators' && canViewRoles && <RolesTab notify={pushCelebration} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-rooms' && hasAdminPanel && (
        <RoomsAdminTab
          notify={pushCelebration}
          isOwner={user.is_site_owner === 1}
          siteSettings={siteSettings}
          refreshStatus={refreshStatus}
        />
      )}
      {page === 'admin-effects' && hasAdminPanel && <EffectsTab notify={pushCelebration} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-radio' && <RadioPage adminMode />}
      {page === 'admin-gifts' && hasAdminPanel && <AdminStoreManager notify={pushCelebration} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-badges' && hasAdminPanel && <BadgesAdminTab notify={pushCelebration} />}
      {page === 'admin-levels' && hasAdminPanel && <LevelsAdminTab notify={pushCelebration} />}
      {page === 'admin-competitions' && <CompetitionsAdminTab notify={pushCelebration} wsSubscribe={wsSubscribe} siteSettings={siteSettings} refreshStatus={refreshStatus} isOwner={user.is_site_owner === 1} />}
      {page === 'admin-ads' && hasAdminPanel && <AdsAdminTab notify={pushCelebration} />}
      {page === 'admin-logs' && hasAdminPanel && <LogsAdminTab notify={pushCelebration} />}
    </div>
  );
}

type NotifyFn = (c: { kind: 'gift' | 'badge' | 'level' | 'info'; title: string; subtitle: string }) => void;

function OverviewTab({
  siteSettings,
  refreshStatus,
  notify,
  isOwner,
  navigate,
}: {
  siteSettings: Record<string, string>;
  refreshStatus: () => Promise<void>;
  notify: NotifyFn;
  isOwner: boolean;
  navigate: (p: PageId) => void;
}) {
  const { activeTemplate, activeTemplateColor } = useApp();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [data, setData] = useState<{
    stats: Record<string, number>;
    chartDays: Array<{ label: string; messages: number; gifts: number; registrations: number }>;
    moderatorActivity?: Array<{ id: number; username: string; display_name: string; role_name: string; role_color: string; actions_count: number; messages_count: number }>;
  } | null>(null);
  const [siteName, setSiteName] = useState(siteSettings.site_name || 'خيمتنا – KHEIMTNA');
  const [slogan, setSlogan] = useState(siteSettings.site_slogan || 'خيمتنا.. جمعتنا أحلى');
  const [regOpen, setRegOpen] = useState(siteSettings.registration_open !== 'false');
  const [avatarCost, setAvatarCost] = useState(siteSettings.avatar_change_cost || '250');
  const [coverCost, setCoverCost] = useState(siteSettings.cover_change_cost || '150');
  const [autoCompsEnabled, setAutoCompsEnabled] = useState(siteSettings.auto_competitions_enabled === 'true');
  const [autoCompMaxPrize, setAutoCompMaxPrize] = useState(siteSettings.auto_competition_max_prize || '250');
  const [giftReceiverPercent, setGiftReceiverPercent] = useState(siteSettings.gift_receiver_percent || '5');
  const [dailyXpCap, setDailyXpCap] = useState(siteSettings.daily_xp_cap || '500');
  const [roomBgEnabled, setRoomBgEnabled] = useState(siteSettings.room_backgrounds_enabled !== 'false');
  const [roomBgOpacity, setRoomBgOpacity] = useState(siteSettings.room_background_opacity || '28');
  const [pubChatBgEnabled, setPubChatBgEnabled] = useState(siteSettings.public_chat_bg_enabled !== 'false');
  const [pubChatBgColor, setPubChatBgColor] = useState(siteSettings.public_chat_bg_color || DEFAULT_CHAT_BG_COLOR);
  const [pubChatBgImage, setPubChatBgImage] = useState(siteSettings.public_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE);
  const [pubChatBgOpacity, setPubChatBgOpacity] = useState(siteSettings.public_chat_bg_opacity ?? String(DEFAULT_CHAT_BG_OPACITY));
  const [privChatBgEnabled, setPrivChatBgEnabled] = useState(siteSettings.private_chat_bg_enabled !== 'false');
  const [privChatBgColor, setPrivChatBgColor] = useState(siteSettings.private_chat_bg_color || DEFAULT_CHAT_BG_COLOR);
  const [privChatBgImage, setPrivChatBgImage] = useState(siteSettings.private_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE);
  const [privChatBgOpacity, setPrivChatBgOpacity] = useState(siteSettings.private_chat_bg_opacity ?? String(DEFAULT_CHAT_BG_OPACITY));
  const [uploadingChatBgFor, setUploadingChatBgFor] = useState<'public' | 'private' | null>(null);
  const [publicSiteUrl, setPublicSiteUrl] = useState(siteSettings.public_site_url || '');
  const [dbInfo, setDbInfo] = useState<{
    engine: string;
    dbPath: string;
    sizeMB: string;
    tablesCount: number;
    totalUsers: number;
    totalRooms: number;
    totalMessages: number;
  } | null>(null);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [pendingRestoreFile, setPendingRestoreFile] = useState<File | null>(null);
  const [restoringDb, setRestoringDb] = useState(false);

  const liveMultiDeviceUrl = getPublicOrigin({ ...siteSettings, public_site_url: publicSiteUrl });

  useEffect(() => {
    setSiteName(siteSettings.site_name || 'خيمتنا – KHEIMTNA');
    setSlogan(siteSettings.site_slogan || 'خيمتنا.. جمعتنا أحلى');
    setRegOpen(siteSettings.registration_open !== 'false');
    setAvatarCost(siteSettings.avatar_change_cost ?? '250');
    setCoverCost(siteSettings.cover_change_cost ?? '150');
    setAutoCompsEnabled(siteSettings.auto_competitions_enabled === 'true');
    setAutoCompMaxPrize(siteSettings.auto_competition_max_prize ?? '250');
    setGiftReceiverPercent(siteSettings.gift_receiver_percent ?? '5');
    setDailyXpCap(siteSettings.daily_xp_cap ?? '500');
    setRoomBgEnabled(siteSettings.room_backgrounds_enabled !== 'false');
    setRoomBgOpacity(siteSettings.room_background_opacity ?? '28');
    setPubChatBgEnabled(siteSettings.public_chat_bg_enabled !== 'false');
    setPubChatBgColor(siteSettings.public_chat_bg_color || DEFAULT_CHAT_BG_COLOR);
    setPubChatBgImage(siteSettings.public_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE);
    setPubChatBgOpacity(siteSettings.public_chat_bg_opacity ?? String(DEFAULT_CHAT_BG_OPACITY));
    setPrivChatBgEnabled(siteSettings.private_chat_bg_enabled !== 'false');
    setPrivChatBgColor(siteSettings.private_chat_bg_color || DEFAULT_CHAT_BG_COLOR);
    setPrivChatBgImage(siteSettings.private_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE);
    setPrivChatBgOpacity(siteSettings.private_chat_bg_opacity ?? String(DEFAULT_CHAT_BG_OPACITY));
    setPublicSiteUrl(siteSettings.public_site_url || '');
  }, [siteSettings]);

  const handleChatBgUpload = async (target: 'public' | 'private', file: File) => {
    setUploadingChatBgFor(target);
    try {
      const form = new FormData();
      form.append('file', file);
      const token = getAuthToken();
      const resp = await fetch('/api/admin/chat-backgrounds/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) throw new Error(data.error || 'فشل رفع الصورة');
      if (target === 'public') setPubChatBgImage(data.url);
      else setPrivChatBgImage(data.url);
      notify({ kind: 'info', title: 'تم رفع خلفية الصندوق', subtitle: 'اضغط "حفظ خلفيات الرسائل" لتطبيقها على جميع الأعضاء.' });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر الرفع', subtitle: (err as Error).message });
    } finally {
      setUploadingChatBgFor(null);
    }
  };

  useEffect(() => {
    apiFetch<typeof data>(`/api/admin/overview?period=${period}`).then(setData).catch(() => {});
  }, [period]);

  useEffect(() => {
    if (!isOwner) return;
    apiFetch<typeof dbInfo>('/api/admin/database/info').then(setDbInfo).catch(() => {});
  }, [isOwner]);

  const stats = data?.stats || {};
  const chart = data?.chartDays || [];
  const modActivity = data?.moderatorActivity || [];
  const maxChartVal = Math.max(1, ...chart.map((d) => Math.max(d.messages, d.gifts, d.registrations)));

  const kpis = [
    ['إجمالي المستخدمين', stats.totalUsers],
    ['المتصلون الآن', stats.onlineUsers],
    ['عدد الغرف', stats.totalRooms],
    ['الرسائل المرسلة', stats.totalMessages],
    ['الهدايا المرسلة', stats.totalGiftsSent],
    ['العملات المتداولة', stats.totalCoinsCirculating],
    ['رصيد المنصة (95%)', stats.platformCommission],
    ['تسجيلات اليوم', stats.newUsersToday],
    ['الاشتراكات الفعالة', stats.activeSubscriptions],
    ['المسابقات', stats.totalCompetitions],
    ['الأوسمة الممنوحة', stats.totalBadgesAwarded],
    ['ساعات البقاء', stats.totalStayHours],
    ['مقاطع الراديو', stats.radioTracksCount],
    ['البلاغات المفتوحة', stats.openReportsCount],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {kpis.map(([lbl, val]) => (
          <div key={String(lbl)} className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
            <p className="text-[11px] text-[#D9C3A3] truncate">{lbl}</p>
            <p className="text-xl font-bold text-[#D4AF37] font-mono-nums mt-1">{Number(val || 0).toLocaleString('en-US')}</p>
          </div>
        ))}
      </div>

      {/* Interactive Activity Chart (Daily / Weekly / Monthly) */}
      <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-base font-bold text-[#F5EFE6]">
              {period === 'daily' ? 'التقارير اليومية (آخر 7 أيام)' : period === 'weekly' ? 'التقارير الأسبوعية (آخر 4 أسابيع)' : 'التقارير الشهرية (آخر 6 أشهر)'}
            </h2>
            <div className="flex items-center gap-1 bg-[#0B0907] p-1 rounded-xl border border-white/10 text-xs">
              {([
                ['daily', 'يومي'],
                ['weekly', 'أسبوعي'],
                ['monthly', 'شهري'],
              ] as const).map(([key, lbl]) => (
                <button
                  key={key}
                  onClick={() => setPeriod(key)}
                  className={`px-3 py-1 rounded-lg font-bold transition-colors ${
                    period === key ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3] hover:text-[#F5EFE6]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#D9C3A3]">
            <span>■ الرسائل (ذهبي)</span>
            <span className="text-emerald-400">■ الهدايا (زمردي)</span>
            <span className="text-sky-400">■ التسجيلات (أزرق)</span>
          </div>
        </div>
        <div className="grid gap-2 items-end h-44 pt-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, chart.length)}, minmax(0, 1fr))` }}>
          {chart.map((d) => (
            <div key={d.label} className="flex flex-col items-center gap-2 h-full justify-end">
              <div className="w-full flex items-end justify-center gap-1 h-32">
                <div
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#D4AF37]"
                  style={{ height: `${Math.max(4, (d.messages / maxChartVal) * 100)}%` }}
                  title={`الرسائل: ${d.messages}`}
                />
                <div
                  className="w-2.5 sm:w-3.5 rounded-t bg-emerald-400"
                  style={{ height: `${Math.max(4, (d.gifts / maxChartVal) * 100)}%` }}
                  title={`الهدايا: ${d.gifts}`}
                />
                <div
                  className="w-2.5 sm:w-3.5 rounded-t bg-sky-400"
                  style={{ height: `${Math.max(4, (d.registrations / maxChartVal) * 100)}%` }}
                  title={`التسجيلات: ${d.registrations}`}
                />
              </div>
              <span className="text-[11px] font-mono-nums text-[#D9C3A3]">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Moderator Activity */}
      <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
        <h2 className="text-base font-bold text-[#F5EFE6] mb-3">نشاط المشرفين والإداريين</h2>
        {modActivity.length === 0 ? (
          <p className="text-xs text-[#D9C3A3]">لا توجد بيانات نشاط مسجلة بعد.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {modActivity.map((m) => (
              <div key={m.id} className="p-3.5 rounded-xl bg-[#0B0907] border border-white/10 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-[#F5EFE6]">{m.display_name}</p>
                  <p className="text-[11px]" style={{ color: m.role_color || '#D4AF37' }}>{m.role_name}</p>
                </div>
                <div className="text-left font-mono-nums">
                  <p className="text-[#D4AF37] font-bold">{m.actions_count} إجراء</p>
                  <p className="text-[11px] text-[#D9C3A3]">{m.messages_count} رسالة</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isOwner && (
        <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-4">
          <h2 className="text-base font-bold text-[#F5EFE6]">إعدادات المنصة العامة والرسوم والمسابقات</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              اسم المنصة
              <input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="اسم المنصة" className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              الشعار
              <input value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="الشعار" className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              رسوم تغيير الصورة الشخصية (بالعملات — 0 = مجاني)
              <input type="number" min={0} value={avatarCost} onChange={(e) => setAvatarCost(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#D4AF37]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              رسوم تغيير صورة الغلاف (بالعملات — 0 = مجاني)
              <input type="number" min={0} value={coverCost} onChange={(e) => setCoverCost(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#D4AF37]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              الحد الأقصى لجائزة المسابقة التلقائية (عملة)
              <input type="number" min={10} value={autoCompMaxPrize} onChange={(e) => setAutoCompMaxPrize(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#D4AF37]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              نسبة ربح مستلم الهدية (%)
              <input type="number" min={0} max={95} value={giftReceiverPercent} onChange={(e) => setGiftReceiverPercent(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#D4AF37]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              الحد اليومي لنقاط الخبرة (XP)
              <input type="number" min={50} max={50000} value={dailyXpCap} onChange={(e) => setDailyXpCap(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#D4AF37]" />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3]">
              وضوح خلفيات الدول داخل الدردشة ({roomBgOpacity}%)
              <input
                type="range"
                min={10}
                max={75}
                value={roomBgOpacity}
                onChange={(e) => setRoomBgOpacity(e.target.value)}
                className="accent-[#D4AF37] mt-2 cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#D9C3A3] sm:col-span-2">
              رابط الدومين المختصر المخصص (اختياري — مثل <span dir="ltr" className="text-[#D4AF37]">https://kheimtna.com</span> عند ربط نطاقك)
              <input
                dir="ltr"
                type="url"
                value={publicSiteUrl}
                onChange={(e) => setPublicSiteUrl(e.target.value)}
                placeholder="https://kheimtna.com"
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#F5EFE6]"
              />
            </label>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs text-[#F5EFE6] font-semibold cursor-pointer">
                <input type="checkbox" checked={regOpen} onChange={(e) => setRegOpen(e.target.checked)} /> فتح تسجيل الحسابات الجديدة
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F5EFE6] font-semibold cursor-pointer">
                <input type="checkbox" checked={autoCompsEnabled} onChange={(e) => setAutoCompsEnabled(e.target.checked)} /> تفعيل المسابقات التلقائية
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F5EFE6] font-semibold cursor-pointer">
                <input type="checkbox" checked={roomBgEnabled} onChange={(e) => setRoomBgEnabled(e.target.checked)} /> تفعيل خلفيات الدول العربية في الغرف
              </label>
            </div>
          </div>
          <button
            onClick={async () => {
              await apiFetch('/api/admin/settings', {
                method: 'PATCH',
                body: JSON.stringify({
                  site_name: siteName,
                  site_slogan: slogan,
                  registration_open: String(regOpen),
                  avatar_change_cost: String(Math.max(0, Number(avatarCost) || 0)),
                  cover_change_cost: String(Math.max(0, Number(coverCost) || 0)),
                  auto_competitions_enabled: String(autoCompsEnabled),
                  auto_competition_max_prize: String(Math.max(10, Number(autoCompMaxPrize) || 250)),
                  gift_receiver_percent: String(Math.max(0, Math.min(95, Number(giftReceiverPercent) || 0))),
                  daily_xp_cap: String(Math.max(50, Math.min(50000, Number(dailyXpCap) || 500))),
                  room_backgrounds_enabled: String(roomBgEnabled),
                  room_background_opacity: String(Math.max(10, Math.min(75, Number(roomBgOpacity) || 28))),
                  public_site_url: publicSiteUrl.trim(),
                }),
              });
              await refreshStatus();
              notify({ kind: 'info', title: 'تم حفظ الإعدادات وتفعيلها', subtitle: 'تم تطبيق الإعدادات فوراً على جميع الأجهزة والغرف.' });
            }}
            className="w-fit px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158]"
          >
            حفظ وتفعيل جميع الإعدادات
          </button>

          {/* Public & Private Message Box Backgrounds Control */}
          <div className="pt-5 mt-2 border-t border-[#D4AF37]/15 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                  <span>التحكم بخلفيات صندوق الرسائل العامة والخاصة</span>
                </h3>
                <p className="text-[11px] text-[#D9C3A3] mt-0.5">
                  اضبط لون الخلفية (الافتراضي: أبيض ناصع) وصورة الخيمة الشفافة ودرجة شفافيتها لكل من الدردشة العامة والرسائل الخاصة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPrivChatBgEnabled(pubChatBgEnabled);
                  setPrivChatBgColor(pubChatBgColor);
                  setPrivChatBgImage(pubChatBgImage);
                  setPrivChatBgOpacity(pubChatBgOpacity);
                  notify({ kind: 'info', title: 'تمت المزامنة', subtitle: 'تم نسخ إعدادات صندوق الرسائل العامة إلى الخاصة.' });
                }}
                className="px-3 py-1.5 rounded-xl bg-white/5 border border-[#D4AF37]/30 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/10 shrink-0"
              >
                نسخ إعدادات العامة إلى الخاصة
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(
                [
                  {
                    key: 'public' as const,
                    title: 'صندوق الرسائل العامة (الغرف)',
                    enabled: pubChatBgEnabled,
                    setEnabled: setPubChatBgEnabled,
                    color: pubChatBgColor,
                    setColor: setPubChatBgColor,
                    image: pubChatBgImage,
                    setImage: setPubChatBgImage,
                    opacity: pubChatBgOpacity,
                    setOpacity: setPubChatBgOpacity,
                  },
                  {
                    key: 'private' as const,
                    title: 'صندوق الرسائل الخاصة (المحادثات الفردية)',
                    enabled: privChatBgEnabled,
                    setEnabled: setPrivChatBgEnabled,
                    color: privChatBgColor,
                    setColor: setPrivChatBgColor,
                    image: privChatBgImage,
                    setImage: setPrivChatBgImage,
                    opacity: privChatBgOpacity,
                    setOpacity: setPrivChatBgOpacity,
                  },
                ] as const
              ).map((cfg) => {
                const isLightPrev = isLightBackgroundHex(cfg.color);
                return (
                  <div key={cfg.key} className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F5EFE6]">{cfg.title}</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#D9C3A3] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.enabled}
                          onChange={(e) => cfg.setEnabled(e.target.checked)}
                        />
                        <span>إظهار خلفية الخيمة</span>
                      </label>
                    </div>

                    {/* Live Preview */}
                    <div className="relative h-28 rounded-xl border border-[#D4AF37]/35 overflow-hidden p-3 flex flex-col justify-center gap-1.5">
                      <ChatBoxBackdrop
                        bgColor={cfg.color}
                        bgImage={cfg.image}
                        opacityPercent={Number(cfg.opacity || 16)}
                        enabled={cfg.enabled}
                        compact
                      />
                      <div
                        className={`relative z-10 w-fit max-w-[85%] px-3 py-1.5 rounded-xl text-[11px] border shadow-sm ${
                          isLightPrev
                            ? 'bg-[#FFF8E6]/95 border-[#D4AF37]/55 text-[#1E1812]'
                            : 'bg-[#1F1A10]/90 border-[#D4AF37]/40 text-[#F5EFE6]'
                        }`}
                      >
                        <strong className={isLightPrev ? 'text-[#8B5E00]' : 'text-[#D4AF37]'}>شيخ الخيمه:</strong> أهلاً بكم في خيمتنا! ⛺
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-[#D9C3A3]">لون الصندوق:</span>
                      <input
                        type="color"
                        value={cfg.color}
                        onChange={(e) => cfg.setColor(e.target.value.toUpperCase())}
                        className="w-8 h-7 rounded cursor-pointer border border-white/20 bg-transparent"
                      />
                      {[
                        { label: 'أبيض', hex: '#FFFFFF' },
                        { label: 'عاجي', hex: '#FAF7F2' },
                        { label: 'ذهبي فاتح', hex: '#FFFBEB' },
                        { label: 'ليلي', hex: '#120E0A' },
                      ].map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => cfg.setColor(sw.hex)}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                            cfg.color.toUpperCase() === sw.hex
                              ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#F5EFE6]'
                              : 'border-white/15 bg-white/5 text-[#D9C3A3]'
                          }`}
                        >
                          {sw.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-1.5 text-[11px]">
                      <span className="text-[#D9C3A3]">صورة الخيمة / الخلفية:</span>
                      <select
                        value={CHAT_BACKDROP_PRESETS.some((p) => p.url === cfg.image) ? cfg.image : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') cfg.setImage(e.target.value);
                        }}
                        className="px-3 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
                      >
                        {CHAT_BACKDROP_PRESETS.map((p) => (
                          <option key={p.url} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                        {!CHAT_BACKDROP_PRESETS.some((p) => p.url === cfg.image) && (
                          <option value="__custom__">صورة مرفوعة مخصصة</option>
                        )}
                      </select>
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#D4AF37] font-bold cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#D4AF37]/25">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingChatBgFor === cfg.key ? 'جاري الرفع...' : 'رفع صورة من جهازك'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleChatBgUpload(cfg.key, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <label className="flex flex-col gap-1 text-[11px] text-[#D9C3A3]">
                      <span>درجة شفافية الخيمة داخل الصندوق ({cfg.opacity}%):</span>
                      <input
                        type="range"
                        min={0}
                        max={65}
                        value={cfg.opacity}
                        onChange={(e) => cfg.setOpacity(e.target.value)}
                        className="accent-[#D4AF37] cursor-pointer"
                      />
                    </label>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/admin/settings', {
                    method: 'PATCH',
                    body: JSON.stringify({
                      public_chat_bg_enabled: String(pubChatBgEnabled),
                      public_chat_bg_color: pubChatBgColor,
                      public_chat_bg_image: pubChatBgImage,
                      public_chat_bg_opacity: String(pubChatBgOpacity),
                      private_chat_bg_enabled: String(privChatBgEnabled),
                      private_chat_bg_color: privChatBgColor,
                      private_chat_bg_image: privChatBgImage,
                      private_chat_bg_opacity: String(privChatBgOpacity),
                    }),
                  });
                  await refreshStatus();
                  notify({
                    kind: 'info',
                    title: 'تم تحديث خلفيات الرسائل العامة والخاصة',
                    subtitle: 'تم تطبيق التعديلات فوراً على جميع الغرف وصناديق الخاص.',
                  });
                }}
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158]"
              >
                حفظ وتطبيق خلفيات الرسائل
              </button>
              <button
                type="button"
                onClick={async () => {
                  setPubChatBgEnabled(true);
                  setPubChatBgColor(DEFAULT_CHAT_BG_COLOR);
                  setPubChatBgImage(DEFAULT_CHAT_BG_IMAGE);
                  setPubChatBgOpacity(String(DEFAULT_CHAT_BG_OPACITY));
                  setPrivChatBgEnabled(true);
                  setPrivChatBgColor(DEFAULT_CHAT_BG_COLOR);
                  setPrivChatBgImage(DEFAULT_CHAT_BG_IMAGE);
                  setPrivChatBgOpacity(String(DEFAULT_CHAT_BG_OPACITY));
                  await apiFetch('/api/admin/settings', {
                    method: 'PATCH',
                    body: JSON.stringify({
                      public_chat_bg_enabled: 'true',
                      public_chat_bg_color: DEFAULT_CHAT_BG_COLOR,
                      public_chat_bg_image: DEFAULT_CHAT_BG_IMAGE,
                      public_chat_bg_opacity: String(DEFAULT_CHAT_BG_OPACITY),
                      private_chat_bg_enabled: 'true',
                      private_chat_bg_color: DEFAULT_CHAT_BG_COLOR,
                      private_chat_bg_image: DEFAULT_CHAT_BG_IMAGE,
                      private_chat_bg_opacity: String(DEFAULT_CHAT_BG_OPACITY),
                    }),
                  });
                  await refreshStatus();
                  notify({
                    kind: 'info',
                    title: 'تمت استعادة الخلفية البيضاء بالخيمة الشفافة',
                    subtitle: 'تم الرجوع إلى الإعداد الافتراضي.',
                  });
                }}
                className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-[#D9C3A3] hover:text-[#F5EFE6]"
              >
                استعادة الأبيض + الخيمة الشفافة
              </button>
            </div>
          </div>

          {/* Real SQLite Database Status + Hot Backup + Live Multi-Device Link + Source ZIP */}
          <div className="pt-5 mt-2 border-t border-[#D4AF37]/15 flex flex-col gap-4">
            <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F5EFE6]">
                  <Database className="w-4 h-4 text-emerald-400" />
                  <span>قاعدة البيانات الحقيقية والنسخ الاحتياطي (SQLite)</span>
                </div>
                {dbInfo && (
                  <span className="text-[11px] font-mono-nums text-emerald-300">
                    متصل · {dbInfo.tablesCount} جدول · {dbInfo.totalUsers} عضو · {dbInfo.totalRooms} غرفة · {dbInfo.sizeMB} MB
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#D9C3A3]">
                جميع الحسابات والغرف والإعدادات والرصيد محفوظة فعلياً في قاعدة بيانات دائمة جاهزة للرفع على أي استضافة خارجية عبر متغير <span dir="ltr" className="text-[#D4AF37] font-mono-nums">DATA_DIR</span>.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    const token = getAuthToken();
                    if (!token) return;
                    try {
                      const resp = await fetch('/api/admin/database/backup', {
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (!resp.ok) throw new Error('تعذر تصدير قاعدة البيانات');
                      const blob = await resp.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'kheimtna-database-backup.db';
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                      notify({ kind: 'info', title: 'تم تنزيل نسخة قاعدة البيانات', subtitle: 'kheimtna-database-backup.db' });
                    } catch (err) {
                      notify({ kind: 'info', title: 'تعذر التحميل', subtitle: (err as Error).message });
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-300 hover:bg-sky-500/25 text-xs font-bold transition-colors"
                >
                  <Database className="w-4 h-4" />
                  <span>تحميل قاعدة البيانات (.db)</span>
                </button>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-300 hover:bg-amber-500/25 text-xs font-bold transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>رفع واستعادة قاعدة بيانات (.db)</span>
                  <input
                    type="file"
                    accept=".db,.sqlite,.sqlite3"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      e.target.value = '';
                      if (file) setPendingRestoreFile(file);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const token = getAuthToken();
                    if (!token) return;
                    try {
                      const resp = await fetch('/api/source-archive', {
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (!resp.ok) throw new Error('غير مصرح بتحميل الأرشيف');
                      const blob = await resp.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'kheimtna-full-source.zip';
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      notify({ kind: 'info', title: 'تعذر التحميل', subtitle: (err as Error).message });
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل السورس كود الكامل (ZIP)</span>
                </button>
              </div>
              {pendingRestoreFile && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-amber-100 leading-relaxed">
                    <strong>تأكيد استبدال قاعدة البيانات:</strong> سيتم استبدال القاعدة الحالية بالملف{' '}
                    <span dir="ltr" className="font-mono-nums text-[#FDE047]">{pendingRestoreFile.name}</span>{' '}
                    ({(pendingRestoreFile.size / (1024 * 1024)).toFixed(2)} MB) ثم إعادة تشغيل الخادم تلقائياً خلال ثوانٍ.
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={restoringDb}
                      onClick={async () => {
                        const token = getAuthToken();
                        if (!token || !pendingRestoreFile) return;
                        setRestoringDb(true);
                        try {
                          const form = new FormData();
                          form.append('database', pendingRestoreFile);
                          const resp = await fetch('/api/admin/database/restore', {
                            method: 'POST',
                            headers: { Authorization: `Bearer ${token}` },
                            body: form,
                          });
                          const out = (await resp.json()) as { message?: string; error?: string };
                          if (!resp.ok) throw new Error(out.error || 'تعذر رفع قاعدة البيانات');
                          notify({
                            kind: 'info',
                            title: 'تمت الاستعادة بنجاح',
                            subtitle: out.message || 'سيتم تحديث الصفحة خلال ثوانٍ...',
                          });
                          setPendingRestoreFile(null);
                          window.setTimeout(() => window.location.reload(), 3500);
                        } catch (err) {
                          notify({ kind: 'info', title: 'فشلت الاستعادة', subtitle: (err as Error).message });
                        } finally {
                          setRestoringDb(false);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-105 disabled:opacity-60"
                    >
                      {restoringDb ? 'جاري الرفع والتفعيل...' : 'تأكيد الرفع الآن'}
                    </button>
                    <button
                      type="button"
                      disabled={restoringDb}
                      onClick={() => setPendingRestoreFile(null)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-[#F5EFE6] hover:bg-white/15"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F5EFE6]">
                  <Globe className="w-4 h-4 text-[#D4AF37]" />
                  <span>الرابط المختصر للمنصة والروابط المباشرة</span>
                </div>
                <p dir="ltr" className="text-xs font-mono-nums text-[#D4AF37] truncate mt-1">
                  {liveMultiDeviceUrl}
                </p>
                <p className="text-[11px] text-[#D9C3A3] mt-1">
                  روابط قصيرة مفعّلة: <span dir="ltr" className="font-mono-nums text-[#F5EFE6]">/r/1</span> للغرف · <span dir="ltr" className="font-mono-nums text-[#F5EFE6]">/@اسمك</span> للملفات · <span dir="ltr" className="font-mono-nums text-[#F5EFE6]">/radio</span> للإذاعة
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(liveMultiDeviceUrl).catch(() => {});
                  setCopiedLiveUrl(true);
                  setTimeout(() => setCopiedLiveUrl(false), 2000);
                }}
                className="w-fit inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#FDE047] hover:bg-[#D4AF37]/25 text-xs font-bold shrink-0"
              >
                {copiedLiveUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLiveUrl ? 'تم النسخ' : 'نسخ الرابط المباشر'}</span>
              </button>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg border border-white/20 shrink-0"
                  style={{ background: `linear-gradient(135deg, ${activeTemplateColor.bg}, ${activeTemplateColor.accent})` }}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F5EFE6] truncate">
                    القالب المفعّل حالياً: {activeTemplate.name}
                  </p>
                  <p className="text-xs text-[#D9C3A3] truncate">
                    اللون النشط: {activeTemplateColor.name} · متاح 5 قوالب × 5 ألوان (25 مظهراً)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('admin-themes')}
                className="w-fit inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:brightness-105 shrink-0"
              >
                <Palette className="w-4 h-4" />
                <span>إدارة وتفعيل القوالب</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#0B0907] border border-emerald-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F5EFE6]">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>تحويل الموقع إلى تطبيق أندرويد (APK) من الهاتف مباشرة</span>
                </div>
                <p className="text-[11px] text-[#D9C3A3] mt-1 leading-relaxed">
                  المنصة مهيأة بالكامل بملف <span dir="ltr" className="font-mono-nums text-emerald-300">manifest.webmanifest</span> وأيقونات خيمتنا ومُحرك بناء سحابي <span dir="ltr" className="font-mono-nums text-sky-300">build-android-apk.yml</span> داخل الأرشيف. انسخ رابط المنصة وضعه في PWABuilder لتوليد ملف <span dir="ltr" className="font-mono-nums text-[#FDE047]">.apk</span> من متصفح الهاتف في دقيقة.
                </p>
              </div>
              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-fit inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/30 text-xs font-bold shrink-0"
              >
                <Smartphone className="w-4 h-4" />
                <span>فتح مولّد APK (PWABuilder)</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UsersTab({ notify, isOwner }: { notify: NotifyFn; isOwner: boolean }) {
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [roles, setRoles] = useState<Array<{ id: number; name: string }>>([]);
  const [actorManageableRoleIds, setActorManageableRoleIds] = useState<number[]>([]);
  const [levels, setLevels] = useState<LevelItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [effectsList, setEffectsList] = useState<Array<{ key: string; name: string }>>([]);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [modalTab, setModalTab] = useState<'edit' | 'badges' | 'activity' | 'finance' | 'logs'>('edit');
  const [details, setDetails] = useState<{
    badges: Array<{ id: number; name: string; awarded_at: number }>;
    effects: Array<{ id: number; effect_key: string; name: string; is_default: number }>;
    walletTx: Array<Record<string, unknown>>;
    modLogs: Array<Record<string, unknown>>;
    giftTx: Array<Record<string, unknown>>;
    activityLogs: Array<Record<string, unknown>>;
    reports: Array<Record<string, unknown>>;
  } | null>(null);

  const [coinDelta, setCoinDelta] = useState('0');
  const [editRoleId, setEditRoleId] = useState('');
  const [editLevelId, setEditLevelId] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPublicId, setEditPublicId] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editStatusText, setEditStatusText] = useState('');
  const [banMinutesInput, setBanMinutesInput] = useState('60');
  const [warnReasonInput, setWarnReasonInput] = useState('');
  const [grantBadgeId, setGrantBadgeId] = useState('');
  const [grantEffectKey, setGrantEffectKey] = useState('');

  const load = () => {
    apiFetch<{ users: Array<Record<string, unknown>> }>(`/api/admin/users?q=${encodeURIComponent(q)}&status=${statusFilter}`)
      .then((d) => setUsers(d.users || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [q, statusFilter]);

  useEffect(() => {
    apiFetch<{ roles: typeof roles; actorManageableRoleIds?: number[] }>('/api/admin/roles')
      .then((d) => {
        setRoles(d.roles || []);
        setActorManageableRoleIds(d.actorManageableRoleIds || []);
      })
      .catch(() => {});
    apiFetch<{ levels: LevelItem[] }>('/api/levels').then((d) => setLevels(d.levels || [])).catch(() => {});
    apiFetch<{ badges: BadgeItem[] }>('/api/badges').then((d) => setBadges(d.badges || [])).catch(() => {});
    apiFetch<{ effects: typeof effectsList }>('/api/admin/effects').then((d) => setEffectsList(d.effects || [])).catch(() => {});
  }, []);

  const openUser = async (u: Record<string, unknown>) => {
    setSelected(u);
    setModalTab('edit');
    setEditUsername(String(u.username || ''));
    setEditPublicId(String(u.public_id || u.id || ''));
    setEditEmail(String(u.email || ''));
    setEditDisplayName(String(u.display_name || ''));
    setEditBio(String(u.bio || ''));
    setEditStatusText(String(u.status_text || ''));
    setEditRoleId(String(u.primary_role_id || ''));
    setEditLevelId(String(u.current_level_id || '1'));
    setCoinDelta('0');
    setBanMinutesInput('60');
    setWarnReasonInput('');
    const d = await apiFetch<typeof details>(`/api/admin/users/${u.id}/details`);
    setDetails(d);
  };

  const refreshDetailsOnly = async (uid: unknown) => {
    const d = await apiFetch<typeof details>(`/api/admin/users/${uid}/details`);
    setDetails(d);
  };

  const saveUser = async (extra: Record<string, unknown> = {}) => {
    if (!selected) return;
    try {
      const prevRoleId = String(selected.primary_role_id || '');
      const roleChanged = editRoleId && editRoleId !== prevRoleId;
      const prevPublicId = String(selected.public_id || selected.id || '');
      const parsedPublicId = Number(editPublicId);
      const publicIdChanged =
        Number(selected.is_site_owner) !== 1 &&
        editPublicId.trim() !== '' &&
        editPublicId !== prevPublicId &&
        Number.isInteger(parsedPublicId) &&
        parsedPublicId >= 2;
      await apiFetch(`/api/admin/users/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          username: editUsername,
          public_id: publicIdChanged ? parsedPublicId : undefined,
          email: editEmail,
          display_name: editDisplayName,
          bio: editBio,
          status_text: editStatusText,
          role_id: roleChanged ? Number(editRoleId) : undefined,
          level_id: editLevelId ? Number(editLevelId) : undefined,
          coin_delta: Number(coinDelta) || 0,
          ...extra,
        }),
      });
      notify({ kind: 'info', title: 'تم تنفيذ الإجراء الإداري', subtitle: editDisplayName || String(selected.display_name) });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر تنفيذ الإجراء', subtitle: (err as Error).message });
      return;
    }
    load();
    await refreshDetailsOnly(selected.id);
    if (typeof extra.is_muted === 'boolean') {
      setSelected((s) => (s ? { ...s, is_muted: extra.is_muted ? 1 : 0 } : s));
    }
    if (typeof extra.status === 'string') {
      setSelected((s) => (s ? { ...s, status: extra.status } : s));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#D9C3A3] absolute right-3.5 top-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث باسم المستخدم أو البريد أو الاسم..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs"
        >
          <option value="all">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="banned">محظور</option>
        </select>
      </div>

      <div className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-[#0B0907] text-[#D9C3A3] border-b border-white/10">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">المستخدم</th>
              <th className="p-3">الرتبة</th>
              <th className="p-3">المستوى</th>
              <th className="p-3">العملات</th>
              <th className="p-3">البلاغات / التحذيرات</th>
              <th className="p-3">وقت البقاء</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">تحكم</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {users.map((u) => (
              <tr key={String(u.id)} className="hover:bg-white/[0.02]">
                <td className="p-3 font-mono-nums text-[#D4AF37] font-bold">#{String(u.public_id || u.id)}</td>
                <td className="p-3">
                  <p className="font-bold text-[#F5EFE6] flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${u.is_online ? 'bg-emerald-400 shadow-[0_0_6px_#34D399]' : 'bg-white/20'}`} />
                    <span>{String(u.display_name)}</span>
                    {Number(u.email_verified) === 1 ? (
                      <span title="بريد موثّق" className="inline-flex shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">غير موثّق</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#D9C3A3]">@{String(u.username)} · {String(u.email)}</p>
                </td>
                <td className="p-3 font-semibold" style={{ color: String(u.primary_role_color || '#D4AF37') }}>
                  {String(u.primary_role_name || 'عضو')}
                </td>
                <td className="p-3 text-[#D9C3A3]">{String(u.level_name || '')}</td>
                <td className="p-3 font-mono-nums text-[#D4AF37]">{Number(u.balance || 0)}</td>
                <td className="p-3 font-mono-nums tabular-nums">
                  <span className={Number(u.reports_count || 0) > 0 ? 'text-rose-300 font-bold' : 'text-[#D9C3A3]/70'}>
                    {Number(u.reports_count || 0)}
                  </span>
                  <span className="text-white/30 mx-1">/</span>
                  <span className={Number(u.warnings_count || 0) > 0 ? 'text-amber-300 font-bold' : 'text-[#D9C3A3]/70'}>
                    {Number(u.warnings_count || 0)}
                  </span>
                </td>
                <td className="p-3 font-mono-nums text-[#D9C3A3]">{Math.floor(Number(u.total_stay_seconds || 0) / 60)} د</td>
                <td className="p-3">{u.status === 'banned' ? 'محظور' : u.is_muted === 1 ? 'مكتوم' : 'نشط'}</td>
                <td className="p-3">
                  <button onClick={() => openUser(u)} className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] font-bold">
                    إدارة شاملة
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (() => {
        const isProtectedOwner = Number(selected.is_site_owner) === 1 && !isOwner;
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto glass-majlis-strong rounded-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${selected.is_online ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]' : 'bg-white/20'}`} />
                  إدارة العضو: {String(selected.display_name)}
                  {Number(selected.is_site_owner) === 1 && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-[#FDE047]">
                      👑 مالك الموقع
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-[#D9C3A3]">
                  ID #{String(selected.public_id || selected.id)} · @{String(selected.username)} · إجمالي وقت البقاء: {Math.floor(Number(selected.total_stay_seconds || 0) / 3600)} ساعة و{Math.floor((Number(selected.total_stay_seconds || 0) % 3600) / 60)} دقيقة
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-[#D9C3A3]"><X className="w-5 h-5" /></button>
            </div>

            {isProtectedOwner && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>محمي — حساب شيخ الخيمه / مالك الموقع محمي ولا يمكن لأي مشرف تعديل بياناته أو رتبته أو أوسمته أو تطبيق عقوبات عليه.</span>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2 text-xs">
              {([
                ['edit', 'البيانات والعقوبات'],
                ['badges', `الأوسمة والمؤثرات (${details?.badges.length || 0})`],
                ['activity', `سجل النشاط (${details?.activityLogs.length || 0})`],
                ['finance', `الهدايا والمعاملات (${(details?.giftTx.length || 0) + (details?.walletTx.length || 0)})`],
                ['logs', `المخالفات والبلاغات (${(details?.modLogs.length || 0) + (details?.reports.length || 0)})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setModalTab(key)}
                  className={`px-3 py-1.5 rounded-lg font-bold ${
                    modalTab === key ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#0B0907] text-[#D9C3A3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {modalTab === 'edit' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="flex flex-col gap-1">الاسم الظاهر
                    <input disabled={isProtectedOwner} value={editDisplayName} onChange={(e) => setEditDisplayName(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50" />
                  </label>
                  <label className="flex flex-col gap-1">اسم المستخدم
                    <input disabled={isProtectedOwner} value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50" />
                  </label>
                  <label className="flex flex-col gap-1">المعرف العام (ID){Number(selected.is_site_owner) === 1 ? ' — محجوز للمالك' : ''}
                    <input
                      type="number"
                      min={2}
                      disabled={isProtectedOwner || Number(selected.is_site_owner) === 1}
                      value={editPublicId}
                      onChange={(e) => setEditPublicId(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums disabled:opacity-50"
                    />
                  </label>
                  <label className="flex flex-col gap-1">البريد الإلكتروني
                    <input disabled={isProtectedOwner} value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50" />
                  </label>
                  <label className="flex flex-col gap-1">الحالة الشخصية
                    <input disabled={isProtectedOwner} value={editStatusText} onChange={(e) => setEditStatusText(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50" />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">النبذة التعريفية
                    <input disabled={isProtectedOwner} value={editBio} onChange={(e) => setEditBio(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50" />
                  </label>
                  <label className="flex flex-col gap-1">الرتبة
                    <select disabled={isProtectedOwner} value={editRoleId} onChange={(e) => setEditRoleId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50">
                      {roles.map((r) => {
                        const isCurrent = String(r.id) === String(selected?.primary_role_id || '');
                        const canAssign =
                          (isOwner && r.name !== 'مالك الموقع') ||
                          (!isOwner && r.name !== 'مالك الموقع' && actorManageableRoleIds.includes(r.id));
                        return (
                          <option key={r.id} value={r.id} disabled={!canAssign && !isCurrent}>
                            {r.name}{!canAssign && !isCurrent && !isOwner ? ' (غير مفوّضة)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">المستوى
                    <select disabled={isProtectedOwner} value={editLevelId} onChange={(e) => setEditLevelId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 disabled:opacity-50">
                      {levels.map((l) => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">إضافة / خصم عملات (مثال: 500 أو -100)
                    <input disabled={isProtectedOwner} type="number" value={coinDelta} onChange={(e) => setCoinDelta(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums disabled:opacity-50" />
                  </label>
                  <div className="flex items-end">
                    <button disabled={isProtectedOwner} onClick={() => saveUser()} className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold disabled:opacity-40">
                      حفظ التعديلات
                    </button>
                  </div>
                </div>

                {!isProtectedOwner && (
                  <div className="flex flex-col gap-3 pt-3 border-t border-white/10 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 text-[#D9C3A3]">
                        <span>مدة العقوبة (دقيقة، 0 = دائم):</span>
                        <input
                          type="number"
                          min={0}
                          value={banMinutesInput}
                          onChange={(e) => setBanMinutesInput(e.target.value)}
                          className="w-24 px-2.5 py-1 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]"
                        />
                      </label>
                      <button
                        onClick={() =>
                          saveUser({
                            is_muted: selected.is_muted !== 1,
                            mute_minutes: Number(banMinutesInput) || 60,
                            reason: selected.is_muted === 1 ? 'فك كتم إداري' : 'كتم إداري',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold"
                      >
                        {selected.is_muted === 1 ? 'إلغاء الكتم' : 'كتم'}
                      </button>
                      <button
                        onClick={() => saveUser({ kick: true, reason: 'طرد إداري من الجلسة' })}
                        className="px-3 py-1.5 rounded-lg bg-orange-500/20 text-orange-300 font-bold"
                      >
                        طرد الآن
                      </button>
                      <button
                        onClick={() =>
                          saveUser({
                            status: selected.status === 'banned' ? 'active' : 'banned',
                            ban_minutes: selected.status === 'banned' ? 0 : Math.max(0, Number(banMinutesInput) || 0),
                            reason: selected.status === 'banned' ? 'إلغاء الحظر الإداري' : 'حظر إداري من المنصة',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold"
                      >
                        {selected.status === 'banned' ? 'إلغاء الحظر' : 'حظر من المنصة'}
                      </button>
                      {isOwner && Number(selected.email_verified) !== 1 && (
                        <button
                          onClick={async () => {
                            await saveUser({ email_verified: true });
                            setSelected((s) => (s ? { ...s, email_verified: 1 } : s));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> توثيق البريد
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        value={warnReasonInput}
                        onChange={(e) => setWarnReasonInput(e.target.value)}
                        placeholder="نص التنبيه المباشر للعضو..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
                      />
                      <button
                        onClick={async () => {
                          if (!warnReasonInput.trim()) return;
                          try {
                            await apiFetch(`/api/admin/users/${selected.id}/warn`, {
                              method: 'POST',
                              body: JSON.stringify({ reason: warnReasonInput.trim() }),
                            });
                            setWarnReasonInput('');
                            notify({ kind: 'info', title: 'تم إرسال التنبيه', subtitle: String(selected.display_name) });
                            load();
                            await refreshDetailsOnly(selected.id);
                          } catch (err) {
                            notify({ kind: 'info', title: 'تعذر إرسال التنبيه', subtitle: (err as Error).message });
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-yellow-500/20 border border-yellow-400/40 text-yellow-200 font-bold"
                      >
                        تنبيه العضو
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {modalTab === 'badges' && details && (
              <div className="flex flex-col gap-4 text-xs">
                {!isProtectedOwner && (
                  <div className="flex gap-2">
                    <select value={grantBadgeId} onChange={(e) => setGrantBadgeId(e.target.value)} className="flex-1 px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15">
                      <option value="">اختر وساماً لمنحه...</option>
                      {badges.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                    <button
                      onClick={async () => {
                        if (!grantBadgeId) return;
                        await apiFetch(`/api/admin/users/${selected.id}/badges`, { method: 'POST', body: JSON.stringify({ badgeId: Number(grantBadgeId) }) });
                        await refreshDetailsOnly(selected.id);
                        notify({ kind: 'badge', title: 'تم منح الوسام', subtitle: 'تمت إضافة الوسام لحساب العضو.' });
                      }}
                      className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold"
                    >
                      منح وسام
                    </button>
                  </div>
                )}

                <div>
                  <p className="font-bold text-[#F5EFE6] mb-2">الأوسمة المملوكة{!isProtectedOwner ? ' (اضغط سحب لسحب الوسام)' : ''}:</p>
                  {details.badges.length === 0 ? (
                    <p className="text-[#D9C3A3]">لا يملك العضو أوسمة حالياً.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                      {details.badges.map((b) => (
                        <div key={b.id} className="p-2.5 rounded-xl bg-[#0B0907] border border-white/10 flex items-center justify-between gap-2">
                          <span className="font-bold text-[#D4AF37] truncate">{b.name}</span>
                          {!isProtectedOwner && (
                            <button
                              onClick={async () => {
                                await apiFetch(`/api/admin/users/${selected.id}/badges`, {
                                  method: 'POST',
                                  body: JSON.stringify({ badgeId: b.id, revoke: true }),
                                });
                                await refreshDetailsOnly(selected.id);
                                notify({ kind: 'info', title: 'تم سحب الوسام', subtitle: b.name });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold shrink-0"
                            >
                              سحب الوسام
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {isOwner && (
                  <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                    <p className="font-bold text-[#F5EFE6]">منح وسحب مؤثرات الرسائل (حصري لمالك الموقع):</p>
                    <div className="flex gap-2">
                      <select value={grantEffectKey} onChange={(e) => setGrantEffectKey(e.target.value)} className="flex-1 px-3 py-2 rounded-lg bg-[#0B0907] border border-white/15">
                        <option value="">اختر مؤثراً لمنحه...</option>
                        {effectsList.map((fx) => <option key={fx.key} value={fx.key}>{fx.name}</option>)}
                      </select>
                      <button
                        onClick={async () => {
                          if (!grantEffectKey) return;
                          await apiFetch('/api/admin/effects/grant', {
                            method: 'POST',
                            body: JSON.stringify({ userId: Number(selected.id), effectKey: grantEffectKey, durationDays: 0, isDefault: true }),
                          });
                          await refreshDetailsOnly(selected.id);
                          notify({ kind: 'info', title: 'تم منح المؤثر', subtitle: grantEffectKey });
                        }}
                        className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold"
                      >
                        منح مؤثر
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {details.effects.map((fx) => (
                        <div key={fx.id} className="px-3 py-1.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/30 flex items-center gap-2">
                          <span className="text-[#F5EFE6]">{fx.name}</span>
                          <button
                            onClick={async () => {
                              await apiFetch('/api/admin/effects/grant', {
                                method: 'POST',
                                body: JSON.stringify({ userId: Number(selected.id), effectKey: fx.effect_key, revoke: true }),
                              });
                              await refreshDetailsOnly(selected.id);
                            }}
                            className="text-rose-300 font-bold"
                          >
                            سحب
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {modalTab === 'activity' && details && (
              <div className="flex flex-col gap-2 text-xs max-h-72 overflow-y-auto">
                {details.activityLogs.length === 0 ? (
                  <p className="text-[#D9C3A3]">لا توجد سجلات نشاط مسجلة.</p>
                ) : (
                  details.activityLogs.map((a, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-[#0B0907] border border-white/10 flex justify-between gap-2">
                      <span className="text-[#F5EFE6]">{String(a.action_type)}: {String(a.details || '')}</span>
                      <span className="font-mono-nums text-[#D9C3A3]/70 shrink-0">{new Date(Number(a.created_at)).toLocaleString('ar-SA')}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {modalTab === 'finance' && details && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-72 overflow-y-auto">
                <div className="flex flex-col gap-1.5">
                  <p className="font-bold text-[#D4AF37]">سجل الهدايا ({details.giftTx.length})</p>
                  {details.giftTx.map((g, i) => (
                    <div key={i} className="p-2 rounded-lg bg-[#0B0907] border border-white/10">
                      <p className="font-bold text-[#F5EFE6]">{String(g.gift_icon || '🎁')} {String(g.gift_name)}</p>
                      <p className="text-[11px] text-[#D9C3A3]">من {String(g.sender_name || '-')} إلى {String(g.receiver_name || '-')} ({String(g.total_price)} عملة)</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-1.5">
                  <p className="font-bold text-[#D4AF37]">سجل المعاملات ({details.walletTx.length})</p>
                  {details.walletTx.map((w, i) => (
                    <div key={i} className="p-2 rounded-lg bg-[#0B0907] border border-white/10 flex justify-between">
                      <span className="text-[#D9C3A3]">{String(w.description || w.type)}</span>
                      <span className={`font-mono-nums font-bold ${Number(w.amount) >= 0 ? 'text-emerald-400' : 'text-rose-300'}`}>
                        {Number(w.amount) >= 0 ? `+${w.amount}` : String(w.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {modalTab === 'logs' && details && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-72 overflow-y-auto">
                <div className="flex flex-col gap-1.5">
                  <p className="font-bold text-[#D4AF37]">العقوبات والإجراءات ({details.modLogs.length})</p>
                  {details.modLogs.map((l, i) => (
                    <div key={i} className="p-2 rounded-lg bg-[#0B0907] border border-white/10">
                      <p className="font-bold text-[#F5EFE6]">{String(l.action_type)} {l.room_name ? `(${l.room_name})` : ''}</p>
                      <p className="text-[11px] text-[#D9C3A3]">{String(l.reason || '')} · المنفّذ: {String(l.actor_name || '-')}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-1.5">
                  <p className="font-bold text-rose-300">المخالفات والبلاغات ({details.reports.length})</p>
                  {details.reports.map((r, i) => (
                    <div key={i} className="p-2 rounded-lg bg-[#0B0907] border border-white/10">
                      <p className="font-bold text-[#F5EFE6]">{String(r.reason)}</p>
                      <p className="text-[11px] text-[#D9C3A3]">المبلّغ: {String(r.reporter_name || '-')} · {String(r.status)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}
    </div>
  );
}

function RolesTab({ notify, isOwner }: { notify: NotifyFn; isOwner: boolean }) {
  const [roles, setRoles] = useState<
    Array<{
      id: number;
      name: string;
      color: string;
      sort_order: number;
      is_system: number;
      permissions: string[];
      manageable_role_ids?: number[];
      max_kick_minutes?: number;
      max_ban_minutes?: number;
      max_mute_minutes?: number;
      badge_label?: string;
      distinct_style?: string;
    }>
  >([]);
  const [perms, setPerms] = useState<Array<{ key: string; label_ar: string; category: string }>>([]);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#D4AF37');
  const [newBadgeLabel, setNewBadgeLabel] = useState('');
  const [newDistinctStyle, setNewDistinctStyle] = useState('none');
  const [newMaxMute, setNewMaxMute] = useState('60');
  const [newMaxKick, setNewMaxKick] = useState('60');
  const [newMaxBan, setNewMaxBan] = useState('1440');
  const [newManageableIds, setNewManageableIds] = useState<number[]>([]);
  const [roleDrafts, setRoleDrafts] = useState<Record<number, {
    max_mute_minutes: string;
    max_kick_minutes: string;
    max_ban_minutes: string;
    badge_label: string;
    distinct_style: string;
  }>>({});

  const STYLE_OPTIONS = [
    ['none', 'افتراضي'],
    ['gold', 'ذهبي ملكي'],
    ['ruby', 'ياقوتي أحمر'],
    ['emerald', 'زمردي أخضر'],
    ['sapphire', 'أزرق ياقوتي'],
    ['amethyst', 'جمشتي بنفسجي'],
    ['obsidian', 'سبجي داكن'],
  ];

  const load = () => {
    apiFetch<{ roles: typeof roles; permissions: typeof perms }>('/api/admin/roles').then((d) => {
      const list = d.roles || [];
      setRoles(list);
      setPerms(d.permissions || []);
      const drafts: typeof roleDrafts = {};
      for (const r of list) {
        drafts[r.id] = {
          max_mute_minutes: String(r.max_mute_minutes ?? 0),
          max_kick_minutes: String(r.max_kick_minutes ?? 0),
          max_ban_minutes: String(r.max_ban_minutes ?? 0),
          badge_label: String(r.badge_label || ''),
          distinct_style: String(r.distinct_style || 'none'),
        };
      }
      setRoleDrafts(drafts);
    }).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const togglePerm = async (role: typeof roles[number], pKey: string) => {
    if (!isOwner) return;
    const next = role.permissions.includes(pKey)
      ? role.permissions.filter((x) => x !== pKey)
      : [...role.permissions, pKey];
    try {
      await apiFetch(`/api/admin/roles/${role.id}`, { method: 'PATCH', body: JSON.stringify({ permissions: next }) });
      load();
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر التعديل', subtitle: (err as Error).message });
    }
  };

  const toggleManageableTarget = async (role: typeof roles[number], targetRoleId: number) => {
    if (!isOwner) return;
    const current = role.manageable_role_ids || [];
    const next = current.includes(targetRoleId)
      ? current.filter((id) => id !== targetRoleId)
      : [...current, targetRoleId];
    try {
      await apiFetch(`/api/admin/roles/${role.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ manageable_role_ids: next }),
      });
      load();
      notify({ kind: 'info', title: 'تم تحديث تفويض الرتب', subtitle: `تم حفظ الرتب الخاضعة لـ "${role.name}".` });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر التعديل', subtitle: (err as Error).message });
    }
  };

  const delegatableRolesPool = roles.filter((r) => r.name !== 'مالك الموقع');

  return (
    <div className="flex flex-col gap-5">
      {isOwner && (
        <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-center text-xs">
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="اسم رتبة جديدة" className="col-span-2 px-3 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25" />
            <input value={newBadgeLabel} onChange={(e) => setNewBadgeLabel(e.target.value)} placeholder="شارة التميّز (مثال: مشرف أول)" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25" />
            <select value={newDistinctStyle} onChange={(e) => setNewDistinctStyle(e.target.value)} className="px-2.5 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25">
              {STYLE_OPTIONS.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
            </select>
            <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="h-9 w-full rounded bg-transparent" />
            <button
              onClick={async () => {
                if (!newName.trim()) return;
                await apiFetch('/api/admin/roles', {
                  method: 'POST',
                  body: JSON.stringify({
                    name: newName,
                    color: newColor,
                    badge_label: newBadgeLabel.trim(),
                    distinct_style: newDistinctStyle === 'none' ? '' : newDistinctStyle,
                    max_mute_minutes: Math.max(0, Number(newMaxMute) || 0),
                    max_kick_minutes: Math.max(0, Number(newMaxKick) || 0),
                    max_ban_minutes: Math.max(0, Number(newMaxBan) || 0),
                    permissions: [],
                    manageable_role_ids: newManageableIds,
                  }),
                });
                setNewName('');
                setNewBadgeLabel('');
                setNewDistinctStyle('none');
                setNewManageableIds([]);
                load();
                notify({ kind: 'info', title: 'تمت إضافة الرتبة', subtitle: newName });
              }}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> إضافة رتبة
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] text-[#D9C3A3]">
            <label className="flex flex-col gap-1">حد الكتم (دقيقة، 0 = بلا حد)
              <input type="number" min={0} value={newMaxMute} onChange={(e) => setNewMaxMute(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]" />
            </label>
            <label className="flex flex-col gap-1">حد الطرد (دقيقة، 0 = بلا حد)
              <input type="number" min={0} value={newMaxKick} onChange={(e) => setNewMaxKick(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]" />
            </label>
            <label className="flex flex-col gap-1">حد الحظر (دقيقة، 0 = بلا حد)
              <input type="number" min={0} value={newMaxBan} onChange={(e) => setNewMaxBan(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]" />
            </label>
          </div>
          {delegatableRolesPool.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <p className="text-[11px] font-bold text-[#D4AF37] mb-1.5">الرتب التي يُسمح للرتبة الجديدة بالتحكم بها (اختياري):</p>
              <div className="flex flex-wrap gap-2">
                {delegatableRolesPool.map((tr) => {
                  const checked = newManageableIds.includes(tr.id);
                  return (
                    <label
                      key={`new-tgt-${tr.id}`}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer flex items-center gap-1.5 ${
                        checked ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5EFE6]' : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewManageableIds((prev) =>
                            prev.includes(tr.id) ? prev.filter((id) => id !== tr.id) : [...prev, tr.id]
                          )
                        }
                      />
                      <span style={{ color: tr.color }}>{tr.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {roles.map((r) => {
          const isOwnerRole = r.name === 'مالك الموقع';
          const managedIds = r.manageable_role_ids || [];
          const candidateTargets = delegatableRolesPool.filter((tr) => tr.id !== r.id);
          return (
            <div key={r.id} className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: r.color }} />
                  <h3 className="text-base font-bold text-[#F5EFE6]">{r.name}</h3>
                  {r.badge_label && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getModFlairClass(r.distinct_style) || 'bg-[#D4AF37]/15 text-[#D4AF37]'}`}>
                      {r.badge_label}
                    </span>
                  )}
                </div>
                {isOwner && r.is_system === 0 && (
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/admin/roles/${r.id}`, { method: 'DELETE' });
                      load();
                    }}
                    className="text-rose-300 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#D9C3A3]">
                {perms.map((p) => (
                  <label key={p.key} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isOwner || isOwnerRole}
                      checked={isOwnerRole || r.permissions.includes(p.key)}
                      onChange={() => togglePerm(r, p.key)}
                    />
                    <span className="truncate">{p.label_ar}</span>
                  </label>
                ))}
              </div>

              {/* Delegated Target Roles Control */}
              {!isOwnerRole && (
                <div className="pt-3 mt-1 border-t border-[#D4AF37]/15 flex flex-col gap-2">
                  <p className="text-[11px] font-bold text-[#D4AF37]">
                    الرتب التي يُسمح لهذه الرتبة بالتحكم بها وتعيينها:
                  </p>
                  {isOwner ? (
                    <div className="flex flex-wrap gap-1.5">
                      {candidateTargets.map((tr) => {
                        const checked = managedIds.includes(tr.id);
                        return (
                          <label
                            key={`${r.id}-tgt-${tr.id}`}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer flex items-center gap-1 transition-colors ${
                              checked
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37]/70 text-[#F5EFE6]'
                                : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]/75 hover:border-white/25'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleManageableTarget(r, tr.id)}
                            />
                            <span style={{ color: tr.color }}>{tr.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : managedIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {roles
                        .filter((tr) => managedIds.includes(tr.id))
                        .map((tr) => (
                          <span
                            key={`badge-${r.id}-${tr.id}`}
                            className="px-2 py-0.5 rounded-md bg-[#0B0907] border border-[#D4AF37]/25 text-[10px] font-bold"
                            style={{ color: tr.color }}
                          >
                            {tr.name}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-[#D9C3A3]/65">لا تملك هذه الرتبة تفويض التحكم بأي رتبة أخرى.</p>
                  )}

                  {/* Duration limits & distinctive badge style */}
                  {(() => {
                    const draft = roleDrafts[r.id] || {
                      max_mute_minutes: String(r.max_mute_minutes ?? 0),
                      max_kick_minutes: String(r.max_kick_minutes ?? 0),
                      max_ban_minutes: String(r.max_ban_minutes ?? 0),
                      badge_label: String(r.badge_label || ''),
                      distinct_style: String(r.distinct_style || 'none'),
                    };
                    return isOwner ? (
                      <div className="pt-2 mt-1 border-t border-white/10 flex flex-col gap-2 text-[11px]">
                        <p className="font-bold text-[#D4AF37]">حدود المدد والتمييز البصري (0 = غير محدود):</p>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="flex flex-col gap-0.5 text-[#D9C3A3]">كتم (د)
                            <input
                              type="number"
                              min={0}
                              value={draft.max_mute_minutes}
                              onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [r.id]: { ...draft, max_mute_minutes: e.target.value } }))}
                              className="px-2 py-1 rounded bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-[#D9C3A3]">طرد (د)
                            <input
                              type="number"
                              min={0}
                              value={draft.max_kick_minutes}
                              onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [r.id]: { ...draft, max_kick_minutes: e.target.value } }))}
                              className="px-2 py-1 rounded bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-[#D9C3A3]">حظر (د)
                            <input
                              type="number"
                              min={0}
                              value={draft.max_ban_minutes}
                              onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [r.id]: { ...draft, max_ban_minutes: e.target.value } }))}
                              className="px-2 py-1 rounded bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]"
                            />
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-2 items-end">
                          <input
                            value={draft.badge_label}
                            onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [r.id]: { ...draft, badge_label: e.target.value } }))}
                            placeholder="نص الشارة"
                            className="px-2 py-1 rounded bg-[#0B0907] border border-white/15 text-[#F5EFE6]"
                          />
                          <select
                            value={draft.distinct_style}
                            onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [r.id]: { ...draft, distinct_style: e.target.value } }))}
                            className="px-2 py-1 rounded bg-[#0B0907] border border-white/15 text-[#F5EFE6]"
                          >
                            {STYLE_OPTIONS.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiFetch(`/api/admin/roles/${r.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    max_mute_minutes: Math.max(0, Number(draft.max_mute_minutes) || 0),
                                    max_kick_minutes: Math.max(0, Number(draft.max_kick_minutes) || 0),
                                    max_ban_minutes: Math.max(0, Number(draft.max_ban_minutes) || 0),
                                    badge_label: draft.badge_label.trim(),
                                    distinct_style: draft.distinct_style === 'none' ? '' : draft.distinct_style,
                                  }),
                                });
                                load();
                                notify({ kind: 'info', title: 'تم حفظ حدود وتمييز الرتبة', subtitle: r.name });
                              } catch (err) {
                                notify({ kind: 'info', title: 'تعذر الحفظ', subtitle: (err as Error).message });
                              }
                            }}
                            className="py-1 px-2 rounded bg-[#D4AF37] text-[#0B0907] font-bold"
                          >
                            حفظ
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-[#D9C3A3] font-mono-nums pt-1">
                        الحدود: كتم {r.max_mute_minutes || '∞'}د · طرد {r.max_kick_minutes || '∞'}د · حظر {r.max_ban_minutes || '∞'}د
                      </p>
                    );
                  })()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const ROOM_MOD_PERM_LIST = [
  ['room.pin_messages', 'تثبيت الرسائل'],
  ['room.delete_messages', 'حذف الرسائل'],
  ['room.mute_members', 'كتم الأعضاء'],
  ['room.kick_members', 'طرد الأعضاء'],
  ['room.ban_members', 'حظر من الغرفة'],
  ['room.post_announcements', 'تحديث إعلان الغرفة'],
  ['room.manage_members', 'إدارة ودعوة الأعضاء'],
] as const;

type AdminRoomRow = RoomItem & {
  moderators?: Array<{
    user_id: number;
    username: string;
    display_name: string;
    permissions_json: string;
    rank_name?: string;
    rank_color?: string;
    duration_days?: number;
    expires_at?: number | null;
  }>;
};

function RoomsAdminTab({
  notify,
  isOwner,
  siteSettings,
  refreshStatus,
}: {
  notify: NotifyFn;
  isOwner: boolean;
  siteSettings: Record<string, string>;
  refreshStatus: () => Promise<void>;
}) {
  const [rooms, setRooms] = useState<AdminRoomRow[]>([]);
  const [users, setUsers] = useState<Array<{ id: number; username: string; display_name: string }>>([]);
  const [rolesPresets, setRolesPresets] = useState<RolePresetItem[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('المجالس الخاصة');
  const [newPreset, setNewPreset] = useState('royal-majlis');
  const [ownerId, setOwnerId] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [bgOpacityInput, setBgOpacityInput] = useState(siteSettings.room_background_opacity || '28');
  const [uploadingRoomId, setUploadingRoomId] = useState<number | null>(null);
  const [modModalRoom, setModModalRoom] = useState<AdminRoomRow | null>(null);
  const [modUserId, setModUserId] = useState('');
  const [modRoleId, setModRoleId] = useState('');
  const [modPerms, setModPerms] = useState<string[]>(['room.pin_messages', 'room.delete_messages', 'room.mute_members', 'room.kick_members']);
  const [modRankName, setModRankName] = useState('مشرف غرفة');
  const [modRankColor, setModRankColor] = useState('#06B6D4');
  const [modDurationDays, setModDurationDays] = useState('30');

  useEffect(() => {
    setBgOpacityInput(siteSettings.room_background_opacity || '28');
  }, [siteSettings.room_background_opacity]);

  const load = () => {
    apiFetch<{ rooms: AdminRoomRow[] }>('/api/admin/rooms')
      .then((d) => setRooms(d.rooms || []))
      .catch(() => {
        apiFetch<{ rooms: AdminRoomRow[] }>('/api/rooms').then((d) => setRooms(d.rooms || [])).catch(() => {});
      });
    apiFetch<{ users: typeof users }>('/api/users/directory').then((d) => setUsers(d.users || [])).catch(() => {});
    apiFetch<{ roles: RolePresetItem[] }>('/api/roles/presets').then((d) => setRolesPresets(d.roles || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const globalBgEnabled = siteSettings.room_backgrounds_enabled !== 'false';

  const handleUploadRoomBg = async (roomId: number, file: File) => {
    setUploadingRoomId(roomId);
    try {
      const form = new FormData();
      form.append('file', file);
      const token = getAuthToken();
      const resp = await fetch(`/api/admin/rooms/${roomId}/background-upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(data.error || 'فشل رفع الصورة');
      load();
      notify({ kind: 'info', title: 'تم تحديث خلفية الغرفة', subtitle: 'تم رفع الصورة وتفعيلها على البطاقة والدردشة.' });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر الرفع', subtitle: (err as Error).message });
    } finally {
      setUploadingRoomId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Global Arab Country Background Controls */}
      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#F5EFE6] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
              <span>التحكم بخلفيات الدول العربية والغرف</span>
            </h2>
            <p className="text-[11px] text-[#D9C3A3] mt-0.5">
              فعّل أو عطّل الخلفيات لجميع الغرف دفعة واحدة، اضبط درجة الوضوح داخل الدردشة، أو خصص خلفية أو صورة مستقلة لكل غرفة.
            </p>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/settings', {
                  method: 'PATCH',
                  body: JSON.stringify({ room_backgrounds_enabled: String(!globalBgEnabled) }),
                });
                await refreshStatus();
                notify({
                  kind: 'info',
                  title: !globalBgEnabled ? 'تم تفعيل الخلفيات للجميع' : 'تم إخفاء الخلفيات مؤقتاً',
                  subtitle: 'تم تحديث العرض على صفحة الغرف والدردشة.',
                });
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border shrink-0 ${
                globalBgEnabled
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              }`}
            >
              {globalBgEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span>{globalBgEnabled ? 'الخلفيات مفعّلة عالمياً' : 'الخلفيات معطّلة عالمياً'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          {isOwner && (
            <div className="flex items-center gap-2.5 text-xs text-[#D9C3A3]">
              <span>شفافية خلفية الدردشة ({bgOpacityInput}%):</span>
              <input
                type="range"
                min={10}
                max={75}
                value={bgOpacityInput}
                onChange={(e) => setBgOpacityInput(e.target.value)}
                className="accent-[#D4AF37] cursor-pointer"
              />
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/admin/settings', {
                    method: 'PATCH',
                    body: JSON.stringify({ room_background_opacity: String(bgOpacityInput) }),
                  });
                  await refreshStatus();
                  notify({ kind: 'info', title: 'تم ضبط الوضوح', subtitle: `${bgOpacityInput}%` });
                }}
                className="px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold text-[11px]"
              >
                تطبيق
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/rooms/backgrounds/bulk', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'enable_all' }),
                });
                load();
                notify({ kind: 'info', title: 'تم التفعيل', subtitle: 'تم تفعيل الخلفيات لكل الغرف.' });
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold"
            >
              تفعيل لكل الغرف
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/rooms/backgrounds/bulk', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'disable_all' }),
                });
                load();
                notify({ kind: 'info', title: 'تم الإخفاء', subtitle: 'تم إخفاء الخلفيات الفردية لكل الغرف.' });
              }}
              className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-[#D9C3A3] text-[11px] font-bold"
            >
              إخفاء عن الجميع
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/rooms/backgrounds/bulk', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'reset_arab_defaults' }),
                });
                load();
                notify({ kind: 'info', title: 'تمت الاستعادة', subtitle: 'تم إرجاع خلفيات الدول العربية الافتراضية.' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#FDE047] text-[11px] font-bold"
            >
              استعادة خلفيات الدول العربية
            </button>
          </div>
        </div>
      </div>

      {/* Create New Room Form */}
      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الغرفة" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
          {['الدول العربية', 'السوالف العامة', 'مجالس البر', 'المجالس الهادئة', 'مجالس الأصدقاء', 'المسابقات', 'المجالس الخاصة'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={newPreset} onChange={(e) => setNewPreset(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
          {ROOM_BACKGROUND_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>{p.flag} {p.label}</option>
          ))}
        </select>
        <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
          <option value="">مالك الغرفة (اختياري)...</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.display_name} (@{u.username})</option>)}
        </select>
        {isOwner && (
          <label className="flex items-center gap-2 text-xs text-[#D9C3A3]">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} /> غرفة خاصة
          </label>
        )}
        <button
          onClick={async () => {
            if (!name.trim()) return;
            const foundPreset = ROOM_BACKGROUND_PRESETS.find((p) => p.key === newPreset);
            await apiFetch('/api/rooms', {
              method: 'POST',
              body: JSON.stringify({
                name,
                category,
                is_private: isOwner ? isPrivate : false,
                owner_id: ownerId ? Number(ownerId) : undefined,
                background_preset: newPreset,
                flag: foundPreset && foundPreset.key.length === 2 ? foundPreset.flag : undefined,
              }),
            });
            setName('');
            load();
            notify({ kind: 'info', title: 'تم إنشاء الغرفة', subtitle: name });
          }}
          className="py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
        >
          إنشاء الغرفة
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rooms.map((r) => {
          const isBgOn = r.background_enabled !== 0;
          return (
          <div key={r.id} className="p-4 rounded-2xl bg-[#14100C] border border-white/10 flex flex-col gap-3">
            {/* Live Background Preview Strip */}
            <div className="relative h-24 rounded-xl overflow-hidden border border-white/10 bg-[#0B0907]">
              <RoomBackdrop room={r} mode="card" globalEnabled={globalBgEnabled} />
              <div className="absolute inset-x-3 bottom-2 z-10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F5EFE6] truncate">
                    {r.flag ? `${r.flag} ` : ''}{r.name} {r.is_private === 1 ? '(خاصة)' : ''}
                  </p>
                  <p className="text-[11px] text-[#E6D5B8] truncate">
                    {r.category} · المالك: <strong className="text-[#FDE047]">{r.owner_name || 'المنصة'}</strong>
                  </p>
                </div>
                <div className="text-[11px] text-[#F5EFE6] bg-black/60 border border-white/15 rounded-lg px-2 py-1 tabular-nums shrink-0">
                  {r.online_count} متصل · {r.moderators?.length ?? 0} مشرف
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/rooms/${r.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ background_enabled: isBgOn ? 0 : 1 }),
                    });
                    load();
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border ${
                    isBgOn
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-white/5 border-white/15 text-[#D9C3A3]'
                  }`}
                >
                  {isBgOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{isBgOn ? 'الخلفية مفعّلة' : 'الخلفية مخفية'}</span>
                </button>

                <label className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingRoomId === r.id ? 'جاري الرفع...' : 'صورة مخصصة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadRoomBg(r.id, f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setModModalRoom(r);
                    setModUserId('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] text-[11px] font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> تعيين مشرف
                </button>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/admin/rooms/${r.id}`, { method: 'DELETE' });
                    load();
                  }}
                  className="p-2 rounded-lg text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Arab Country / Custom Preset Selector */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#D9C3A3] shrink-0">خلفية الدولة:</span>
              <select
                value={r.background_preset === 'custom' ? '' : (r.background_preset || '')}
                onChange={async (e) => {
                  const key = e.target.value;
                  if (!key) return;
                  const presetObj = ROOM_BACKGROUND_PRESETS.find((p) => p.key === key);
                  await apiFetch(`/api/admin/rooms/${r.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                      background_preset: key,
                      image_url: '',
                      background_enabled: 1,
                      ...(presetObj && key.length === 2 ? { flag: presetObj.flag } : {}),
                    }),
                  });
                  load();
                  notify({ kind: 'info', title: 'تم تغيير خلفية الغرفة', subtitle: `${r.name} · ${presetObj?.label || key}` });
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
              >
                <option value="">{r.background_preset === 'custom' ? 'صورة مرفوعة مخصصة (تغيير إلى دولة...)' : 'تلقائي حسب العلم/التصنيف'}</option>
                {ROOM_BACKGROUND_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.flag} {p.label}
                  </option>
                ))}
              </select>
            </div>

            {isOwner && (
              <div className="flex items-center gap-2 text-xs pt-2 border-t border-white/10">
                <span className="text-[#D9C3A3] shrink-0">تعيين مالك:</span>
                <select
                  value={r.owner_id ? String(r.owner_id) : ''}
                  onChange={async (e) => {
                    const oid = Number(e.target.value);
                    if (!oid) return;
                    await apiFetch(`/api/admin/rooms/${r.id}`, { method: 'PATCH', body: JSON.stringify({ owner_id: oid }) });
                    load();
                    notify({ kind: 'info', title: 'تم تعيين مالك الغرفة', subtitle: r.name });
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-white/15 text-xs"
                >
                  <option value="">اختر المالك...</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.display_name} (@{u.username})</option>)}
                </select>
              </div>
            )}

            {r.moderators && r.moderators.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {r.moderators.map((m) => {
                  const daysLeft = m.expires_at ? Math.max(1, Math.ceil((m.expires_at - Date.now()) / 86400000)) : null;
                  return (
                  <span key={m.user_id} className="px-2.5 py-1 rounded-lg bg-[#0B0907] border border-white/10 flex items-center gap-1.5 text-[#D9C3A3]">
                    <span className="font-bold" style={{ color: m.rank_color || '#06B6D4' }}>{m.rank_name || 'مشرف غرفة'}:</span>
                    <span className="text-[#F5EFE6]">{m.display_name}</span>
                    <span className="text-[10px] text-[#D9C3A3]/70 font-mono-nums">
                      ({daysLeft ? `${daysLeft}ي` : 'دائم'})
                    </span>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/rooms/${r.id}/moderators`, {
                          method: 'POST',
                          body: JSON.stringify({ userId: m.user_id, permissions: [] }),
                        });
                        load();
                      }}
                      className="text-rose-300 font-bold"
                    >
                      ×
                    </button>
                  </span>
                  );
                })}
              </div>
            )}
          </div>
          );
        })}
      </div>

      {modModalRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md glass-majlis-strong rounded-2xl p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-[#F5EFE6]">تعيين مشرف للغرفة: {modModalRoom.name}</h3>
              <button onClick={() => setModModalRoom(null)} className="text-[#D9C3A3]"><X className="w-4 h-4" /></button>
            </div>
            <select value={modUserId} onChange={(e) => setModUserId(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
              <option value="">اختر العضو...</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.display_name} (@{u.username})</option>)}
            </select>
            <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
              اختيار رتبة من الرتب الأساسية (بنفس صلاحيات تبويب الرتب والمشرفون)
              <select
                value={modRoleId}
                onChange={(e) => {
                  const rid = e.target.value;
                  setModRoleId(rid);
                  const preset = rolesPresets.find((r) => String(r.id) === rid);
                  if (preset) {
                    setModRankName(preset.name);
                    setModRankColor(preset.color || '#06B6D4');
                    setModPerms(preset.room_permissions || []);
                  }
                }}
                className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/30 text-xs text-[#F5EFE6]"
              >
                <option value="">تخصيص يدوي أو اختيار رتبة أساسية...</option>
                {rolesPresets.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.room_permissions.length} صلاحيات غرفة)
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <label className="flex flex-col gap-1 text-[#D9C3A3]">
                اسم الرتبة الظاهر
                <input
                  value={modRankName}
                  onChange={(e) => setModRankName(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[#D9C3A3]">
                لون الرتبة
                <input
                  type="color"
                  value={modRankColor}
                  onChange={(e) => setModRankColor(e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#0B0907] border border-white/15 cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1 text-[#D9C3A3]">
                أيام الصلاحية (0=دائم)
                <input
                  type="number"
                  min={0}
                  max={3650}
                  value={modDurationDays}
                  onChange={(e) => setModDurationDays(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[#0B0907] border border-white/15 font-mono-nums text-[#F5EFE6]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#D9C3A3]">
              {ROOM_MOD_PERM_LIST.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modPerms.includes(key)}
                    onChange={() =>
                      setModPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <button
              onClick={async () => {
                if (!modUserId) return;
                await apiFetch(`/api/rooms/${modModalRoom.id}/moderators`, {
                  method: 'POST',
                  body: JSON.stringify({
                    userId: Number(modUserId),
                    roleId: modRoleId ? Number(modRoleId) : undefined,
                    permissions: modPerms,
                    rankName: modRankName,
                    rankColor: modRankColor,
                    durationDays: Math.max(0, Number(modDurationDays) || 0),
                  }),
                });
                setModModalRoom(null);
                setModRoleId('');
                load();
                notify({ kind: 'info', title: 'تم تعيين مشرف الغرفة', subtitle: `${modModalRoom.name} · ${modRankName}` });
              }}
              className="py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
            >
              حفظ صلاحيات المشرف
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function EffectsTab({ notify, isOwner }: { notify: NotifyFn; isOwner: boolean }) {
  const [effects, setEffects] = useState<Array<{ key: string; name: string; description: string; css_class: string }>>([]);
  const [assignments, setAssignments] = useState<Array<{ id: number; user_id: number; effect_key: string; display_name: string; effect_name: string; is_default: number }>>([]);
  const [users, setUsers] = useState<Array<{ id: number; username: string; display_name: string }>>([]);
  const [targetUserId, setTargetUserId] = useState('');
  const [selectedKey, setSelectedKey] = useState('golden');
  const [days, setDays] = useState('0');
  const [isDefault, setIsDefault] = useState(true);

  const load = () => {
    apiFetch<{ effects: typeof effects; assignments: typeof assignments }>('/api/admin/effects').then((d) => {
      setEffects(d.effects || []);
      setAssignments(d.assignments || []);
    }).catch(() => {});
    apiFetch<{ users: typeof users }>('/api/users/directory').then((d) => setUsers(d.users || [])).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="flex flex-col gap-6">
      {isOwner ? (
        <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
          <select value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
            <option value="">اختر العضو...</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.display_name} (@{u.username})</option>)}
          </select>
          <select value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
            {effects.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
          </select>
          <input type="number" value={days} onChange={(e) => setDays(e.target.value)} placeholder="المدة بالأيام (0=دائم)" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs font-mono-nums" />
          <label className="flex items-center gap-2 text-xs text-[#D9C3A3]">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> تأثير افتراضي
          </label>
          <button
            onClick={async () => {
              if (!targetUserId) return;
              await apiFetch('/api/admin/effects/grant', {
                method: 'POST',
                body: JSON.stringify({ userId: Number(targetUserId), effectKey: selectedKey, durationDays: Number(days), isDefault }),
              });
              load();
              notify({ kind: 'info', title: 'تم منح المؤثر الحصري', subtitle: 'يظهر الآن في رسائل العضو.' });
            }}
            className="py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
          >
            منح المؤثر
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          تخصيص مؤثرات الرسائل الـ 25 حصري لمالك الموقع فقط.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {effects.map((fx) => (
          <div key={fx.key} className={`p-4 rounded-2xl ${fx.css_class}`}>
            <p className="text-sm font-bold text-[#F5EFE6]">{fx.name}</p>
            <p className="text-xs text-[#D9C3A3] mt-1">{fx.description}</p>
          </div>
        ))}
      </div>

      {assignments.length > 0 && (
        <div className="p-5 rounded-2xl bg-[#14100C] border border-white/10">
          <h3 className="text-sm font-bold text-[#F5EFE6] mb-3">المؤثرات الممنوحة حالياً</h3>
          <div className="flex flex-col gap-2">
            {assignments.map((a) => (
              <div key={a.id} className="p-3 rounded-xl bg-[#0B0907] flex items-center justify-between text-xs">
                <span>{a.display_name} — <strong className="text-[#D4AF37]">{a.effect_name}</strong> {a.is_default ? '(افتراضي)' : ''}</span>
                {isOwner && (
                  <button
                    onClick={async () => {
                      await apiFetch('/api/admin/effects/grant', { method: 'POST', body: JSON.stringify({ userId: a.user_id, effectKey: a.effect_key, revoke: true }) });
                      load();
                    }}
                    className="text-rose-300"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type SubTierRow = {
  id: number;
  tier_key: string;
  name: string;
  price_coins: number;
  duration_days: number;
  color: string;
  features_json: string;
  is_active: number;
};

function GiftsAdminTab({ notify }: { notify: NotifyFn }) {
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [subs, setSubs] = useState<SubTierRow[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('100');
  const [icon, setIcon] = useState('🎁');
  const [category, setCategory] = useState('فاخرة');

  const load = () => {
    apiFetch<{ gifts: GiftItem[] }>('/api/gifts').then((d) => setGifts(d.gifts || [])).catch(() => {});
    apiFetch<{ subscriptions: SubTierRow[] }>('/api/admin/subscriptions')
      .then((d) => setSubs(d.subscriptions || []))
      .catch(() => {
        apiFetch<{ subscriptions: SubTierRow[] }>('/api/subscriptions').then((d) => setSubs(d.subscriptions || [])).catch(() => {});
      });
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الهدية" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="الإيموجي" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="السعر" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs font-mono-nums" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
          {['بسيطة', 'فاخرة', 'رومانسية', 'بدوية', 'ملكية', 'أسطورية', 'نادرة'].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button
          onClick={async () => {
            if (!name.trim()) return;
            await apiFetch('/api/admin/gifts', { method: 'POST', body: JSON.stringify({ name, icon, price: Number(price), category }) });
            setName('');
            load();
            notify({ kind: 'gift', title: 'تمت إضافة الهدية', subtitle: name });
          }}
          className="py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
        >
          إضافة هدية
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {gifts.map((g) => (
          <div key={g.id} className="p-3 rounded-xl bg-[#14100C] border border-white/10 text-center text-xs flex flex-col gap-1">
            <span className="text-2xl">{g.icon}</span>
            <p className="font-bold text-[#F5EFE6]">{g.name}</p>
            <p className="text-[#D4AF37] font-mono-nums">{g.price} عملة</p>
            <button onClick={async () => { await apiFetch(`/api/admin/gifts/${g.id}`, { method: 'DELETE' }); load(); }} className="text-rose-300 text-[11px] mt-1">حذف</button>
          </div>
        ))}
      </div>

      {/* Subscriptions Customization */}
      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <h2 className="text-base font-bold text-[#F5EFE6]">تخصيص باقات الاشتراكات والعضويات</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {subs.map((s) => (
            <SubscriptionEditorCard key={s.id} sub={s} onSaved={() => { load(); notify({ kind: 'info', title: 'تم تحديث الباقة', subtitle: s.name }); }} />
          ))}
        </div>
      </div>
      {/* Special IDs & Discount Offers Manager */}
      <SpecialIdsAdminSection notify={notify} />
    </div>
  );
}

function SpecialIdsAdminSection({ notify }: { notify: NotifyFn }) {
  const [items, setItems] = useState<SpecialIdItem[]>([]);
  const [newNum, setNewNum] = useState('');
  const [newPrice, setNewPrice] = useState('5000');
  const [newOrig, setNewOrig] = useState('');
  const [newCategory, setNewCategory] = useState('ماسي');
  const [newLabel, setNewLabel] = useState('');
  const [newFeatured, setNewFeatured] = useState(false);

  const load = () => {
    apiFetch<{ specialIds: SpecialIdItem[] }>('/api/store/special-ids')
      .then((d) => setItems(d.specialIds || []))
      .catch(() => {});
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#F5EFE6]">إدارة المعرفات المميزة (ID) وعروض الخصم</h2>
        <span className="text-[11px] text-[#D9C3A3]">المعرف #1 محجوز دائماً للمالك ولا يمكن عرضه للبيع</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 text-xs items-center">
        <input type="number" min={2} value={newNum} onChange={(e) => setNewNum(e.target.value)} placeholder="رقم ID (≥2)" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 font-mono-nums" />
        <input type="number" min={1} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="السعر" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 font-mono-nums" />
        <input type="number" min={0} value={newOrig} onChange={(e) => setNewOrig(e.target.value)} placeholder="السعر قبل الخصم" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 font-mono-nums" />
        <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="px-2.5 py-2 rounded-xl bg-[#0B0907] border border-white/15">
          <option value="ملكي">ملكي</option>
          <option value="ماسي">ماسي</option>
          <option value="ذهبي">ذهبي</option>
          <option value="ثنائي">ثنائي</option>
          <option value="ثلاثي">ثلاثي</option>
          <option value="رباعي">رباعي</option>
        </select>
        <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="نص العرض (اختياري)" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15" />
        <label className="flex items-center gap-1.5 text-[#D9C3A3] justify-center">
          <input type="checkbox" checked={newFeatured} onChange={(e) => setNewFeatured(e.target.checked)} /> عرض مميز
        </label>
        <button
          type="button"
          onClick={async () => {
            const num = Number(newNum);
            if (!Number.isInteger(num) || num < 2) {
              notify({ kind: 'info', title: 'رقم غير صالح', subtitle: 'أدخل رقماً صحيحاً أكبر من أو يساوي 2.' });
              return;
            }
            try {
              await apiFetch('/api/admin/special-ids', {
                method: 'POST',
                body: JSON.stringify({
                  code_id: num,
                  label: `معرف #${num}`,
                  category: newCategory,
                  price_coins: Number(newPrice) || 1000,
                  original_price: newOrig ? Number(newOrig) : null,
                  offer_label: newLabel.trim(),
                  is_featured_offer: newFeatured,
                }),
              });
              setNewNum('');
              setNewOrig('');
              setNewLabel('');
              setNewFeatured(false);
              load();
              notify({ kind: 'info', title: 'تمت إضافة المعرف', subtitle: `#${num}` });
            } catch (err) {
              notify({ kind: 'info', title: 'تعذرت الإضافة', subtitle: (err as Error).message });
            }
          }}
          className="py-2 px-3 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold"
        >
          إضافة ID
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {items.slice(0, 24).map((item) => (
          <SpecialIdAdminRow key={item.id} item={item} onChanged={load} notify={notify} />
        ))}
      </div>
    </div>
  );
}

function SpecialIdAdminRow({ item, onChanged, notify }: { item: SpecialIdItem; onChanged: () => void; notify: NotifyFn }) {
  const [price, setPrice] = useState(String(item.price_coins));
  const [orig, setOrig] = useState(item.original_price ? String(item.original_price) : '');
  const [label, setLabel] = useState(item.offer_label || '');
  const [featured, setFeatured] = useState(item.is_featured_offer === 1);
  const sold = item.is_sold === 1;

  return (
    <div className={`p-3 rounded-xl bg-[#0B0907] border flex flex-col gap-2 ${featured ? 'border-[#D4AF37]/60' : 'border-white/10'}`}>
      <div className="flex items-center justify-between">
        <span className="font-mono-nums font-bold text-sm text-[#D4AF37]">#{item.code_id}</span>
        <span className="text-[10px] text-[#D9C3A3]">{sold ? 'مباع' : item.category}</span>
      </div>
      {!sold && (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            <input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="السعر" className="px-2 py-1 rounded bg-[#14100C] border border-white/15 font-mono-nums text-[11px]" />
            <input type="number" min={0} value={orig} onChange={(e) => setOrig(e.target.value)} placeholder="قبل الخصم" className="px-2 py-1 rounded bg-[#14100C] border border-white/15 font-mono-nums text-[11px]" />
          </div>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="وسم العرض" className="px-2 py-1 rounded bg-[#14100C] border border-white/15 text-[11px]" />
          <div className="flex items-center justify-between gap-1.5 pt-1">
            <label className="flex items-center gap-1 text-[10px] text-[#D9C3A3]">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> مميز
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiFetch(`/api/admin/special-ids/${item.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        price_coins: Number(price) || item.price_coins,
                        original_price: orig ? Number(orig) : null,
                        offer_label: label.trim(),
                        is_featured_offer: featured,
                      }),
                    });
                    onChanged();
                    notify({ kind: 'info', title: 'تم تحديث العرض', subtitle: `#${item.code_id}` });
                  } catch (err) {
                    notify({ kind: 'info', title: 'تعذر التحديث', subtitle: (err as Error).message });
                  }
                }}
                className="px-2 py-1 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-bold text-[10px]"
              >
                حفظ
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/admin/special-ids/${item.id}`, { method: 'DELETE' });
                  onChanged();
                }}
                className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 font-bold text-[10px]"
              >
                حذف
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SubscriptionEditorCard({ sub, onSaved }: { sub: SubTierRow; onSaved: () => void }) {
  const parsedFeatures = (() => {
    try {
      const arr = JSON.parse(sub.features_json || '[]');
      return Array.isArray(arr) ? arr.join('\n') : '';
    } catch {
      return '';
    }
  })();

  const [name, setName] = useState(sub.name);
  const [price, setPrice] = useState(String(sub.price_coins));
  const [days, setDays] = useState(String(sub.duration_days));
  const [color, setColor] = useState(sub.color || '#D4AF37');
  const [featuresText, setFeaturesText] = useState(parsedFeatures);
  const [isActive, setIsActive] = useState(sub.is_active === 1);

  return (
    <div className="p-4 rounded-2xl bg-[#0B0907] border border-white/10 flex flex-col gap-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 px-3 py-2 rounded-lg bg-[#14100C] border border-white/15 font-bold text-[#F5EFE6]" />
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-9 h-9 rounded bg-transparent cursor-pointer" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[#D9C3A3]">السعر (عملة)
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#14100C] border border-white/15 font-mono-nums text-[#F5EFE6]" />
        </label>
        <label className="flex flex-col gap-1 text-[#D9C3A3]">المدة (أيام)
          <input type="number" value={days} onChange={(e) => setDays(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#14100C] border border-white/15 font-mono-nums text-[#F5EFE6]" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-[#D9C3A3]">المميزات (ميزة في كل سطر)
        <textarea value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} rows={3} className="px-3 py-2 rounded-lg bg-[#14100C] border border-white/15 text-[#F5EFE6]" />
      </label>
      <label className="flex items-center gap-2 text-[#D9C3A3]">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> الباقة مفعّلة في المتجر
      </label>
      <button
        onClick={async () => {
          const features = featuresText.split('\n').map((x) => x.trim()).filter(Boolean);
          await apiFetch(`/api/admin/subscriptions/${sub.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              name,
              price_coins: Number(price),
              duration_days: Number(days),
              color,
              features,
              is_active: isActive,
            }),
          });
          onSaved();
        }}
        className="py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold"
      >
        حفظ الباقة
      </button>
    </div>
  );
}

function BadgesAdminTab({ notify }: { notify: NotifyFn }) {
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [points, setPoints] = useState('100');
  const [isSecret, setIsSecret] = useState(false);

  const load = () => { apiFetch<{ badges: BadgeItem[] }>('/api/badges').then((d) => setBadges(d.badges || [])).catch(() => {}); };
  useEffect(() => { load(); }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الوسام الجديد" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="وصف الوسام" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs sm:col-span-2" />
        <input type="number" value={points} onChange={(e) => setPoints(e.target.value)} placeholder="النقاط" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs font-mono-nums" />
        <div className="flex items-center gap-2">
          <label className="text-xs text-[#D9C3A3] flex items-center gap-1"><input type="checkbox" checked={isSecret} onChange={(e) => setIsSecret(e.target.checked)} /> سري</label>
          <button
            onClick={async () => {
              await apiFetch('/api/admin/badges', { method: 'POST', body: JSON.stringify({ name, description: desc, points: Number(points), is_secret: isSecret }) });
              setName('');
              setDesc('');
              load();
              notify({ kind: 'badge', title: 'تم إنشاء الوسام', subtitle: name });
            }}
            className="flex-1 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
          >
            إضافة
          </button>
        </div>
      </div>
      <p className="text-xs text-[#D9C3A3]">إجمالي الأوسمة المسجلة: {badges.length}</p>
    </div>
  );
}

function LevelsAdminTab({ notify }: { notify: NotifyFn }) {
  const [levels, setLevels] = useState<LevelItem[]>([]);
  const load = () => { apiFetch<{ levels: LevelItem[] }>('/api/levels').then((d) => setLevels(d.levels || [])).catch(() => {}); };
  useEffect(() => { load(); }, []);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {levels.map((l) => (
        <div key={l.id} className="p-4 rounded-xl bg-[#14100C] border border-white/10 flex items-center justify-between gap-2 text-xs">
          <div>
            <p className="font-bold" style={{ color: l.color }}>{l.name}</p>
            <p className="text-[#D9C3A3] font-mono-nums">XP المطلوب: {l.min_xp}</p>
          </div>
          <button
            onClick={async () => {
              await apiFetch(`/api/admin/levels/${l.id}`, { method: 'PATCH', body: JSON.stringify({ min_xp: l.min_xp + 100 }) });
              load();
              notify({ kind: 'info', title: 'تم تحديث المستوى', subtitle: l.name });
            }}
            className="px-2.5 py-1 rounded bg-[#D4AF37]/20 text-[#D4AF37]"
          >
            +100 XP
          </button>
        </div>
      ))}
    </div>
  );
}

type AdminCompetitionCandidate = {
  user_id: number;
  score: number;
  correct_count: number;
  time_taken_ms: number;
  submitted_at: number;
  username: string;
  display_name: string;
  avatar_url: string;
};

type AdminCompetitionRecord = {
  id: number;
  title: string;
  description: string;
  type: string;
  room_id: number | null;
  room_name: string | null;
  start_at: number;
  end_at: number;
  reward_coins: number;
  reward_xp: number;
  status: string;
  question_preview: string;
  winning_question: string;
  winner_user_id: number | null;
  approved_winner_id: number | null;
  winner_name: string | null;
  winner_username: string | null;
  winner_payout_done: number;
  candidates: AdminCompetitionCandidate[];
};

function toLocalDatetimeInputValue(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CompetitionsAdminTab({
  notify,
  wsSubscribe,
  siteSettings,
  refreshStatus,
  isOwner,
}: {
  notify: NotifyFn;
  wsSubscribe: (handler: (event: string, payload: unknown) => void) => () => void;
  siteSettings: Record<string, string>;
  refreshStatus: () => Promise<void>;
  isOwner: boolean;
}) {
  const [title, setTitle] = useState('');
  const [compType, setCompType] = useState('أسئلة ثقافية');
  const [roomId, setRoomId] = useState<string>('');
  const [startInput, setStartInput] = useState<string>(() => toLocalDatetimeInputValue(Date.now()));
  const [durationHours, setDurationHours] = useState('24');
  const [qText, setQText] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [coins, setCoins] = useState('200');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [autoEnabled, setAutoEnabled] = useState(siteSettings.auto_competitions_enabled === 'true');
  const [autoMaxPrize, setAutoMaxPrize] = useState(siteSettings.auto_competition_max_prize || '250');
  const [savingAuto, setSavingAuto] = useState(false);

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [competitions, setCompetitions] = useState<AdminCompetitionRecord[]>([]);
  const [approvingCompId, setApprovingCompId] = useState<number | null>(null);

  useEffect(() => {
    setAutoEnabled(siteSettings.auto_competitions_enabled === 'true');
    setAutoMaxPrize(siteSettings.auto_competition_max_prize ?? '250');
  }, [siteSettings]);

  const loadData = () => {
    apiFetch<{ competitions: AdminCompetitionRecord[] }>('/api/admin/competitions')
      .then((d) => setCompetitions(d.competitions || []))
      .catch(() => {});
    apiFetch<{ rooms: RoomItem[] }>('/api/rooms')
      .then((d) => setRooms(d.rooms || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
    const unsub = wsSubscribe((event) => {
      if (event === 'competition:updated' || event === 'competition:started' || event === 'competition:winner_approved') {
        loadData();
      }
    });
    return unsub;
  }, [wsSubscribe]);

  const handleCreate = async () => {
    setErr('');
    const options = [opt0, opt1, opt2, opt3].map((x) => x.trim()).filter(Boolean);
    if (!title.trim() || !qText.trim() || options.length < 2) {
      setErr('يرجى إدخال عنوان المسابقة والسؤال وخيارين على الأقل.');
      return;
    }
    const parsedStart = startInput ? new Date(startInput).getTime() : Date.now();
    const safeStart = Number.isFinite(parsedStart) && parsedStart > 0 ? parsedStart : Date.now();
    const safeAns = correctIdx >= 0 && correctIdx < options.length ? correctIdx : 0;

    setBusy(true);
    try {
      await apiFetch('/api/admin/competitions', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          type: compType,
          room_id: roomId ? Number(roomId) : null,
          start_at: safeStart,
          durationHours: Math.max(1, Number(durationHours) || 24),
          reward_coins: Math.max(1, Number(coins) || 200),
          questions: [{ q: qText.trim(), options, answer: safeAns }],
        }),
      });
      setTitle('');
      setQText('');
      setOpt0('');
      setOpt1('');
      setOpt2('');
      setOpt3('');
      setCorrectIdx(0);
      loadData();
      notify({
        kind: 'info',
        title: 'تمت جدولة ونشر إعلان المسابقة',
        subtitle: 'يظهر الإعلان الآن أعلى الغرفة المستهدفة وبانتظار المشاركين.',
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleApproveWinner = async (compId: number, winnerUserId?: number) => {
    if (approvingCompId) return;
    setErr('');
    setApprovingCompId(compId);
    try {
      const res = await apiFetch<{
        ok: boolean;
        result: {
          winnerName: string;
          questionText: string;
          prizeCoins: number;
        };
      }>(`/api/admin/competitions/${compId}/approve-winner`, {
        method: 'POST',
        body: JSON.stringify({ userId: winnerUserId }),
      });
      loadData();
      notify({
        kind: 'badge',
        title: `تم اعتماد الفائز ${res.result.winnerName} وتحويل ${res.result.prizeCoins} عملة`,
        subtitle: `تم نشر السؤال واسم الفائز في الغرفة ولوحة المسابقات: ${res.result.questionText}`,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setApprovingCompId(null);
    }
  };

  const saveAutoCompetitionConfig = async () => {
    if (!isOwner || savingAuto) return;
    setSavingAuto(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          auto_competitions_enabled: String(autoEnabled),
          auto_competition_max_prize: String(Math.max(10, Number(autoMaxPrize) || 250)),
        }),
      });
      await refreshStatus();
      notify({
        kind: 'info',
        title: autoEnabled ? 'تم تفعيل المسابقات التلقائية' : 'تم إيقاف المسابقات التلقائية',
        subtitle: `الحد الأقصى للجائزة: ${Math.max(10, Number(autoMaxPrize) || 250)} عملة`,
      });
    } finally {
      setSavingAuto(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Auto Competitions Settings Strip */}
      <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#F5EFE6]">التحكم بالمسابقات التلقائية والحد الأقصى للجائزة</h3>
          <p className="text-[11px] text-[#D9C3A3]">
            {isOwner
              ? 'يمكن لمالك الموقع تشغيل أو إيقاف المسابقات التلقائية وتحديد أعلى قيمة مسموحة للجائزة.'
              : 'عرض حالة المسابقات التلقائية الحالية (التعديل حصري لمالك الموقع).'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 font-bold text-[#F5EFE6]">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={autoEnabled}
              onChange={(e) => setAutoEnabled(e.target.checked)}
            />
            <span>{autoEnabled ? 'مفعّلة' : 'مطفأة'}</span>
          </label>
          <label className="flex items-center gap-2 text-[#D9C3A3]">
            <span>الحد الأقصى للجائزة:</span>
            <input
              type="number"
              min={10}
              disabled={!isOwner}
              value={autoMaxPrize}
              onChange={(e) => setAutoMaxPrize(e.target.value)}
              className="w-24 px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-[#D4AF37]/30 font-mono-nums text-[#D4AF37] disabled:opacity-60"
            />
          </label>
          {isOwner && (
            <button
              type="button"
              disabled={savingAuto}
              onClick={saveAutoCompetitionConfig}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold hover:bg-[#E5C158] disabled:opacity-60"
            >
              {savingAuto ? 'جاري الحفظ...' : 'حفظ إعدادات التلقائي'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Create & Schedule Contest Form */}
      <div className="xl:col-span-5 p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-3 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#FDE047] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#D4AF37]" /> جدولة وإنشاء مسابقة جديدة
          </h3>
          <span className="text-[10px] text-[#D9C3A3]">تظهر أعلى الغرفة تلقائياً</span>
        </div>

        {err && <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{err}</div>}

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان المسابقة (مثال: تحدي المعلومات الرمضاني)"
          className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] text-[#D9C3A3] mb-1">الغرفة المستهدفة للإعلان</label>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
            >
              <option value="">جميع الغرف</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.flag ? `${r.flag} ` : ''}{r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#D9C3A3] mb-1">تصنيف المسابقة</label>
            <select
              value={compType}
              onChange={(e) => setCompType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
            >
              <option value="أسئلة ثقافية">أسئلة ثقافية</option>
              <option value="سرعة بديهة">سرعة بديهة</option>
              <option value="تحدي الغرفة">تحدي الغرفة</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] text-[#D9C3A3] mb-1">موعد وتاريخ بدء المسابقة</label>
            <input
              type="datetime-local"
              value={startInput}
              onChange={(e) => setStartInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-[#D9C3A3] mb-1">المدة (ساعات)</label>
              <input
                type="number"
                min={1}
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs font-mono-nums text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#D9C3A3] mb-1">الجائزة (عملة)</label>
              <input
                type="number"
                min={1}
                value={coins}
                onChange={(e) => setCoins(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs font-mono-nums text-[#D4AF37]"
              />
            </div>
          </div>
        </div>

        <input
          value={qText}
          onChange={(e) => setQText(e.target.value)}
          placeholder="نص السؤال الرئيسي للمسابقة"
          className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#F5EFE6]"
        />

        <div className="grid grid-cols-2 gap-2">
          {[
            [opt0, setOpt0, 'الخيار 1'],
            [opt1, setOpt1, 'الخيار 2'],
            [opt2, setOpt2, 'الخيار 3 (اختياري)'],
            [opt3, setOpt3, 'الخيار 4 (اختياري)'],
          ].map(([val, setter, ph], idx) => (
            <div key={idx} className="flex items-center gap-1.5 bg-[#0B0907] border border-white/15 rounded-xl px-2.5 py-1.5">
              <input
                type="radio"
                name="correctOption"
                checked={correctIdx === idx}
                onChange={() => setCorrectIdx(idx)}
                title="تحديد كإجابة صحيحة"
              />
              <input
                value={val as string}
                onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                placeholder={ph as string}
                className="flex-1 bg-transparent text-xs text-[#F5EFE6] focus:outline-none min-w-0"
              />
            </div>
          ))}
        </div>
        <p className="text-[10px] text-[#D9C3A3]/75">حدد الدائرة بجانب الإجابة الصحيحة.</p>

        <button
          type="button"
          disabled={busy}
          onClick={handleCreate}
          className="py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-60"
        >
          {busy ? 'جاري النشر...' : 'نشر إعلان المسابقة وجدولة البدء'}
        </button>
      </div>

      {/* Competitions Winner Management & Direct Coin Payout Panel */}
      <div className="xl:col-span-7 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#F5EFE6]">لوحة المسابقات واعتماد الفائزين وتحويل الجوائز</h3>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 rounded-lg bg-[#14100C] border border-[#D4AF37]/25 text-[11px] text-[#D4AF37]"
          >
            تحديث القائمة
          </button>
        </div>

        {competitions.length === 0 && (
          <div className="p-6 rounded-2xl bg-[#14100C] border border-white/10 text-center text-xs text-[#D9C3A3]">
            لا توجد مسابقات مسجلة حتى الآن.
          </div>
        )}

        {competitions.map((c) => {
          const isPaid = c.winner_payout_done === 1 && Boolean(c.winner_name);
          const now = Date.now();
          const isScheduled = now < c.start_at;
          return (
            <div key={c.id} className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#F5EFE6]">{c.title}</span>
                    <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[10px] text-[#D4AF37]">
                      {c.room_name ? `غرفة: ${c.room_name}` : 'جميع الغرف'}
                    </span>
                    {isPaid ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> تم اعتماد الفائز وتحويل الجائزة
                      </span>
                    ) : isScheduled ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> مجدولة
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[10px] font-bold text-sky-300">
                        نشطة وبانتظار اعتماد الفائز
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#D9C3A3] mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#D4AF37]" />
                      البدء: {new Date(c.start_at).toLocaleString('ar-SA')}
                    </span>
                    <span className="flex items-center gap-1 text-[#D4AF37] font-mono-nums font-bold">
                      <KheimtnaCoinIcon className="w-3.5 h-3.5" /> الجائزة: {c.reward_coins} عملة
                    </span>
                  </div>
                  {(c.winning_question || c.question_preview) && (
                    <p className="text-xs text-[#F5EFE6]/90 mt-1">
                      <strong>السؤال:</strong> {c.winning_question || c.question_preview}
                    </p>
                  )}
                </div>
              </div>

              {isPaid ? (
                <div className="p-3 rounded-xl bg-gradient-to-l from-[#2A1E0C] to-[#17110A] border border-[#D4AF37]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#FDE047]">🏆 الفائز بتحدي اليوم: {c.winner_name} — الجائزة: {c.reward_coins} عملة</span>
                    {c.winner_username && <span className="text-[#D9C3A3] mr-2">(@{c.winner_username})</span>}
                    <p className="text-[11px] text-[#F5EFE6]/85 mt-0.5">
                      السؤال: {c.winning_question || c.question_preview}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold font-mono-nums">
                    تم التحويل مباشرة
                  </span>
                </div>
              ) : (
                <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#D9C3A3]">
                      المتسابقون المرشحون ({c.candidates?.length || 0}):
                    </span>
                    {c.candidates && c.candidates.length > 0 && (
                      <button
                        type="button"
                        disabled={approvingCompId === c.id}
                        onClick={() => handleApproveWinner(c.id, c.candidates[0].user_id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#0B0907] text-[11px] font-bold hover:bg-emerald-400 disabled:opacity-60"
                      >
                        {approvingCompId === c.id
                          ? 'جاري التحويل...'
                          : `موافقة على الأول (${c.candidates[0].display_name}) وتحويل ${c.reward_coins} عملة`}
                      </button>
                    )}
                  </div>

                  {(!c.candidates || c.candidates.length === 0) ? (
                    <p className="text-[11px] text-[#D9C3A3]/70">لم يُرسل أي عضو إجابة بعد.</p>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                      {c.candidates.map((cand, idx) => (
                        <div
                          key={cand.user_id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0907] border border-white/10 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[#D4AF37] font-mono-nums font-bold">#{idx + 1}</span>
                            <span className="font-semibold text-[#F5EFE6] truncate">{cand.display_name}</span>
                            <span className="text-[10px] text-[#D9C3A3] font-mono-nums">
                              {cand.score} نقطة · {cand.correct_count} صح · {(cand.time_taken_ms / 1000).toFixed(1)}ث
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={approvingCompId === c.id}
                            onClick={() => handleApproveWinner(c.id, cand.user_id)}
                            className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#0B0907] text-[10px] font-bold hover:bg-[#E5C158] shrink-0 disabled:opacity-60"
                          >
                            موافقة وتحويل الجائزة
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

function AdsAdminTab({ notify }: { notify: NotifyFn }) {
  const [ads, setAds] = useState<Array<{ id: number; title: string; body: string; placement: string; impressions: number; clicks: number; is_active: number }>>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [placement, setPlacement] = useState('home');

  const load = () => { apiFetch<{ ads: typeof ads }>('/api/admin/ads').then((d) => setAds(d.ads || [])).catch(() => {}); };
  useEffect(() => { load(); }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان الإعلان" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="نص الإعلان" className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs" />
        <select value={placement} onChange={(e) => setPlacement(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs">
          <option value="home">الصفحة الرئيسية</option>
          <option value="rooms">داخل الغرف</option>
          <option value="store">داخل المتجر</option>
        </select>
        <button
          onClick={async () => {
            await apiFetch('/api/admin/ads', { method: 'POST', body: JSON.stringify({ title, body, placement, durationDays: 14 }) });
            setTitle('');
            setBody('');
            load();
            notify({ kind: 'info', title: 'تم نشر الإعلان', subtitle: title });
          }}
          className="py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
        >
          إنشاء إعلان
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {ads.map((a) => (
          <div key={a.id} className="p-4 rounded-xl bg-[#14100C] border border-white/10 flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-[#F5EFE6]">{a.title} ({a.placement})</p>
              <p className="text-[#D9C3A3]">{a.body} · مشاهدات: {a.impressions} · نقرات: {a.clicks}</p>
            </div>
            <button
              onClick={async () => {
                await apiFetch(`/api/admin/ads/${a.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: a.is_active === 0 }) });
                load();
              }}
              className={`px-3 py-1.5 rounded-lg font-bold ${a.is_active === 1 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#D9C3A3]'}`}
            >
              {a.is_active === 1 ? 'مفعّل' : 'معطّل'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function LogsAdminTab({ notify }: { notify: NotifyFn }) {
  const [reports, setReports] = useState<Array<{ id: number; reporter_name: string; target_name: string; room_name: string; reason: string; status: string }>>([]);
  const [modLogs, setModLogs] = useState<Array<{
    id: number;
    action_type: string;
    target_name: string;
    actor_name: string;
    room_name: string | null;
    duration_minutes: number | null;
    expires_at: number | null;
    reason: string;
    created_at: number;
  }>>([]);

  const load = () => {
    apiFetch<{ reports: typeof reports }>('/api/admin/reports').then((d) => setReports(d.reports || [])).catch(() => {});
    apiFetch<{ modLogs: typeof modLogs }>('/api/admin/logs').then((d) => setModLogs(d.modLogs || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
        <h3 className="text-sm font-bold text-[#F5EFE6] mb-3">بلاغات الأعضاء ({reports.length})</h3>
        <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
          {reports.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-[#0B0907] border border-white/10 text-xs flex justify-between items-center gap-2">
              <div>
                <p className="font-bold text-[#F5EFE6]">{r.reason}</p>
                <p className="text-[#D9C3A3]">المبلّغ: {r.reporter_name} · المستهدف: {r.target_name || '-'} · {r.room_name || ''}</p>
              </div>
              {r.status === 'open' ? (
                <button
                  onClick={async () => {
                    await apiFetch(`/api/admin/reports/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'resolved' }) });
                    load();
                    notify({ kind: 'info', title: 'تمت معالجة البلاغ', subtitle: `#${r.id}` });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> معالجة
                </button>
              ) : (
                <span className="text-emerald-400">مغلق</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#F5EFE6]">سجل العقوبات والإجراءات الإدارية</h3>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300 flex items-center gap-1">
            <Lock className="w-3 h-3" /> سجل محمي غير قابل للحذف
          </span>
        </div>
        <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
          {modLogs.map((l) => (
            <div key={l.id} className="p-3 rounded-xl bg-[#0B0907] border border-white/10 text-xs flex flex-col gap-1">
              <div className="flex justify-between gap-2">
                <span className="font-bold text-[#D4AF37]">{l.action_type}</span>
                <span className="font-mono-nums text-[#D9C3A3]/70">{new Date(l.created_at).toLocaleString('ar-SA')}</span>
              </div>
              <p className="text-[#D9C3A3]">
                المستهدف: {l.target_name || '-'} · المنفّذ: {l.actor_name || '-'}
                {l.room_name ? ` · الغرفة: ${l.room_name}` : ''}
              </p>
              <p className="text-[#F5EFE6]/90">السبب: {l.reason || '-'}</p>
              {(l.duration_minutes || l.expires_at) ? (
                <p className="text-[11px] text-amber-300 font-mono-nums">
                  {l.duration_minutes ? `المدة: ${l.duration_minutes} دقيقة` : ''}
                  {l.expires_at ? ` · ينتهي: ${new Date(l.expires_at).toLocaleString('ar-SA')}` : ''}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function HomeContentTab({
  notify,
  refreshHomeContent,
  refreshStatus,
  isOwner,
}: {
  notify: NotifyFn;
  refreshHomeContent: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  isOwner: boolean;
}) {
  const [content, setContent] = useState<HomeContentConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ content: HomeContentConfig }>('/api/home-content')
      .then((d) => setContent(d.content))
      .catch(() => {});
  }, []);

  if (!content) {
    return <div className="p-8 text-center text-xs text-[#D9C3A3]">جاري تحميل محتوى الشاشة الرئيسية...</div>;
  }

  const updateSlide = (idx: number, patch: Partial<HomeContentConfig['slides'][number]>) => {
    if (!isOwner) return;
    setContent((prev) => {
      if (!prev) return prev;
      const next = [...prev.slides];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, slides: next };
    });
  };

  const uploadSlideImage = async (idx: number, file: File) => {
    if (!isOwner) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiFetch<{ url: string }>('/api/admin/home-content/upload', { method: 'POST', body: fd });
    updateSlide(idx, { image: res.url });
    notify({ kind: 'info', title: 'تم رفع الصورة', subtitle: `شريحة رقم ${idx + 1}` });
  };

  const saveAll = async () => {
    if (!isOwner) return;
    setSaving(true);
    try {
      await apiFetch('/api/admin/home-content', {
        method: 'PUT',
        body: JSON.stringify(content),
      });
      await refreshHomeContent();
      await refreshStatus();
      notify({ kind: 'info', title: 'تم حفظ الشاشة الرئيسية', subtitle: 'تم تحديث النصوص والعبارات والصور مباشرة.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {!isOwner && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 font-bold flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>تعديل محتوى وصور الشاشة الرئيسية حصري لمالك الموقع فقط لحماية هوية وإعدادات المنصة.</span>
        </div>
      )}
      <div className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-[#F5EFE6]">التحكم الكامل بنصوص وعبارات الشاشة الرئيسية</h2>
            <p className="text-xs text-[#D9C3A3]">أي تعديل هنا يظهر فوراً في واجهة الرئيسية والشريط العلوي والتذييل.</p>
          </div>
          {isOwner && (
            <button
              onClick={saveAll}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="flex flex-col gap-1 text-[#D9C3A3]">اسم المنصة
            <input disabled={!isOwner} value={content.site_name} onChange={(e) => setContent({ ...content, site_name: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">الشعار الرئيسي
            <input disabled={!isOwner} value={content.site_slogan} onChange={(e) => setContent({ ...content, site_slogan: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">عنوان قسم الفئات
            <input disabled={!isOwner} value={content.sections_heading} onChange={(e) => setContent({ ...content, sections_heading: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">نص زر الدخول السريع
            <input disabled={!isOwner} value={content.primary_cta} onChange={(e) => setContent({ ...content, primary_cta: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">نص زر تسجيل الدخول
            <input disabled={!isOwner} value={content.login_cta} onChange={(e) => setContent({ ...content, login_cta: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">نص زر إنشاء الحساب
            <input disabled={!isOwner} value={content.register_cta} onChange={(e) => setContent({ ...content, register_cta: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3]">نص زر الغرف
            <input disabled={!isOwner} value={content.rooms_cta} onChange={(e) => setContent({ ...content, rooms_cta: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3] sm:col-span-2">نص التذييل (Footer)
            <input disabled={!isOwner} value={content.footer_text} onChange={(e) => setContent({ ...content, footer_text: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
          <label className="flex flex-col gap-1 text-[#D9C3A3] sm:col-span-2 lg:col-span-3">وصف الواجهة الرئيسية
            <textarea disabled={!isOwner} value={content.hero_description} onChange={(e) => setContent({ ...content, hero_description: e.target.value })} rows={2} className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60" />
          </label>
        </div>
      </div>

      {/* 10 Hero Slides CMS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {content.slides.map((slide, idx) => (
          <div key={slide.id} className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#D4AF37]">الشريحة #{idx + 1}</span>
              {isOwner && (
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] font-bold flex items-center gap-1 hover:bg-[#D4AF37]/25">
                  <Upload className="w-3.5 h-3.5" /> رفع صورة جديدة
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadSlideImage(idx, e.target.files[0])} />
                </label>
              )}
            </div>
            <input
              disabled={!isOwner}
              value={slide.phrase}
              onChange={(e) => updateSlide(idx, { phrase: e.target.value })}
              placeholder="العبارة الترحيبية"
              className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60"
            />
            <input
              disabled={!isOwner}
              value={slide.title}
              onChange={(e) => updateSlide(idx, { title: e.target.value })}
              placeholder="عنوان المشهد"
              className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#D9C3A3] disabled:opacity-60"
            />
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[#D9C3A3]">المشهد البدوي المتحرك للشريحة</label>
              <select
                disabled={!isOwner}
                value={resolveHeroArtType(slide.artType, idx)}
                onChange={(e) =>
                  updateSlide(idx, {
                    artType: e.target.value as HomeContentConfig['slides'][number]['artType'],
                    image: '',
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] disabled:opacity-60"
              >
                {HERO_ANIMATED_SCENE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              disabled={!isOwner}
              value={slide.image || ''}
              onChange={(e) => updateSlide(idx, { image: e.target.value })}
              placeholder="أو رابط صورة مخصصة (اختياري — اتركه فارغاً للمشهد المتحرك)"
              className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#D9C3A3] font-mono-nums disabled:opacity-60"
              dir="ltr"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function SupportInboxTab({
  notify,
  wsSubscribe,
  navigate,
}: {
  notify: NotifyFn;
  wsSubscribe: (fn: (event: string, payload: unknown) => void) => () => void;
  navigate: (p: PageId, opts?: { pmUserId?: number }) => void;
}) {
  const [threads, setThreads] = useState<SupportThreadItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadThreads = () => {
    apiFetch<{ threads: SupportThreadItem[] }>('/api/admin/support/threads')
      .then((d) => setThreads(d.threads || []))
      .catch(() => {});
  };

  const loadThreadMessages = (tid: number) => {
    apiFetch<{ messages: SupportMessageItem[] }>(`/api/admin/support/threads/${tid}/messages`)
      .then((d) => {
        setMessages(d.messages || []);
        loadThreads();
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (selectedId) loadThreadMessages(selectedId);
  }, [selectedId]);

  useEffect(() => {
    return wsSubscribe((event, payload) => {
      if (event === 'support:new_message') {
        const p = payload as { threadId?: number };
        loadThreads();
        if (p?.threadId && p.threadId === selectedId) {
          loadThreadMessages(selectedId);
        }
      }
    });
  }, [wsSubscribe, selectedId]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim() || busy) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: SupportMessageItem }>(`/api/admin/support/threads/${selectedId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ content: replyText.trim() }),
      });
      setMessages((prev) => [...prev, res.message]);
      setReplyText('');
      loadThreads();
    } finally {
      setBusy(false);
    }
  };

  const toggleIgnore = async (t: SupportThreadItem) => {
    const nextIgnored = t.is_ignored !== 1;
    await apiFetch(`/api/admin/support/threads/${t.id}/ignore`, {
      method: 'PATCH',
      body: JSON.stringify({ ignored: nextIgnored }),
    });
    loadThreads();
    notify({
      kind: 'info',
      title: nextIgnored ? 'تم تجاهل العضو' : 'تم إلغاء التجاهل',
      subtitle: t.display_name || t.username || '',
    });
  };

  const acceptToPm = async (t: SupportThreadItem) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/support/threads/${t.id}/accept`, { method: 'POST' });
      loadThreads();
      notify({
        kind: 'info',
        title: 'تم قبول ونقل المحادثة للخاص',
        subtitle: `يمكنك الآن متابعة الحوار مع ${t.display_name || t.username} في الرسائل الخاصة.`,
      });
      navigate('pm', { pmUserId: t.user_id });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر نقل المحادثة', subtitle: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[60vh]">
      {/* Threads Sidebar */}
      <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
        <h2 className="text-sm font-bold text-[#F5EFE6] flex items-center justify-between pb-2 border-b border-white/10">
          <span className="flex items-center gap-1.5">
            <Headphones className="w-4 h-4 text-[#D4AF37]" /> رسائل تواصل الأعضاء ({threads.length})
          </span>
        </h2>
        {threads.length === 0 ? (
          <p className="text-xs text-[#D9C3A3] py-6 text-center">لا توجد رسائل تواصل مع الإدارة حالياً.</p>
        ) : (
          threads.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`w-full text-right p-3 rounded-xl border transition-colors flex flex-col gap-1 ${
                selectedId === t.id
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                  : 'bg-[#0B0907] border-white/10 hover:border-[#D4AF37]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F5EFE6] truncate">
                  {t.display_name || t.username} <span className="font-mono-nums text-[#D4AF37]">#{t.public_id || t.user_id}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {(t.unread_for_owner || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                      {t.unread_for_owner}
                    </span>
                  )}
                  {t.status === 'accepted' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">نُقل للخاص</span>
                  )}
                  {t.is_ignored === 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">مُتجاهَل</span>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#D9C3A3] truncate">{t.last_message || '...'}</p>
            </button>
          ))
        )}
      </div>

      {/* Active Conversation Panel */}
      <div className="lg:col-span-2 p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col min-h-[55vh] max-h-[70vh]">
        {!activeThread ? (
          <div className="m-auto text-center text-xs text-[#D9C3A3]">
            اختر محادثة عضو من القائمة لعرضها والرد المباشر أو تجاهلها.
          </div>
        ) : (
          <>
            <div className="pb-3 mb-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#F5EFE6]">
                  {activeThread.display_name} (@{activeThread.username}) · <span className="font-mono-nums text-[#D4AF37]">#{activeThread.public_id || activeThread.user_id}</span>
                </h3>
                <p className="text-[11px] text-[#D9C3A3]" style={{ color: activeThread.role_color || undefined }}>
                  {activeThread.role_name || 'عضو'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeThread.status === 'accepted' ? (
                  <button
                    type="button"
                    onClick={() => navigate('pm', { pmUserId: activeThread.user_id })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> فتح في الخاص
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => acceptToPm(activeThread)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 bg-[#D4AF37] text-[#0B0907] disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" /> قبول ونقل للرسائل الخاصة
                  </button>
                )}
                <button
                  onClick={() => toggleIgnore(activeThread)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                    activeThread.is_ignored === 1
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {activeThread.is_ignored === 1 ? 'إلغاء التجاهل' : 'تجاهل العضو'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                    m.is_from_owner === 1
                      ? 'self-end bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F5EFE6]'
                      : 'self-start bg-[#0B0907] border border-white/10 text-[#F5EFE6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="font-bold text-[#D4AF37]">
                      {m.is_from_owner === 1 ? 'ردك (الإدارة)' : activeThread.display_name}
                    </span>
                    <span className="text-[10px] text-[#D9C3A3]/70 font-mono-nums">
                      {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed break-words">{m.content}</p>
                </div>
              ))}
            </div>

            <form onSubmit={sendReply} className="pt-3 mt-3 border-t border-white/10 flex items-center gap-2">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="اكتب ردك المباشر للعضو..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
              />
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> رد مباشر
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function VoiceBroadcastAdminTab({ notify }: { notify: NotifyFn }) {
  const { broadcast, refreshBroadcast, isBroadcastingMic, startMicBroadcast, stopMicBroadcast, broadcastError } = useApp();
  const [broadcasters, setBroadcasters] = useState<VoiceBroadcasterItem[]>([]);
  const [directory, setDirectory] = useState<Array<{ id: number; public_id?: number; username: string; display_name: string }>>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [note, setNote] = useState('');
  const [titleInput, setTitleInput] = useState('بث صوتي مباشر في خيمتنا');
  const [busy, setBusy] = useState(false);

  const load = () => {
    refreshBroadcast();
    apiFetch<{ broadcasters: VoiceBroadcasterItem[] }>('/api/broadcast/broadcasters')
      .then((d) => setBroadcasters(d.broadcasters || []))
      .catch(() => {});
    apiFetch<{ users: typeof directory }>('/api/users/directory')
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const toggleEnabled = async () => {
    setBusy(true);
    try {
      const next = broadcast?.is_enabled === 1 ? false : true;
      await apiFetch('/api/broadcast/settings', {
        method: 'PATCH',
        body: JSON.stringify({ is_enabled: next }),
      });
      await refreshBroadcast();
      notify({
        kind: 'info',
        title: next ? 'تم تفعيل البث الصوتي المباشر' : 'تم تعطيل البث الصوتي المباشر',
        subtitle: next ? 'يمكن لك وللمشرفين المفوّضين تشغيل البث الآن.' : 'تم إيقاف البث وإغلاق الصلاحية مؤقتاً.',
      });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر التحديث', subtitle: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const grantBroadcaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || busy) return;
    setBusy(true);
    try {
      await apiFetch('/api/broadcast/broadcasters', {
        method: 'POST',
        body: JSON.stringify({ userId: Number(selectedUserId), note }),
      });
      setSelectedUserId('');
      setNote('');
      load();
      notify({ kind: 'info', title: 'تم منح صلاحية البث', subtitle: 'أصبح بإمكان المشرف تشغيل البث الصوتي المباشر.' });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر المنح', subtitle: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const revokeBroadcaster = async (uid: number, name: string) => {
    setBusy(true);
    try {
      await apiFetch(`/api/broadcast/broadcasters/${uid}`, { method: 'DELETE' });
      load();
      notify({ kind: 'info', title: 'تم سحب صلاحية البث', subtitle: name });
    } catch (err) {
      notify({ kind: 'info', title: 'تعذر السحب', subtitle: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const isEnabled = broadcast?.is_enabled === 1;
  const isLive = broadcast?.is_live === 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Master Enable/Disable & Live Control Card */}
      <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${isLive ? 'bg-rose-600/25 border-rose-400 text-rose-300' : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]'}`}>
              <Mic className={`w-5 h-5 ${isLive ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#F5EFE6]">نظام البث الصوتي المباشر العام</h2>
              <p className="text-xs text-[#D9C3A3]">عند تشغيل البث، يظهر شريط الاستماع المباشر فوراً لجميع المتواجدين في كافة غرف وصفحات الموقع.</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={toggleEnabled}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              isEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-300 hover:bg-rose-500/25'
            }`}
          >
            {isEnabled ? 'النظام مُفعّل (اضغط للإيقاف)' : 'النظام معطّل (اضغط للتفعيل)'}
          </button>
        </div>

        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value.slice(0, 80))}
            placeholder="عنوان البث الصوتي المباشر..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
          />
          {!isLive ? (
            <button
              type="button"
              onClick={() => startMicBroadcast(titleInput)}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0"
            >
              <Mic className="w-4 h-4" />
              بدء البث المباشر الآن
            </button>
          ) : (
            <button
              type="button"
              onClick={stopMicBroadcast}
              className="px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0"
            >
              <MicOff className="w-4 h-4" />
              إيقاف البث النشط
            </button>
          )}
        </div>

        {isLive && (
          <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              المذيع الحالي: <strong>{broadcast?.broadcaster_name || 'مذيع'}</strong> — {broadcast?.title}
            </span>
            <span className="font-mono-nums text-rose-200">
              {isBroadcastingMic ? '🎙️ الميكروفون نشط الآن' : 'بث مباشر جارٍ'} · المتصلون: {broadcast?.listeners_count || 0}
            </span>
          </div>
        )}
        {broadcastError && <p className="text-xs text-rose-300">{broadcastError}</p>}
      </div>

      {/* Authorized Broadcasters Assignment */}
      <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <h3 className="text-sm font-bold text-[#F5EFE6]">المشرفون المفوّضون بالبث الصوتي المباشر ({broadcasters.length})</h3>
        <form onSubmit={grantBroadcaster} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            required
            className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
          >
            <option value="">اختر مشرفاً أو عضواً للتفويض...</option>
            {directory.map((u) => (
              <option key={u.id} value={u.id}>
                {u.display_name} (@{u.username}) #{u.public_id || u.id}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 120))}
            placeholder="ملاحظة (اختياري)..."
            className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
          />
          <button
            type="submit"
            disabled={busy || !selectedUserId}
            className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            منح إذن البث الصوتي
          </button>
        </form>

        <div className="flex flex-col gap-2">
          {broadcasters.length === 0 ? (
            <p className="text-xs text-[#D9C3A3]">لا يوجد مشرفون مفوّضون حالياً — يملك مالك الموقع حق البث دائماً.</p>
          ) : (
            broadcasters.map((b) => (
              <div key={b.user_id} className="p-3 rounded-xl bg-[#0B0907] border border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SapphireAvatar src={b.avatar_url} name={b.display_name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F5EFE6] truncate">
                      {b.display_name} <span className="text-[#D4AF37] font-mono-nums">#{b.public_id}</span>
                    </p>
                    <p className="text-[11px] text-[#D9C3A3] truncate">
                      @{b.username}{b.note ? ` · ${b.note}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => revokeBroadcaster(b.user_id, b.display_name)}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-300 hover:bg-rose-500/25 text-[11px] font-bold flex items-center gap-1 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" /> سحب الإذن
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function SiteThemesTab({ notify }: { notify: NotifyFn }) {
  const { activeTemplate, activeTemplateColor, activateSiteTheme } = useApp();
  const [selectedColorByTemplate, setSelectedColorByTemplate] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const tpl of SITE_TEMPLATES) {
      initial[tpl.key] = tpl.key === activeTemplate.key ? activeTemplateColor.key : tpl.colors[0].key;
    }
    return initial;
  });
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    setSelectedColorByTemplate((prev) => ({
      ...prev,
      [activeTemplate.key]: activeTemplateColor.key,
    }));
  }, [activeTemplate.key, activeTemplateColor.key]);

  const handleActivate = async (templateKey: string, colorKey: string, templateName: string, colorName: string) => {
    if (savingKey) return;
    setSavingKey(`${templateKey}:${colorKey}`);
    try {
      await activateSiteTheme(templateKey, colorKey);
      notify({
        kind: 'info',
        title: `تم تفعيل ${templateName}`,
        subtitle: `تم اعتماد لون "${colorName}" وتطبيقه فوراً على جميع الأجهزة والزوار.`,
      });
    } catch (err) {
      notify({
        kind: 'info',
        title: 'تعذر تفعيل القالب',
        subtitle: (err as Error).message,
      });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Live Active Template Header Summary */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div
            className="w-12 h-12 rounded-xl border border-white/20 flex items-center justify-center shrink-0"
            style={{
              background: `linear-gradient(135deg, ${activeTemplateColor.bg} 0%, ${activeTemplateColor.surface} 55%, ${activeTemplateColor.accent} 100%)`,
            }}
          >
            <Palette className="w-5 h-5" style={{ color: activeTemplateColor.text }} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#D9C3A3]">
              <span>القالب المفعّل حالياً على الموقع</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums text-[#D4AF37] font-bold">5 قوالب × 5 ألوان</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5EFE6] mt-0.5">
              {activeTemplate.name} — {activeTemplateColor.name}
            </h2>
            <p className="text-xs text-[#D9C3A3] mt-0.5">
              حصري لمالك الموقع: اختر القالب وأي لون من ألوانه الخمسة واضغط تفعيل ليظهر فوراً لجميع الأعضاء والزوار.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {activeTemplate.colors.map((c) => (
            <span
              key={c.key}
              title={c.name}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                c.key === activeTemplateColor.key ? 'border-white scale-110' : 'border-white/20 opacity-75'
              }`}
              style={{ backgroundColor: c.accent }}
            />
          ))}
        </div>
      </div>

      {/* 5 Distinct Templates Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {SITE_TEMPLATES.map((tpl, tplIndex) => {
          const previewColorKey = selectedColorByTemplate[tpl.key] || tpl.colors[0].key;
          const previewColor = tpl.colors.find((c) => c.key === previewColorKey) || tpl.colors[0];
          const isTemplateActive = activeTemplate.key === tpl.key;
          const isExactPairActive = isTemplateActive && activeTemplateColor.key === previewColor.key;
          const isSavingThis = savingKey === `${tpl.key}:${previewColor.key}`;

          return (
            <section
              key={tpl.key}
              className={`p-5 rounded-2xl bg-[#14100C] border flex flex-col gap-4 transition-all ${
                isTemplateActive ? 'border-[#D4AF37]' : 'border-white/15 hover:border-white/30'
              }`}
            >
              {/* Template Title & Unboxed Metadata */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#D9C3A3] mb-1">
                    <span className="font-mono-nums font-bold text-[#D4AF37]">0{tplIndex + 1}.</span>
                    <span>{tpl.subtitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.typographyLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.previewStyle.borderStyle}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F5EFE6]">{tpl.name}</h3>
                  <p className="text-[11px] font-semibold text-[#D4AF37] mt-1">{tpl.layoutSummary}</p>
                  <p className="text-xs text-[#D9C3A3] mt-1 leading-relaxed">{tpl.description}</p>
                </div>
                {isTemplateActive && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    مفعّل
                  </span>
                )}
              </div>

              {/* Architectural Structural Wireframe Preview Matching Template LayoutMode */}
              <div
                className="p-3.5 border overflow-hidden transition-all"
                style={{
                  backgroundColor: previewColor.bg,
                  backgroundImage: tpl.previewStyle.canvasOverlay,
                  borderColor: previewColor.border,
                  borderRadius: tpl.previewStyle.cardRadius,
                  color: previewColor.text,
                }}
              >
                {tpl.layoutMode === 'sidebar-rail' ? (
                  <div className="flex gap-2.5 min-h-[118px]">
                    {/* Fixed Side Rail Wireframe */}
                    <div
                      className="w-24 shrink-0 p-2 border flex flex-col justify-between gap-1.5"
                      style={{
                        backgroundColor: previewColor.surface,
                        borderColor: previewColor.border,
                        borderRadius: tpl.previewStyle.btnRadius,
                      }}
                    >
                      <span className="text-[10px] font-bold truncate" style={{ color: previewColor.accent }}>
                        خيمتنا
                      </span>
                      <div className="flex flex-col gap-1">
                        <span className="px-1.5 py-0.5 text-[9px] font-bold rounded" style={{ backgroundColor: previewColor.accent, color: previewColor.onAccent }}>
                          الرئيسية
                        </span>
                        <span className="text-[9px] px-1" style={{ color: previewColor.muted }}>الغرف</span>
                        <span className="text-[9px] px-1" style={{ color: previewColor.muted }}>الدردشة</span>
                      </div>
                    </div>
                    <div className="flex-1 flex flex-col gap-2">
                      <div
                        className="px-2.5 py-1.5 border flex items-center justify-between text-[10px]"
                        style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}
                      >
                        <span style={{ color: previewColor.muted }}>شريط الأدوات العلوي</span>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: previewColor.accent }} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 flex-1">
                        <div className="p-2 border" style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}>
                          <span className="text-[10px] font-bold block" style={{ color: previewColor.text }}>ترحيب منقسم</span>
                          <span className="text-[9px]" style={{ color: previewColor.muted }}>{previewColor.name}</span>
                        </div>
                        <div className="p-2 border" style={{ backgroundColor: previewColor.surface2, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}>
                          <span className="text-[10px] font-bold block" style={{ color: previewColor.accent }}>3 أعمدة دردشة</span>
                          <span className="text-[9px]" style={{ color: previewColor.muted }}>غرف سريعة</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : tpl.layoutMode === 'editorial-split' ? (
                  <div className="flex flex-col gap-2 min-h-[118px]">
                    <div
                      className="px-3 py-1.5 border text-center"
                      style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}
                    >
                      <div className="text-[11px] font-bold" style={{ color: previewColor.accent, fontFamily: tpl.previewStyle.fontDisplay }}>
                        خيمتنا · ترويسة وسطية
                      </div>
                      <div className="text-[9px] border-t mt-1 pt-0.5" style={{ color: previewColor.muted, borderColor: previewColor.border }}>
                        الرئيسية · الغرف · الراديو · المتجر
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 flex-1">
                      <div className="p-2.5 border flex flex-col justify-between" style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}>
                        <span className="text-[10px] font-bold" style={{ color: previewColor.text }}>تقسيم 50/50</span>
                        <span className="text-[9px]" style={{ color: previewColor.muted }}>صفوف غرف عريضة</span>
                      </div>
                      <div className="p-2.5 border flex flex-col justify-between" style={{ backgroundColor: previewColor.surface2, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}>
                        <span className="text-[10px] font-bold" style={{ color: previewColor.accent }}>بنتو + معرض صور</span>
                        <span className="text-[9px]" style={{ color: previewColor.muted }}>{previewColor.name}</span>
                      </div>
                    </div>
                  </div>
                ) : tpl.layoutMode === 'floating-dock' ? (
                  <div className="flex flex-col justify-between gap-2 min-h-[118px]">
                    <div
                      className="mx-2 px-3 py-1 border flex items-center justify-between text-[10px]"
                      style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}
                    >
                      <span className="font-bold" style={{ color: previewColor.accent }}>رأس عائم</span>
                      <span style={{ color: previewColor.muted }}>زجاج بلوري</span>
                    </div>
                    <div
                      className="p-2 border text-center"
                      style={{ backgroundColor: previewColor.surface2, borderColor: previewColor.border, borderRadius: tpl.previewStyle.cardRadius }}
                    >
                      <span className="text-[10px] font-bold block" style={{ color: previewColor.text }}>واجهة متمركزة + فسيفساء 4 أعمدة</span>
                      <span className="text-[9px]" style={{ color: previewColor.muted }}>لون: {previewColor.name}</span>
                    </div>
                    <div
                      className="mx-6 px-3 py-1 border flex items-center justify-center gap-3 text-[9px] font-bold"
                      style={{ backgroundColor: previewColor.accent, color: previewColor.onAccent, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}
                    >
                      <span>الرئيسية</span>
                      <span>الغرف</span>
                      <span>الدردشة</span>
                      <span>المتجر</span>
                    </div>
                  </div>
                ) : tpl.layoutMode === 'diwaniya-stream' ? (
                  <div className="flex flex-col gap-2 min-h-[118px]">
                    <div
                      className="px-2.5 py-1.5 border flex items-center justify-between text-[10px]"
                      style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}
                    >
                      <span className="font-bold" style={{ color: previewColor.accent }}>بوابة هندسية مسطحة</span>
                      <span style={{ color: previewColor.muted }}>وصول فوري</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2 flex-1">
                      <div className="col-span-7 p-2 border flex flex-col justify-between" style={{ backgroundColor: previewColor.surface, borderColor: previewColor.border, borderRadius: tpl.previewStyle.btnRadius }}>
                        <span className="text-[10px] font-bold" style={{ color: previewColor.text }}>العرض المباشر</span>
                        <span className="text-[9px]" style={{ color: previewColor.muted }}>غرف بعمودين · متصلين بعمودين</span>
                      </div>
                      <div className="col-span-5 grid grid-cols-2 gap-1">
                        {['الغرف', 'راديو', 'متجر', 'دخول'].map((t) => (
                          <div
                            key={t}
                            className="p-1 border text-[9px] font-bold flex items-center justify-center"
                            style={{ backgroundColor: previewColor.surface2, borderColor: previewColor.border, color: previewColor.accent, borderRadius: tpl.previewStyle.btnRadius }}
                          >
                            {t}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="px-3 py-2 flex items-center justify-between gap-2 border-b mb-2.5"
                      style={{
                        backgroundColor: previewColor.surface,
                        borderColor: previewColor.border,
                        borderRadius: tpl.previewStyle.btnRadius,
                      }}
                    >
                      <span
                        className="text-xs font-bold truncate"
                        style={{ color: previewColor.accent, fontFamily: tpl.previewStyle.fontDisplay }}
                      >
                        خيمتنا · شريط علوي كلاسيكي
                      </span>
                      <span
                        className="px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: previewColor.accent,
                          color: previewColor.onAccent,
                          borderRadius: tpl.previewStyle.btnRadius,
                        }}
                      >
                        دخول
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {['بانورامي', '3 أعمدة', previewColor.name].map((label, idx) => (
                        <div
                          key={label}
                          className="p-2 border text-center"
                          style={{
                            backgroundColor: idx === 1 ? previewColor.surface2 : previewColor.surface,
                            borderColor: previewColor.border,
                            borderRadius: tpl.previewStyle.btnRadius,
                          }}
                        >
                          <span className="text-[10px] font-bold block" style={{ color: idx === 1 ? previewColor.accent : previewColor.text }}>
                            {label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* 5 Color Variants Selector for This Template */}
              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-[#D9C3A3]">اختر أحد الألوان الخمسة لهذا القالب:</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {tpl.colors.map((c) => {
                    const isSelectedPreview = previewColor.key === c.key;
                    const isLiveColor = isTemplateActive && activeTemplateColor.key === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() =>
                          setSelectedColorByTemplate((prev) => ({
                            ...prev,
                            [tpl.key]: c.key,
                          }))
                        }
                        className={`p-2 rounded-xl border text-right flex items-center gap-2 transition-all min-h-[42px] ${
                          isSelectedPreview
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                            : 'border-white/10 bg-[#0B0907] hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${c.bg} 35%, ${c.accent} 100%)`,
                          }}
                        />
                        <span className="text-[11px] font-bold text-[#F5EFE6] truncate flex-1">{c.name}</span>
                        {isLiveColor && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Activate Button */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#D9C3A3]">
                  المعاينة الحالية: <span className="font-bold text-[#F5EFE6]">{previewColor.name}</span>
                </div>
                <button
                  type="button"
                  disabled={Boolean(savingKey) || isExactPairActive}
                  onClick={() => handleActivate(tpl.key, previewColor.key, tpl.name, previewColor.name)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isExactPairActive
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 cursor-default'
                      : 'bg-[#D4AF37] text-[#0B0907] hover:brightness-105 disabled:opacity-60'
                  }`}
                >
                  {isExactPairActive ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>مفعّل حالياً على الموقع</span>
                    </>
                  ) : isSavingThis ? (
                    <span>جاري التفعيل...</span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>تفعيل القالب واللون على الموقع</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

