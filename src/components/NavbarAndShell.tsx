import React, { useState } from 'react';
import {
  Award,
  Ban,
  Bell,
  Compass,
  Crown,
  FileText,
  Gift,
  Home,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Radio,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  CheckSquare,
  Palette,
  LayoutTemplate,
  Headphones,
  Mic,
  MicOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import { getFlagMeta } from '../utils/flags';
import { QuickPmBox } from './QuickPmBox';
import { ProfileTierBadge, SapphireAvatar } from './SapphireAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import type { PageId } from '../types/kheimtna';

export function KheimtnaLogo({ className = '', name = 'خيمتنا' }: { className?: string; name?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}>
      <svg width="36" height="36" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_2px_8px_rgba(212,175,55,0.35)]">
        <defs>
          <linearGradient id="tentBody" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#854D0E" />
          </linearGradient>
          <radialGradient id="lanternGlow" cx="50%" cy="62%" r="35%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0B0907" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="12" fill="#17110B" stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="1.5" />
        {/* Crescent & Stars */}
        <path d="M36 9.5A3.8 3.8 0 1 1 32 14.5A3.1 3.1 0 1 0 36 9.5Z" fill="#FDE047" />
        <circle cx="12" cy="12" r="1" fill="#FDE68A" />
        {/* Tent Canopy */}
        <path d="M24 8L6 38H42L24 8Z" fill="url(#tentBody)" fillOpacity="0.22" stroke="url(#tentBody)" strokeWidth="2.2" strokeLinejoin="round" />
        {/* Tent Side Drapes */}
        <path d="M6 38L16 24L24 38M42 38L32 24L24 38" stroke="#D4AF37" strokeOpacity="0.7" strokeWidth="1.3" />
        {/* Warm Interior Glow & Tent Entrance */}
        <path d="M18 38L24 22L30 38Z" fill="url(#lanternGlow)" stroke="#F59E0B" strokeWidth="1.4" />
        {/* Top Pole Finial */}
        <path d="M24 5V8.5" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="5.5" r="1.6" fill="#FDE047" />
        {/* Desert Sand Ground */}
        <path d="M4 39.5Q24 37 44 39.5" stroke="#B87333" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="font-display text-base sm:text-xl font-bold tracking-wide text-[#D4AF37]">
        {name}
      </span>
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    page,
    navigate,
    user,
    onlineCount,
    logout,
    celebrations,
    dismissCelebration,
    radio,
    radioMuted,
    setRadioMuted,
    audioUnlocked,
    unlockAudio,
    activeTemplate,
    activeTemplateColor,
    homeContent,
    pmBoxOpen,
    setPmBoxOpen,
    notifSoundsMuted,
    setNotifSoundsMuted,
    broadcast,
    isBroadcastingMic,
    isListeningBroadcast,
    broadcastMuted,
    setBroadcastMuted,
    broadcastError,
    startMicBroadcast,
    stopMicBroadcast,
    enableBroadcastListening,
    openQuickOwnerContact,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const userFlag = getFlagMeta(user?.profile?.active_flag_code);
  const layoutMode = activeTemplate.layoutMode;

  const canQuickContactOwner = Boolean(user && user.isModerator && user.is_site_owner !== 1);
  const canStartVoiceBroadcast = Boolean(
    user &&
      broadcast?.is_live !== 1 &&
      (user.is_site_owner === 1 || (broadcast?.is_enabled === 1 && user.canBroadcastVoice))
  );

  const hasRadioModAccess =
    Boolean(user) &&
    ((user?.radioPermissions?.length || 0) > 0 || Boolean(user?.permissions.includes('radio.manage')));

  const hasFullAdminPanel =
    Boolean(user) &&
    (user?.is_site_owner === 1 ||
      Boolean(
        user?.permissions.some((p) =>
          ['admin.panel', 'users.view', 'reports.view', 'competitions.manage', 'roles.manage', 'rooms.manage_all'].includes(p)
        )
      ));

  const hasAdminAccess = Boolean(hasFullAdminPanel || hasRadioModAccess);

  const go = (p: PageId) => {
    setDrawerOpen(false);
    navigate(p);
  };

  const renderUserUtilityControls = (compactMode = false) => (
    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
      {user ? (
        <>
          {canQuickContactOwner && (
            <button
              onClick={() => go('contact-admin')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 min-h-[34px] sm:min-h-[38px] rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-300 hover:bg-amber-500/25 text-[11px] font-bold whitespace-nowrap shrink-0"
              title="تواصل سريع ومباشر مع مالك الموقع"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>تواصل مع المالك</span>
            </button>
          )}
          {canStartVoiceBroadcast && (
            <button
              onClick={() => startMicBroadcast()}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg bg-rose-500/15 border border-rose-400/45 text-rose-300 hover:bg-rose-500/25 text-[11px] font-bold whitespace-nowrap shrink-0"
              title="بدء بث صوتي مباشر في جميع غرف الموقع"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>بدء بث صوتي</span>
            </button>
          )}
          {hasAdminAccess && (
            <button
              onClick={() => go(hasFullAdminPanel ? 'admin-overview' : 'admin-radio')}
              className="inline-flex items-center gap-1 px-2 sm:px-3 min-h-[34px] sm:min-h-[38px] rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[#D4AF37] hover:bg-[#D4AF37]/25 text-[11px] font-bold whitespace-nowrap shrink-0"
              title="لوحة التحكم والإدارة"
              aria-label="لوحة التحكم"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>لوحة التحكم</span>
            </button>
          )}
          <button
            onClick={() => setPmBoxOpen(!pmBoxOpen)}
            className={`relative min-h-[34px] min-w-[32px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg transition-colors ${
              pmBoxOpen ? 'bg-[#D4AF37]/20 text-[#D4AF37]' : 'hover:bg-white/5 text-[#D9C3A3] hover:text-[#D4AF37]'
            }`}
            aria-label="صندوق الرسائل الخاصة"
            title="صندوق الرسائل الخاصة"
          >
            <Mail className="w-4 h-4" />
            {(user.unreadPmCount || 0) > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {(user.unreadPmCount || 0) > 9 ? '9+' : user.unreadPmCount}
              </span>
            )}
          </button>
          <button
            onClick={() => go('notifications')}
            className="relative min-h-[34px] min-w-[32px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/5 text-[#D9C3A3] hover:text-[#D4AF37] transition-colors"
            aria-label="الإشعارات"
          >
            <Bell className="w-4 h-4" />
            {user.unreadNotifications > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#D4AF37] text-[#0B0907] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {user.unreadNotifications > 9 ? '9+' : user.unreadNotifications}
              </span>
            )}
          </button>
          <button
            onClick={() => navigate('profile', { profileUsername: user.username })}
            className="flex items-center gap-1 p-0.5 sm:p-1 rounded-full hover:bg-white/5 transition-colors"
            title={`ملفك الشخصي (${user.profile?.display_name})`}
            aria-label="الوصول السريع للحساب"
          >
            <SapphireAvatar
              src={user.profile?.avatar_url}
              name={user.profile?.display_name}
              hasDiamondFrame={user.profile?.has_diamond_frame}
              profileFrame={user.profile?.active_profile_frame}
              size="sm"
              isOnline={true}
            />
          </button>
          {!compactMode && (
            <button
              onClick={() => go('chat')}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
            >
              دخول الدردشة
            </button>
          )}
        </>
      ) : (
        <button
          onClick={() => go('login')}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
        >
          <LogIn className="w-4 h-4" />
          دخول المنصة
        </button>
      )}
      {!compactMode && <PWAInstallButton className="hidden sm:inline-flex" />}
      <button
        onClick={() => setDrawerOpen(true)}
        className="min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg border border-[#D4AF37]/25 text-[#F5EFE6] hover:bg-[#D4AF37]/10 transition-colors"
        aria-label="القائمة الكاملة"
      >
        <Menu className="w-5 h-5" />
      </button>
    </div>
  );

  const shellHeightClass =
    page === 'chat'
      ? 'h-[100dvh] overflow-hidden'
      : layoutMode === 'floating-dock'
      ? 'min-h-screen pb-16 lg:pb-24 overflow-x-clip'
      : 'min-h-screen pb-16 lg:pb-0 overflow-x-clip';

  return (
    <div
      className={`${shellHeightClass} flex ${
        layoutMode === 'sidebar-rail' ? 'flex-col lg:flex-row' : 'flex-col'
      } bg-[#0B0907] text-[#F5EFE6]`}
    >
      {/* Template 2: Permanent Desktop Command Sidebar Rail (Right Side in RTL) */}
      {layoutMode === 'sidebar-rail' && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#120E0A] border-l border-[#D4AF37]/20 sticky top-0 h-[100dvh] overflow-y-auto z-40">
          <div className="p-4 border-b border-[#D4AF37]/15 flex items-center justify-between gap-2">
            <button onClick={() => go('hero')} className="focus-visible:outline-none rounded-lg">
              <KheimtnaLogo name={homeContent.site_name} />
            </button>
          </div>
          <div className="px-4 py-2.5 border-b border-[#D4AF37]/10 flex items-center justify-between text-[11px] text-[#D9C3A3] tabular-nums">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              متواجدون الآن
            </span>
            <strong className="text-[#D4AF37]">{onlineCount}</strong>
          </div>

          <nav className="flex-1 p-3 flex flex-col gap-1">
            {[
              { id: 'hero' as PageId, label: 'الصفحة الرئيسية', icon: <Home className="w-4 h-4" /> },
              { id: 'rooms' as PageId, label: 'المجالس والغرف', icon: <Compass className="w-4 h-4" /> },
              { id: 'chat' as PageId, label: 'الدردشة المباشرة', icon: <MessageSquare className="w-4 h-4" /> },
              { id: 'radio' as PageId, label: 'إذاعة خيمتنا', icon: <Radio className="w-4 h-4" /> },
              { id: 'store' as PageId, label: 'المتجر والهدايا', icon: <ShoppingBag className="w-4 h-4" /> },
              { id: 'competitions' as PageId, label: 'المسابقات', icon: <Sparkles className="w-4 h-4" /> },
              { id: 'leaderboards' as PageId, label: 'المتصدرون', icon: <Trophy className="w-4 h-4" /> },
              { id: 'tasks' as PageId, label: 'المهام اليومية', icon: <CheckSquare className="w-4 h-4" /> },
              { id: 'badges' as PageId, label: 'الأوسمة والمستويات', icon: <Award className="w-4 h-4" /> },
            ].map((item) => {
              const isAct = page === item.id || (item.id === 'store' && page === 'gifts');
              return (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors text-right ${
                    isAct
                      ? 'bg-[#D4AF37] text-[#0B0907]'
                      : 'text-[#D9C3A3] hover:bg-white/5 hover:text-[#F5EFE6]'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            {hasAdminAccess && (
              <button
                onClick={() => go(hasFullAdminPanel ? 'admin-overview' : 'admin-radio')}
                className={`mt-2 w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors text-right border ${
                  page.startsWith('admin')
                    ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]'
                    : 'border-[#D4AF37]/30 text-[#D4AF37] hover:bg-[#D4AF37]/10'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>لوحة التحكم</span>
              </button>
            )}
          </nav>

          <div className="p-3 border-t border-[#D4AF37]/15">
            {user ? (
              <button
                onClick={() => navigate('profile', { profileUsername: user.username })}
                className="w-full p-2.5 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 hover:border-[#D4AF37] flex items-center gap-2.5 text-right transition-colors"
              >
                <SapphireAvatar
                  src={user.profile?.avatar_url}
                  name={user.profile?.display_name}
                  hasDiamondFrame={user.profile?.has_diamond_frame}
                  profileFrame={user.profile?.active_profile_frame}
                  size="sm"
                  isOnline={true}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#F5EFE6] truncate">{user.profile?.display_name}</p>
                  <p className="text-[11px] text-[#D4AF37] font-mono-nums truncate">{user.wallet.balance} عملة</p>
                </div>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => go('login')}
                  className="py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
                >
                  دخول
                </button>
                <button
                  onClick={() => go('register')}
                  className="py-2 rounded-lg border border-[#D4AF37]/35 text-[#F5EFE6] text-xs font-bold"
                >
                  تسجيل
                </button>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Main Layout Content Column */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Header Variant 1: Classic Top */}
        {layoutMode === 'classic-top' && (
          <header
            className={`sticky top-0 z-40 shrink-0 ${
              page === 'chat' ? 'h-12 lg:h-16' : 'h-14 lg:h-16'
            } px-2.5 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8 bg-[#0B0907]/85 backdrop-blur-md border-b border-[#D4AF37]/15`}
          >
            <button onClick={() => go('hero')} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg shrink-0">
              <KheimtnaLogo name={homeContent.site_name} />
            </button>
            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#D9C3A3]">
              <button
                onClick={() => go('rooms')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F5EFE6] ${page === 'rooms' || page === 'chat' ? 'text-[#D4AF37] border-b border-[#D4AF37]' : ''}`}
              >
                المجالس والغرف
              </button>
              <button
                onClick={() => go('radio')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F5EFE6] ${page === 'radio' ? 'text-[#D4AF37] border-b border-[#D4AF37]' : ''}`}
              >
                الراديو
              </button>
              <button
                onClick={() => go('store')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F5EFE6] ${page === 'store' || page === 'gifts' ? 'text-[#D4AF37] border-b border-[#D4AF37]' : ''}`}
              >
                المتجر والهدايا
              </button>
              <button
                onClick={() => go('competitions')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F5EFE6] ${page === 'competitions' ? 'text-[#D4AF37] border-b border-[#D4AF37]' : ''}`}
              >
                المسابقات
              </button>
              <button
                onClick={() => go('leaderboards')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F5EFE6] ${page === 'leaderboards' ? 'text-[#D4AF37] border-b border-[#D4AF37]' : ''}`}
              >
                المتصدرون
              </button>
            </nav>
            {renderUserUtilityControls()}
          </header>
        )}

        {/* Header Variant 2: Command Sidebar Slim Top Utility Header */}
        {layoutMode === 'sidebar-rail' && (
          <header
            className={`sticky top-0 z-30 shrink-0 ${
              page === 'chat' ? 'h-12' : 'h-14'
            } px-3 sm:px-5 flex items-center justify-between gap-3 bg-[#101522]/90 backdrop-blur-md border-b border-[#D4AF37]/15`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => go('hero')} className="lg:hidden focus-visible:outline-none rounded-lg shrink-0">
                <KheimtnaLogo name={homeContent.site_name} />
              </button>
              <div className="hidden lg:flex items-center gap-2 text-xs text-[#D9C3A3] truncate">
                <span className="font-bold text-[#F5EFE6]">{homeContent.site_name}</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#D4AF37] font-semibold">
                  {page === 'hero'
                    ? 'الواجهة الرئيسية'
                    : page === 'rooms'
                    ? 'دليل الغرف والمجالس'
                    : page === 'chat'
                    ? 'غرفة الدردشة المباشرة'
                    : page === 'store'
                    ? 'المتجر والباقات'
                    : page === 'radio'
                    ? 'إذاعة خيمتنا'
                    : 'مركز التفاعل'}
                </span>
              </div>
            </div>
            {renderUserUtilityControls(true)}
          </header>
        )}

        {/* Header Variant 3: Editorial 2-Tier Centered Masthead */}
        {layoutMode === 'editorial-split' && (
          <header className="sticky top-0 z-40 shrink-0 bg-[#0B0907]/95 backdrop-blur-md border-b border-[#D4AF37]/20">
            <div
              className={`${
                page === 'chat' ? 'h-12 lg:h-14' : 'h-14 lg:h-16'
              } px-3 sm:px-6 lg:px-10 flex lg:grid lg:grid-cols-3 items-center justify-between gap-3`}
            >
              <div className="hidden lg:flex items-center gap-3 text-xs text-[#D9C3A3] tabular-nums">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{onlineCount} عضو متصل الآن</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{homeContent.site_slogan}</span>
              </div>
              <div className="lg:flex lg:justify-center">
                <button onClick={() => go('hero')} className="focus-visible:outline-none rounded-lg shrink-0">
                  <KheimtnaLogo name={homeContent.site_name} />
                </button>
              </div>
              <div className="flex justify-end">{renderUserUtilityControls(page !== 'chat')}</div>
            </div>
            {page !== 'chat' && (
              <nav className="hidden lg:flex items-center justify-center gap-8 py-2 border-t border-[#D4AF37]/15 bg-[#14100C]/65 text-xs font-bold tracking-wide text-[#D9C3A3]">
                {[
                  { id: 'hero' as PageId, label: 'الرئيسية' },
                  { id: 'rooms' as PageId, label: 'المجالس والغرف' },
                  { id: 'chat' as PageId, label: 'الدردشة' },
                  { id: 'radio' as PageId, label: 'الإذاعة' },
                  { id: 'store' as PageId, label: 'المتجر والهدايا' },
                  { id: 'competitions' as PageId, label: 'المسابقات' },
                  { id: 'leaderboards' as PageId, label: 'المتصدرون' },
                ].map((navItem) => {
                  const isAct = page === navItem.id || (navItem.id === 'store' && page === 'gifts');
                  return (
                    <button
                      key={navItem.id}
                      onClick={() => go(navItem.id)}
                      className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-[#F5EFE6] ${
                        isAct ? 'text-[#D4AF37] border-b-2 border-[#D4AF37]' : ''
                      }`}
                    >
                      {navItem.label}
                    </button>
                  );
                })}
              </nav>
            )}
          </header>
        )}

        {/* Header Variant 4: Floating Glass Header */}
        {layoutMode === 'floating-dock' && (
          <header
            className={`sticky z-40 shrink-0 ${
              page === 'chat'
                ? 'top-1 mx-1 sm:mx-2.5 mt-1 h-12 rounded-xl'
                : 'top-2.5 mx-2 sm:mx-6 mt-2.5 h-14 lg:h-16 rounded-2xl'
            } px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 bg-[#14100C]/85 backdrop-blur-xl border border-[#D4AF37]/25`}
          >
            <button onClick={() => go('hero')} className="focus-visible:outline-none rounded-lg shrink-0">
              <KheimtnaLogo name={homeContent.site_name} />
            </button>
            <div className="hidden lg:flex items-center gap-3 text-xs text-[#D9C3A3] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {onlineCount} متواجد الآن
              </span>
              <span aria-hidden="true">·</span>
              <button onClick={() => go('rooms')} className="hover:text-[#D4AF37] font-bold">
                دخول الغرف
              </button>
            </div>
            {renderUserUtilityControls()}
          </header>
        )}

        {/* Header Variant 5: Diwaniya Focus Flat Architectural Command Bar */}
        {layoutMode === 'diwaniya-stream' && (
          <header
            className={`sticky top-0 z-40 shrink-0 ${
              page === 'chat' ? 'h-12' : 'h-14'
            } px-2.5 sm:px-5 flex items-center justify-between gap-2 bg-[#14100C] border-b-2 border-[#D4AF37]/30`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <button onClick={() => go('hero')} className="focus-visible:outline-none shrink-0">
                <KheimtnaLogo name={homeContent.site_name} />
              </button>
              <nav className="hidden lg:flex items-stretch h-14">
                {[
                  { id: 'hero' as PageId, label: 'البوابة' },
                  { id: 'rooms' as PageId, label: 'الغرف' },
                  { id: 'chat' as PageId, label: 'الدردشة' },
                  { id: 'radio' as PageId, label: 'الراديو' },
                  { id: 'store' as PageId, label: 'المتجر' },
                  { id: 'competitions' as PageId, label: 'المسابقات' },
                ].map((item) => {
                  const isAct = page === item.id || (item.id === 'store' && page === 'gifts');
                  return (
                    <button
                      key={item.id}
                      onClick={() => go(item.id)}
                      className={`px-3.5 text-xs font-bold whitespace-nowrap transition-colors border-b-2 ${
                        isAct
                          ? 'bg-[#1A140F] text-[#D4AF37] border-[#D4AF37]'
                          : 'text-[#D9C3A3] border-transparent hover:text-[#F5EFE6] hover:bg-white/5'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            {renderUserUtilityControls()}
          </header>
        )}


      {/* Global Live Voice Broadcast Bar (active across ALL rooms & pages) */}
      {broadcast?.is_live === 1 && (
        <div className="bg-gradient-to-l from-rose-950/90 via-[#1E1012] to-[#140C0A] border-b border-rose-500/45 px-3 sm:px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs text-rose-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold shrink-0">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              بث مباشر
            </span>
            <SapphireAvatar
              src={broadcast.broadcaster_avatar}
              name={broadcast.broadcaster_name || 'مذيع'}
              size="xs"
            />
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              {broadcast.broadcaster_is_owner === 1 ? (
                <span className="owner-tent-nameplate text-[11px]">⛺ {broadcast.broadcaster_name}</span>
              ) : (
                <strong className="text-rose-100 truncate">{broadcast.broadcaster_name || 'مذيع خيمتنا'}</strong>
              )}
              <span className="text-rose-200/85 truncate">— {broadcast.title}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isBroadcastingMic ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 font-bold text-[11px]">
                <Mic className="w-3.5 h-3.5 animate-pulse" />
                أنت على الهواء
              </span>
            ) : !isListeningBroadcast ? (
              <button
                onClick={enableBroadcastListening}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold hover:bg-[#E5C158] transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                استماع للبث
              </button>
            ) : (
              <button
                onClick={() => setBroadcastMuted(!broadcastMuted)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-rose-50 font-semibold whitespace-nowrap"
              >
                {broadcastMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-300" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
                <span>{broadcastMuted ? 'إلغاء الكتم' : 'كتم'}</span>
              </button>
            )}
            {(isBroadcastingMic || user?.is_site_owner === 1 || (user && broadcast.broadcaster_user_id === user.id)) && (
              <button
                onClick={stopMicBroadcast}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold whitespace-nowrap"
              >
                <MicOff className="w-3.5 h-3.5" />
                إيقاف البث
              </button>
            )}
          </div>
        </div>
      )}
      {broadcastError && (
        <div className="bg-rose-950/90 border-b border-rose-500/40 px-4 py-1.5 text-center text-xs text-rose-200">
          {broadcastError}
        </div>
      )}

      {/* Live Radio Listening Strip when playing */}
      {radio?.currentTrack && radio.state.is_playing === 1 && page !== 'radio' && (
        <div
          className={`shrink-0 bg-[#14100C] border-b border-[#D4AF37]/15 flex items-center justify-between gap-3 ${
            page === 'chat'
              ? 'px-2.5 py-1 text-[11px] sm:px-4 lg:px-8 sm:py-1.5 sm:text-xs'
              : 'px-4 lg:px-8 py-1.5 text-xs'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Radio className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="text-[#D9C3A3] truncate">
              بث إذاعة خيمتنا المتزامن: <strong className="text-[#F5EFE6]">{radio.currentTrack.title}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!audioUnlocked ? (
              <button
                onClick={unlockAudio}
                className="px-3 py-1 rounded bg-[#D4AF37]/20 text-[#D4AF37] hover:bg-[#D4AF37]/30 font-semibold whitespace-nowrap"
              >
                تشغيل الصوت
              </button>
            ) : (
              <button
                onClick={() => setRadioMuted(!radioMuted)}
                className="p-1.5 rounded hover:bg-white/5 text-[#D9C3A3]"
                aria-label={radioMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
              >
                {radioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#D4AF37]" />}
              </button>
            )}
            <button onClick={() => go('radio')} className="text-[#D4AF37] hover:underline whitespace-nowrap">
              المشغل
            </button>
          </div>
        </div>
      )}

      {/* Compact Right-Edge Royal Owner Entry Popup */}
      {celebrations.some((c) => c.kind === 'owner') && (
        <div className="fixed top-20 right-3 sm:right-4 z-50 w-64 sm:w-72 flex flex-col gap-2 pointer-events-none">
          {celebrations
            .filter((c) => c.kind === 'owner')
            .map((c) => (
              <div
                key={c.id}
                className="pointer-events-auto rounded-xl p-2.5 shadow-xl royal-owner-entry animate-slide-in-right flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-gradient-to-br from-[#FDE047]/35 to-[#2563EB]/30 border border-[#FDE047] shadow-[0_0_10px_rgba(253,224,71,0.45)]">
                    <img
                      src={c.kingImage || '/images/sheikh-owner.jpg'}
                      alt="تشريف ملكي"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-[#FDE047] truncate">{c.title}</p>
                    <p className="text-[11px] text-[#F5EFE6]/90 truncate mt-0.5">{c.subtitle}</p>
                  </div>
                </div>
                <button
                  onClick={() => dismissCelebration(c.id)}
                  className="text-[#D9C3A3] hover:text-white p-0.5 shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Celebrations Toast Stack (Gifts, Badges, Levels, Alerts) */}
      {celebrations.some((c) => c.kind !== 'owner') && (
        <div className="fixed top-20 left-4 right-4 sm:left-6 sm:right-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none">
          {celebrations
            .filter((c) => c.kind !== 'owner')
            .map((c) => (
              <div
                key={c.id}
                className={`pointer-events-auto rounded-2xl p-3.5 shadow-2xl flex items-start justify-between gap-3 ${
                  c.kind === 'gift'
                    ? 'bg-gradient-to-l from-[#2A1D0D] via-[#1C140B] to-[#120D08] border-2 border-[#D4AF37]/75 shadow-[#D4AF37]/25'
                    : 'glass-majlis-strong border border-[#D4AF37]/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                      c.kind === 'gift'
                        ? 'bg-gradient-to-br from-[#D4AF37]/35 to-[#B87333]/25 border border-[#D4AF37]/60 text-xl'
                        : 'bg-[#D4AF37]/20 text-[#D4AF37]'
                    }`}
                  >
                    {c.kind === 'gift' ? (
                      c.icon ? <span>{c.icon}</span> : <Gift className="w-5 h-5 text-[#D4AF37]" />
                    ) : c.kind === 'badge' ? (
                      <Award className="w-5 h-5" />
                    ) : (
                      <Star className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#F5EFE6]">{c.title}</p>
                    <p className="text-xs text-[#D9C3A3] mt-0.5">{c.subtitle}</p>
                  </div>
                </div>
                <button onClick={() => dismissCelebration(c.id)} className="text-[#D9C3A3] hover:text-white p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Full Navigation Drawer (All 30 Pages Accessible on Mobile & Desktop) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-[#120E0A] border-l border-[#D4AF37]/20 overflow-y-auto p-5 flex flex-col gap-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#D4AF37]/15">
              <KheimtnaLogo name={homeContent.site_name} />
              <button
                onClick={() => setDrawerOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/5 text-[#D9C3A3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Top Quick-Access Account Card with User Photo + Sapphire Diamond Frame */}
            {user ? (
              <div className="p-3.5 rounded-2xl bg-gradient-to-l from-[#1F170F] to-[#14100C] border border-[#D4AF37]/30 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <SapphireAvatar
                    src={user.profile?.avatar_url}
                    name={user.profile?.display_name}
                    hasDiamondFrame={user.profile?.has_diamond_frame}
                    profileFrame={user.profile?.active_profile_frame}
                    size="lg"
                    isOnline={true}
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('profile', { profileUsername: user.username });
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#F5EFE6] truncate flex items-center gap-1.5">
                      {userFlag && <span title={userFlag.name}>{userFlag.emoji}</span>}
                      <span className="truncate">{user.profile?.display_name}</span>
                      <ProfileTierBadge tier={user.profile?.profile_tier} compact />
                    </p>
                    <p className="text-xs truncate tabular-nums" style={{ color: user.roles[0]?.color || '#D4AF37' }}>
                      {user.roles[0]?.name || 'عضو'} · {user.wallet.balance} عملة
                    </p>
                    {user.profile?.has_diamond_frame === 1 && (
                      <span className="inline-block mt-0.5 text-[10px] font-bold text-sky-300">💎 الإطار الياقوتي مفعّل</span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('profile', { profileUsername: user.username });
                    }}
                    className="py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <User className="w-3.5 h-3.5" /> ملفي الشخصي
                  </button>
                  <button
                    onClick={() => go('settings')}
                    className="py-1.5 rounded-lg bg-[#0B0907] border border-[#D4AF37]/30 text-[#F5EFE6] text-[11px] font-bold flex items-center justify-center gap-1 hover:border-[#D4AF37]"
                  >
                    <Settings className="w-3.5 h-3.5" /> الإعدادات
                  </button>
                </div>
                {canQuickContactOwner && (
                  <button
                    onClick={() => go('contact-admin')}
                    className="w-full py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-amber-500/25 transition-colors"
                  >
                    <Crown className="w-4 h-4" />
                    <span>تواصل سريع مع المالك</span>
                  </button>
                )}
                {canStartVoiceBroadcast && (
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      startMicBroadcast();
                    }}
                    className="w-full py-2 rounded-xl bg-rose-500/15 border border-rose-400/45 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-rose-500/25 transition-colors"
                  >
                    <Mic className="w-4 h-4" />
                    <span>بدء بث صوتي مباشر</span>
                  </button>
                )}
                {hasAdminAccess && (
                  <button
                    onClick={() => go(hasFullAdminPanel ? 'admin-overview' : 'admin-radio')}
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#D4AF37]/30 transition-colors"
                  >
                    <Shield className="w-4 h-4" />
                    <span>فتح لوحة التحكم والإدارة</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => go('login')}
                  className="py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
                >
                  تسجيل الدخول
                </button>
                <button
                  onClick={() => go('register')}
                  className="py-2.5 rounded-lg border border-[#D4AF37]/40 text-[#F5EFE6] text-xs font-bold"
                >
                  حساب جديد
                </button>
              </div>
            )}

            {/* Active Site Template (Owner Controlled) + Notification Sound Toggle */}
            <div className="p-3 rounded-xl bg-[#1A140F] border border-[#D4AF37]/20 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#D9C3A3] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#D4AF37]" /> القالب النشط للموقع
                </span>
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: activeTemplateColor.accent }}
                />
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-[#0B0907]/70 border border-white/10 flex flex-col gap-0.5">
                <span className="text-xs font-bold text-[#F5EFE6]">{activeTemplate.name}</span>
                <span className="text-[10px] text-[#D9C3A3]">اللون المفعّل: {activeTemplateColor.name}</span>
              </div>
              {user?.is_site_owner === 1 && (
                <button
                  type="button"
                  onClick={() => go('admin-themes')}
                  className="w-full py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 transition-colors"
                >
                  تغيير القالب والألوان (5×5)
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => setNotifSoundsMuted(!notifSoundsMuted)}
                  className="w-full py-1.5 rounded-lg bg-[#0B0907]/70 border border-white/10 text-[11px] font-semibold text-[#D9C3A3] hover:text-[#D4AF37] flex items-center justify-center gap-1.5"
                >
                  {notifSoundsMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />}
                  <span>{notifSoundsMuted ? 'أصوات الإشعارات مكتومة' : 'أصوات الإشعارات مفعّلة'}</span>
                </button>
              )}
            </div>

            <PWAInstallButton fullWidth alwaysShowGuideFallback />

            <DrawerGroup title="التجربة والمجتمع">
              <DrawerItem icon={<Home className="w-4 h-4" />} label="الصفحة الرئيسية" active={page === 'hero'} onClick={() => go('hero')} />
              <DrawerItem
                icon={<Sparkles className="w-4 h-4 text-[#D4AF37]" />}
                label="بوابة الترحيب السينمائية"
                active={false}
                onClick={() => {
                  setDrawerOpen(false);
                  window.dispatchEvent(new CustomEvent('kheimtna:replay-welcome'));
                }}
              />
              <DrawerItem icon={<Compass className="w-4 h-4" />} label="قائمة الغرف" active={page === 'rooms'} onClick={() => go('rooms')} />
              <DrawerItem icon={<MessageSquare className="w-4 h-4" />} label="الدردشة المباشرة" active={page === 'chat'} onClick={() => go('chat')} />
              <DrawerItem icon={<Radio className="w-4 h-4" />} label="إذاعة خيمتنا" active={page === 'radio'} onClick={() => go('radio')} />
              <DrawerItem icon={<ShoppingBag className="w-4 h-4" />} label="المتجر والاشتراكات" active={page === 'store'} onClick={() => go('store')} />
              <DrawerItem icon={<Gift className="w-4 h-4" />} label="قائمة الهدايا" active={page === 'gifts'} onClick={() => go('gifts')} />
            </DrawerGroup>

            <DrawerGroup title="التقدم والتحديات">
              <DrawerItem icon={<CheckSquare className="w-4 h-4" />} label="المهام والإنجازات" active={page === 'tasks'} onClick={() => go('tasks')} />
              <DrawerItem icon={<Award className="w-4 h-4" />} label="الأوسمة (80+)" active={page === 'badges'} onClick={() => go('badges')} />
              <DrawerItem icon={<Star className="w-4 h-4" />} label="المستويات والنجوم" active={page === 'levels'} onClick={() => go('levels')} />
              <DrawerItem icon={<Trophy className="w-4 h-4" />} label="المتصدرون" active={page === 'leaderboards'} onClick={() => go('leaderboards')} />
              <DrawerItem icon={<Sparkles className="w-4 h-4" />} label="المسابقات" active={page === 'competitions'} onClick={() => go('competitions')} />
            </DrawerGroup>

            {user && (
              <DrawerGroup title="الحساب والتواصل">
                <DrawerItem icon={<User className="w-4 h-4" />} label="الملف الشخصي" active={page === 'profile'} onClick={() => navigate('profile', { profileUsername: user.username })} />
                <DrawerItem icon={<Users className="w-4 h-4" />} label="الأصدقاء والحظر" active={page === 'friends'} onClick={() => go('friends')} />
                <DrawerItem icon={<Mail className="w-4 h-4" />} label="الرسائل الخاصة" active={page === 'pm'} onClick={() => go('pm')} />
                <DrawerItem
                  icon={<KheimtnaCoinIcon className="w-4 h-4" />}
                  label="شحن العملات والباقات"
                  active={false}
                  onClick={() => go('store')}
                />
                <DrawerItem icon={<Headphones className="w-4 h-4" />} label="التواصل مع الإدارة" active={page === 'contact-admin'} onClick={() => go('contact-admin')} />
                <DrawerItem icon={<Bell className="w-4 h-4" />} label="الإشعارات" active={page === 'notifications'} onClick={() => go('notifications')} />
                <DrawerItem icon={<Settings className="w-4 h-4" />} label="الإعدادات" active={page === 'settings'} onClick={() => go('settings')} />
              </DrawerGroup>
            )}

            {hasAdminAccess && (
              <DrawerGroup title="لوحة الإدارة والرقابة">
                {hasFullAdminPanel && (
                  <>
                    <DrawerItem icon={<Crown className="w-4 h-4" />} label="لوحة مالك الموقع والإحصاءات" active={page === 'admin-overview'} onClick={() => go('admin-overview')} />
                    {user?.is_site_owner === 1 && (
                      <>
                        <DrawerItem icon={<Palette className="w-4 h-4" />} label="قوالب وألوان الموقع (5×5)" active={page === 'admin-themes'} onClick={() => go('admin-themes')} />
                        <DrawerItem icon={<Headphones className="w-4 h-4" />} label="رسائل الإدارة (تواصل الأعضاء)" active={page === 'admin-support'} onClick={() => go('admin-support')} />
                        <DrawerItem icon={<Mic className="w-4 h-4" />} label="إدارة البث الصوتي المباشر" active={page === 'admin-broadcast'} onClick={() => go('admin-broadcast')} />
                      </>
                    )}
                    <DrawerItem icon={<LayoutTemplate className="w-4 h-4" />} label="محتوى وصور الرئيسية" active={page === 'admin-home-content'} onClick={() => go('admin-home-content')} />
                    <DrawerItem icon={<Shield className="w-4 h-4" />} label="إدارة المشرفين والرتب" active={page === 'admin-moderators'} onClick={() => go('admin-moderators')} />
                    <DrawerItem icon={<Users className="w-4 h-4" />} label="إدارة المستخدمين" active={page === 'admin-users'} onClick={() => go('admin-users')} />
                    <DrawerItem icon={<Compass className="w-4 h-4" />} label="إدارة الغرف" active={page === 'admin-rooms'} onClick={() => go('admin-rooms')} />
                  </>
                )}
                {hasRadioModAccess && (
                  <DrawerItem icon={<Radio className="w-4 h-4" />} label="إدارة الراديو" active={page === 'admin-radio'} onClick={() => go('admin-radio')} />
                )}
                {hasFullAdminPanel && (
                  <>
                    <DrawerItem icon={<Gift className="w-4 h-4" />} label="إدارة الهدايا والاشتراكات" active={page === 'admin-gifts'} onClick={() => go('admin-gifts')} />
                    <DrawerItem icon={<Award className="w-4 h-4" />} label="إدارة الأوسمة" active={page === 'admin-badges'} onClick={() => go('admin-badges')} />
                    <DrawerItem icon={<Star className="w-4 h-4" />} label="إدارة المستويات" active={page === 'admin-levels'} onClick={() => go('admin-levels')} />
                    <DrawerItem icon={<Sparkles className="w-4 h-4" />} label="إدارة مؤثرات الرسائل" active={page === 'admin-effects'} onClick={() => go('admin-effects')} />
                    <DrawerItem icon={<Trophy className="w-4 h-4" />} label="إدارة المسابقات" active={page === 'admin-competitions'} onClick={() => go('admin-competitions')} />
                    <DrawerItem icon={<ShoppingBag className="w-4 h-4" />} label="إدارة الإعلانات" active={page === 'admin-ads'} onClick={() => go('admin-ads')} />
                    <DrawerItem icon={<Bell className="w-4 h-4" />} label="التقارير وسجلات النظام" active={page === 'admin-logs'} onClick={() => go('admin-logs')} />
                  </>
                )}
              </DrawerGroup>
            )}

            <DrawerGroup title="السياسات والأحكام القانونية">
              <DrawerItem icon={<ShieldCheck className="w-4 h-4" />} label="سياسة الخصوصية" active={page === 'legal-privacy'} onClick={() => go('legal-privacy')} />
              <DrawerItem icon={<FileText className="w-4 h-4" />} label="شروط الاستخدام" active={page === 'legal-terms'} onClick={() => go('legal-terms')} />
              <DrawerItem icon={<Ban className="w-4 h-4" />} label="سياسة عدم رد الأموال" active={page === 'legal-refund'} onClick={() => go('legal-refund')} />
              <DrawerItem icon={<Scale className="w-4 h-4" />} label="إخلاء المسؤولية وبراءة الموقع" active={page === 'legal-disclaimer'} onClick={() => go('legal-disclaimer')} />
            </DrawerGroup>

            {user && (
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  logout();
                }}
                className="mt-auto flex items-center justify-center gap-2 py-2.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                تسجيل الخروج
              </button>
            )}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 w-full ${page === 'chat' ? 'min-h-0 flex flex-col overflow-hidden' : ''}`}>{children}</main>

      </div>

      <QuickPmBox />

      {/* Template 4: Desktop Floating Glass Bottom Dock (Hidden inside live chat) */}
      {layoutMode === 'floating-dock' && page !== 'chat' && (
        <nav
          aria-label="شريط التنقل السريع العائم"
          className="hidden lg:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-40 items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#14100C]/90 backdrop-blur-xl border border-[#D4AF37]/30 shadow-2xl"
        >
          {[
            { id: 'hero' as PageId, label: 'الرئيسية', icon: <Home className="w-4 h-4" /> },
            { id: 'rooms' as PageId, label: 'الغرف', icon: <Compass className="w-4 h-4" /> },
            { id: 'chat' as PageId, label: 'الدردشة', icon: <MessageSquare className="w-4 h-4" /> },
            { id: 'radio' as PageId, label: 'الراديو', icon: <Radio className="w-4 h-4" /> },
            { id: 'store' as PageId, label: 'المتجر', icon: <ShoppingBag className="w-4 h-4" /> },
            { id: 'competitions' as PageId, label: 'المسابقات', icon: <Sparkles className="w-4 h-4" /> },
            { id: 'leaderboards' as PageId, label: 'المتصدرون', icon: <Trophy className="w-4 h-4" /> },
          ].map((dockItem) => {
            const isAct = page === dockItem.id || (dockItem.id === 'store' && page === 'gifts');
            return (
              <button
                key={dockItem.id}
                onClick={() => go(dockItem.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  isAct
                    ? 'bg-[#D4AF37] text-[#0B0907] shadow-md'
                    : 'text-[#D9C3A3] hover:bg-white/10 hover:text-[#F5EFE6]'
                }`}
              >
                {dockItem.icon}
                <span>{dockItem.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Mobile Fixed Thumb-Zone Bottom Navigation (hidden inside live chat so the messages screen fills the mobile viewport) */}
      <nav
        className={`${
          page === 'chat' ? 'hidden' : 'lg:hidden'
        } fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#0F0C09]/95 backdrop-blur-md border-t border-[#D4AF37]/20 grid grid-cols-5 items-center px-1`}
      >
        <MobileTab icon={<Home className="w-5 h-5" />} label="الرئيسية" active={page === 'hero'} onClick={() => go('hero')} />
        <MobileTab icon={<Compass className="w-5 h-5" />} label="الغرف" active={page === 'rooms'} onClick={() => go('rooms')} />
        <MobileTab icon={<MessageSquare className="w-5 h-5" />} label="الدردشة" active={page === 'chat'} onClick={() => go('chat')} />
        <MobileTab icon={<Radio className="w-5 h-5" />} label="الراديو" active={page === 'radio'} onClick={() => go('radio')} />
        <MobileTab icon={<ShoppingBag className="w-5 h-5" />} label="المتجر" active={page === 'store'} onClick={() => go('store')} />
      </nav>
    </div>
  );
}

function DrawerGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[11px] font-semibold text-[#B87333] px-2 mb-1">{title}</p>
      {children}
    </div>
  );
}

function DrawerItem({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors text-right ${
        active ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30' : 'text-[#D9C3A3] hover:bg-white/5 hover:text-[#F5EFE6]'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function MobileTab({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium transition-colors ${
        active ? 'text-[#D4AF37]' : 'text-[#D9C3A3]/75'
      }`}
    >
      {icon}
      <span className="mt-0.5 truncate">{label}</span>
    </button>
  );
}
