import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  LogIn,
  MessageSquare,
  Radio,
  ShoppingBag,
  Trophy,
  UserPlus,
  Megaphone,
  ExternalLink,
  CalendarHeart,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';

import type { SeasonalOccasionStoreItem } from '../types/kheimtna';
import { HeroAnimatedScene, resolveHeroArtType } from './HeroAnimatedScenes';

export function HeroSection() {
  const { navigate, user, onlineCount, homeContent, openQuickOwnerContact, activeTemplate } = useApp();
  const [sceneIdx, setSceneIdx] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [homeAds, setHomeAds] = useState<Array<{ id: number; title: string; body: string; image_url?: string; link_url: string }>>([]);
  const [adIdx, setAdIdx] = useState(0);
  const [brokenAdIds, setBrokenAdIds] = useState<Record<number, boolean>>({});
  const [occasions, setOccasions] = useState<SeasonalOccasionStoreItem[]>([]);

  const layoutMode = activeTemplate.layoutMode;
  const slides = homeContent.slides && homeContent.slides.length > 0 ? homeContent.slides : [];
  const safeIdx = slides.length > 0 ? sceneIdx % slides.length : 0;

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    if (homeAds.length <= 1) return;
    const t = setInterval(() => setAdIdx((p) => (p + 1) % homeAds.length), 7000);
    return () => clearInterval(t);
  }, [homeAds.length]);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    apiFetch<{ ads: Array<{ id: number; title: string; body: string; image_url?: string; link_url: string }> }>('/api/ads/active?placement=home')
      .then((d) => setHomeAds(d.ads || []))
      .catch(() => {});
    apiFetch<{ activeOccasions: SeasonalOccasionStoreItem[] }>('/api/store/seasonal')
      .then((d) => setOccasions(d.activeOccasions || []))
      .catch(() => {});
  }, []);

  const current = slides[safeIdx] || { id: 1, title: homeContent.site_name, phrase: homeContent.site_slogan };

  const categoryTiles: Array<{ id: string; page: 'rooms' | 'radio' | 'store' | 'leaderboards' | 'competitions' | 'badges' | 'levels' | 'tasks'; title: string; sub: string; icon: React.ReactNode }> = [
    {
      id: 'rooms',
      page: 'rooms',
      title: 'الغرف والمجالس',
      sub: '27 غرفة عربية',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <path d="M16 4L3 26H29L16 4Z" fill="#D4AF37" fillOpacity="0.25" stroke="#FDE047" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M11 26L16 14L21 26" fill="#F59E0B" fillOpacity="0.35" stroke="#D4AF37" strokeWidth="1.4" />
          <circle cx="16" cy="22" r="2" fill="#FEF08A" />
        </svg>
      ),
    },
    {
      id: 'radio',
      page: 'radio',
      title: 'الراديو',
      sub: 'بث متزامن',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <rect x="4" y="10" width="24" height="16" rx="4" fill="#92400E" fillOpacity="0.45" stroke="#F59E0B" strokeWidth="1.8" />
          <line x1="9" y1="10" x2="21" y2="4" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="11" cy="18" r="3.5" fill="#FDE047" fillOpacity="0.35" stroke="#D4AF37" strokeWidth="1.4" />
          <path d="M18 15H24M18 18H24M18 21H22" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      id: 'store',
      page: 'store',
      title: 'المتجر',
      sub: '70+ هدية وباقات',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <rect x="5" y="12" width="22" height="15" rx="3" fill="#D4AF37" fillOpacity="0.22" stroke="#FDE047" strokeWidth="1.8" />
          <path d="M11 12V9A5 5 0 0 1 21 9V12" stroke="#D4AF37" strokeWidth="1.8" fill="none" />
          <circle cx="16" cy="19.5" r="2.5" fill="#FDE047" />
        </svg>
      ),
    },
    {
      id: 'leaderboards',
      page: 'leaderboards',
      title: 'المتصدرون',
      sub: 'أبرز الأعضاء',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <path d="M9 6H23V13A7 7 0 0 1 9 13V6Z" fill="#F59E0B" fillOpacity="0.3" stroke="#FDE047" strokeWidth="1.8" />
          <path d="M9 8H5V11A3 3 0 0 0 9 13M23 8H27V11A3 3 0 0 1 23 13" stroke="#D4AF37" strokeWidth="1.5" fill="none" />
          <path d="M16 20V25M11 26H21" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      id: 'competitions',
      page: 'competitions',
      title: 'المسابقات',
      sub: 'جوائز يومية',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <path d="M6 22L8 9L14 15L16 6L18 15L24 9L26 22H6Z" fill="#FDE047" fillOpacity="0.32" stroke="#FDE047" strokeWidth="1.7" strokeLinejoin="round" />
          <rect x="7" y="23" width="18" height="3.5" rx="1.5" fill="#D4AF37" />
        </svg>
      ),
    },
    {
      id: 'badges',
      page: 'badges',
      title: 'الأوسمة',
      sub: '80+ وسام',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <circle cx="16" cy="12" r="7" fill="#38BDF8" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M12 18L10 28L16 24.5L22 28L20 18" fill="#D4AF37" fillOpacity="0.35" stroke="#D4AF37" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="16" cy="12" r="2.5" fill="#E0F2FE" />
        </svg>
      ),
    },
    {
      id: 'levels',
      page: 'levels',
      title: 'المستويات',
      sub: '7 مراحل نجوم',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <polygon points="16,3 19.7,11 28.5,12 22,18 23.7,26.8 16,22.5 8.3,26.8 10,18 3.5,12 12.3,11" fill="#FACC15" fillOpacity="0.35" stroke="#FDE047" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      id: 'tasks',
      page: 'tasks',
      title: 'المهام',
      sub: 'نقاط وعملات',
      icon: (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <rect x="6" y="5" width="20" height="22" rx="4" fill="#10B981" fillOpacity="0.2" stroke="#34D399" strokeWidth="1.8" />
          <path d="M11 14L14.5 17.5L21.5 10.5" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <line x1="11" y1="22" x2="21" y2="22" stroke="#A7F3D0" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
    },
  ];

  const renderSlidesBackdrop = (useParallax = true) =>
    slides.map((scene, idx) => {
      const active = idx === safeIdx;
      const isCustomUploadedImg =
        typeof scene.image === 'string' &&
        scene.image.trim().length > 0 &&
        !scene.image.includes('/src/assets/images/hero_') &&
        !scene.image.includes('/src/assets/images/cartoon_');

      return (
        <div
          key={scene.id || idx}
          className={`absolute inset-0 transition-opacity duration-1000 ${active ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}
          style={{
            transform: useParallax
              ? `translate3d(0, ${Math.min(40, scrollY * 0.14)}px, 0) scale(${active ? 1.04 : 1})`
              : `scale(${active ? 1.03 : 1})`,
            transition: 'opacity 1s ease, transform 6.5s ease-out',
          }}
        >
          {isCustomUploadedImg ? (
            <img
              src={scene.image}
              alt={scene.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <HeroAnimatedScene
              artType={resolveHeroArtType(scene.artType, idx)}
              reducedMotion={Boolean(user?.profile?.reduce_motion)}
            />
          )}
        </div>
      );
    });

  const renderPrimaryCtas = (centered = false) => (
    <div className={`flex flex-wrap items-center gap-2.5 sm:gap-3 ${centered ? 'justify-center' : ''}`}>
      <button
        onClick={() => navigate('chat')}
        className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs sm:text-sm font-bold hover:opacity-95 transition-opacity shadow-lg whitespace-nowrap"
      >
        <MessageSquare className="w-4 h-4" />
        {homeContent.primary_cta}
      </button>

      {!user ? (
        <>
          <button
            onClick={() => navigate('login')}
            className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-black/50 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-semibold hover:border-[#D4AF37] transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 text-[#FDE047]" />
            {homeContent.login_cta}
          </button>
          <button
            onClick={() => navigate('register')}
            className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-black/50 backdrop-blur-md border border-white/20 text-slate-100 text-xs sm:text-sm font-semibold hover:border-[#D4AF37] transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 text-[#FDE047]" />
            {homeContent.register_cta}
          </button>
        </>
      ) : (
        <button
          onClick={() => navigate('rooms')}
          className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-black/50 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-semibold hover:border-[#D4AF37] transition-colors whitespace-nowrap"
        >
          <Compass className="w-4 h-4 text-[#FDE047]" />
          {homeContent.rooms_cta}
        </button>
      )}
    </div>
  );

  const renderCarouselDotsAndArrows = (compact = false) => (
    <div className={`flex items-center justify-between gap-4 ${compact ? 'mt-3' : 'mt-6'}`}>
      <div className="flex items-center gap-1.5 overflow-x-auto py-1">
        {slides.map((s, idx) => (
          <button
            key={s.id || idx}
            onClick={() => setSceneIdx(idx)}
            aria-label={`المشهد ${idx + 1}: ${s.title}`}
            className={`h-2 rounded-full transition-all ${
              idx === safeIdx ? 'w-8 bg-[#E5B84B]' : 'w-2.5 bg-white/40 hover:bg-white/70'
            }`}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => setSceneIdx((prev) => (prev - 1 + slides.length) % Math.max(1, slides.length))}
          className="min-h-[36px] min-w-[36px] rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:border-[#E5B84B]"
          aria-label="المشهد السابق"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => setSceneIdx((prev) => (prev + 1) % Math.max(1, slides.length))}
          className="min-h-[36px] min-w-[36px] rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:border-[#E5B84B]"
          aria-label="المشهد التالي"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const renderSeasonalBanner = () =>
    occasions.length > 0 ? (
      <div className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-l from-[#D4AF37]/15 via-[#18120C] to-[#120E0A] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center text-xl shrink-0">
            <span>{occasions[0].icon || '🎉'}</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#D4AF37] flex items-center gap-1.5">
              <CalendarHeart className="w-3.5 h-3.5" />
              <span>{occasions[0].title_ar}</span>
            </p>
            <p className="text-xs text-[#D9C3A3] truncate">{occasions[0].subtitle_ar}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('store')}
          className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-105 transition shrink-0 whitespace-nowrap"
        >
          تصفح عروض الموسم والأعلام
        </button>
      </div>
    ) : null;

  const renderFeaturedAd = () => (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-display text-base sm:text-lg font-bold text-[#F5EFE6] flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#D4AF37]" />
          <span>المساحة الإعلانية المميزة</span>
        </h2>
        <button
          type="button"
          onClick={() =>
            openQuickOwnerContact(
              'طلب حجز مساحة إعلانية',
              'مرحباً شيخ الخيمه، أرغب في حجز مساحة إعلانية على الصفحة الرئيسية لمنصة خيمتنا.'
            )
          }
          className="text-xs font-bold text-[#D4AF37] hover:underline flex items-center gap-1"
        >
          <span>أعلن معنا</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {homeAds.length > 0 ? (
        (() => {
          const activeAd = homeAds[adIdx % homeAds.length];
          const hasImg = Boolean(activeAd.image_url && !brokenAdIds[activeAd.id]);
          return (
            <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-l from-[#21170E] via-[#15100B] to-[#0E0B08] shadow-lg">
              <div className="grid grid-cols-1 md:grid-cols-12 items-center">
                {hasImg && (
                  <div className="md:col-span-5 h-44 sm:h-52 overflow-hidden">
                    <img
                      src={activeAd.image_url}
                      alt={activeAd.title}
                      onError={() => setBrokenAdIds((p) => ({ ...p, [activeAd.id]: true }))}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
                <div className={`${hasImg ? 'md:col-span-7' : 'md:col-span-12'} p-5 sm:p-7 flex flex-col gap-2.5`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[#D4AF37] tracking-wide">إعلان رسمي مميز</span>
                    {homeAds.length > 1 && (
                      <div className="flex items-center gap-1">
                        {homeAds.map((a, i) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setAdIdx(i)}
                            aria-label={`إعلان ${i + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              i === adIdx % homeAds.length ? 'w-5 bg-[#D4AF37]' : 'w-1.5 bg-white/30'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <h3 className="font-display text-lg sm:text-2xl font-bold text-[#F5EFE6]">{activeAd.title}</h3>
                  <p className="text-xs sm:text-sm text-[#D9C3A3] leading-relaxed">{activeAd.body}</p>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1">
                    {activeAd.link_url && /^https?:\/\//i.test(activeAd.link_url) ? (
                      <a
                        href={activeAd.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => apiFetch(`/api/ads/${activeAd.id}/click`, { method: 'POST' }).catch(() => {})}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-105 transition"
                      >
                        <span>زيارة الإعلان</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          apiFetch(`/api/ads/${activeAd.id}/click`, { method: 'POST' }).catch(() => {});
                          openQuickOwnerContact(
                            `استفسار حول إعلان: ${activeAd.title}`,
                            `مرحباً شيخ الخيمه، أستفسر بخصوص الإعلان "${activeAd.title}".`
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-105 transition"
                      >
                        <span>تواصل بخصوص العرض</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openQuickOwnerContact(
                          'طلب حجز مساحة إعلانية',
                          'مرحباً شيخ الخيمه، أرغب في حجز مساحة إعلانية على الصفحة الرئيسية لمنصة خيمتنا.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D4AF37]/35 text-[#F5EFE6] text-xs font-bold hover:border-[#D4AF37] transition"
                    >
                      <Megaphone className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>احجز إعلانك هنا</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D4AF37]/40 bg-[#14100C] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#F5EFE6]">
              مساحتك الإعلانية أمام جميع زوار ومجالس خيمتنا
            </h3>
            <p className="text-xs text-[#D9C3A3] mt-1">
              اعرض مشروعك أو متجرك أو مسابقتك بشكل بارز على الصفحة الرئيسية عبر التواصل المباشر مع الإدارة.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openQuickOwnerContact(
                'طلب حجز مساحة إعلانية',
                'مرحباً شيخ الخيمه، أرغب في حجز مساحة إعلانية على الصفحة الرئيسية لمنصة خيمتنا.'
              )
            }
            className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-105 transition shrink-0 whitespace-nowrap"
          >
            أعلن معنا الآن
          </button>
        </div>
      )}
    </div>
  );

  const renderLegalFooter = () => (
    <footer className="border-t border-[#D4AF37]/15 py-6 px-4 sm:px-8 text-center text-xs text-[#D9C3A3]/80 space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
        <button type="button" onClick={() => navigate('legal-privacy')} className="hover:text-[#D4AF37] transition">
          سياسة الخصوصية
        </button>
        <button type="button" onClick={() => navigate('legal-terms')} className="hover:text-[#D4AF37] transition">
          شروط الاستخدام
        </button>
        <button type="button" onClick={() => navigate('legal-refund')} className="hover:text-[#D4AF37] transition">
          سياسة عدم رد الأموال
        </button>
        <button type="button" onClick={() => navigate('legal-disclaimer')} className="hover:text-[#D4AF37] transition">
          إخلاء المسؤولية وبراءة الموقع
        </button>
      </div>
      <p className="text-[#D9C3A3]/60">{homeContent.footer_text}</p>
    </footer>
  );

  return (
    <div className="w-full">
      {/* LAYOUT 1: Classic Panoramic Banner + 8-col Category Strip */}
      {layoutMode === 'classic-top' && (
        <>
          <section className="relative w-full h-[460px] sm:h-[560px] lg:h-[640px] overflow-hidden border-b border-[#D4AF37]/20">
            {renderSlidesBackdrop(true)}
            <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#080B12] via-[#080B12]/60 to-black/25" />
            <div className="relative z-30 max-w-7xl mx-auto h-full px-4 sm:px-8 flex flex-col justify-end pb-8 sm:pb-12">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 mb-2.5 tabular-nums">
                  <span>{homeContent.site_slogan}</span>
                  <span aria-hidden="true">·</span>
                  <span>{onlineCount} متواجد الآن</span>
                </div>
                <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight mb-3 [text-wrap:balance] drop-shadow-md">
                  {current.phrase}
                </h1>
                <p className="text-xs sm:text-base text-slate-200/95 max-w-2xl leading-relaxed mb-6">
                  {homeContent.hero_description}
                </p>
                {renderPrimaryCtas(false)}
              </div>
              {renderCarouselDotsAndArrows(false)}
            </div>
          </section>

          <section className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5EFE6]">{homeContent.sections_heading}</h2>
                <div className="sadu-divider w-24 sm:w-48" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {categoryTiles.map((tile) => (
                  <CompactCategoryTile
                    key={tile.id}
                    icon={tile.icon}
                    title={tile.title}
                    sub={tile.sub}
                    onClick={() => navigate(tile.page)}
                  />
                ))}
              </div>
            </div>
            {renderSeasonalBanner()}
            {renderFeaturedAd()}
          </section>
        </>
      )}

      {/* LAYOUT 2: Command Sidebar Split Cockpit + 4-Col Bento Tiles */}
      {layoutMode === 'sidebar-rail' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-[#D9C3A3] mb-3 tabular-nums">
                  <span className="font-bold text-[#D4AF37]">{homeContent.site_slogan}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    {onlineCount} متصل الآن
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#F5EFE6] leading-snug mb-3">
                  {current.phrase}
                </h1>
                <p className="text-xs sm:text-sm text-[#D9C3A3] leading-relaxed mb-5">
                  {homeContent.hero_description}
                </p>
                {renderPrimaryCtas(false)}
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-[#D4AF37]/15">
                <div className="p-3 rounded-xl bg-[#1A140F] border border-white/10">
                  <p className="text-lg sm:text-xl font-bold text-[#D4AF37] font-mono-nums">27+</p>
                  <p className="text-[11px] text-[#D9C3A3]">مجلس وغرفة</p>
                </div>
                <div className="p-3 rounded-xl bg-[#1A140F] border border-white/10">
                  <p className="text-lg sm:text-xl font-bold text-emerald-400 font-mono-nums">24/7</p>
                  <p className="text-[11px] text-[#D9C3A3]">إذاعة وبث حي</p>
                </div>
                <div className="p-3 rounded-xl bg-[#1A140F] border border-white/10">
                  <p className="text-lg sm:text-xl font-bold text-sky-400 font-mono-nums">80+</p>
                  <p className="text-[11px] text-[#D9C3A3]">وسام ومكافأة</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-[#D4AF37]/25">
              {renderSlidesBackdrop(false)}
              <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="relative z-30 h-full p-4 flex flex-col justify-end">
                <p className="text-xs font-bold text-[#D4AF37]">{current.title}</p>
                {renderCarouselDotsAndArrows(true)}
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between gap-4 mb-3.5">
              <h2 className="font-display text-lg font-bold text-[#F5EFE6]">{homeContent.sections_heading}</h2>
              <div className="sadu-divider flex-1 max-w-xs" />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {categoryTiles.map((tile) => (
                <button
                  key={tile.id}
                  onClick={() => navigate(tile.page)}
                  className="text-right p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 hover:border-[#D4AF37] transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#F5EFE6] group-hover:text-[#D4AF37] truncate">{tile.title}</h3>
                    <p className="text-xs text-[#D9C3A3] mt-0.5 truncate">{tile.sub}</p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/25 flex items-center justify-center shrink-0">
                    {tile.icon}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {renderSeasonalBanner()}
          {renderFeaturedAd()}
        </div>
      )}

      {/* LAYOUT 3: Editorial 50/50 Split Hero + Asymmetric Bento Showcase */}
      {layoutMode === 'editorial-split' && (
        <>
          <section className="border-b border-[#D4AF37]/20 bg-[#14100C]">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2">
              <div className="p-6 sm:p-10 lg:p-14 flex flex-col justify-center gap-5 border-b lg:border-b-0 lg:border-l border-[#D4AF37]/20">
                <div className="flex items-center gap-3 text-xs text-[#D4AF37] font-bold tracking-wide">
                  <span>{homeContent.site_slogan}</span>
                  <span aria-hidden="true">—</span>
                  <span className="tabular-nums text-[#D9C3A3]">{onlineCount} متصل الآن</span>
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5EFE6] leading-tight">
                  {current.phrase}
                </h1>
                <p className="text-xs sm:text-sm text-[#D9C3A3] leading-relaxed">
                  {homeContent.hero_description}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 py-3 border-t border-b border-[#D4AF37]/15 text-[11px]">
                  <div className="text-[#D9C3A3]">
                    <span className="font-mono-nums font-bold text-[#D4AF37] ml-1">01</span>
                    مجالس عربية تفاعلية
                  </div>
                  <div className="text-[#D9C3A3]">
                    <span className="font-mono-nums font-bold text-[#D4AF37] ml-1">02</span>
                    بث إذاعي وصوتي مباشر
                  </div>
                  <div className="text-[#D9C3A3]">
                    <span className="font-mono-nums font-bold text-[#D4AF37] ml-1">03</span>
                    متجر هدايا ومسابقات
                  </div>
                </div>
                {renderPrimaryCtas(false)}
              </div>

              <div className="relative min-h-[320px] sm:min-h-[420px] lg:min-h-[520px] overflow-hidden">
                {renderSlidesBackdrop(false)}
                <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                <div className="relative z-30 h-full p-5 sm:p-8 flex flex-col justify-end">
                  <span className="text-xs font-bold text-[#D4AF37] mb-1">{current.title}</span>
                  {renderCarouselDotsAndArrows(true)}
                </div>
              </div>
            </div>
          </section>

          <section className="max-w-7xl mx-auto px-4 sm:px-8 py-7 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-display text-xl font-bold text-[#F5EFE6]">{homeContent.sections_heading}</h2>
                <div className="sadu-divider w-36 sm:w-64" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {categoryTiles.map((tile, i) => (
                  <button
                    key={tile.id}
                    onClick={() => navigate(tile.page)}
                    className={`text-right p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 hover:border-[#D4AF37] transition-all flex items-center justify-between gap-3 ${
                      i < 2 ? 'sm:col-span-2 bg-gradient-to-l from-[#1A140F] to-[#14100C]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                        {tile.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#F5EFE6] truncate">{tile.title}</h3>
                        <p className="text-xs text-[#D9C3A3] truncate">{tile.sub}</p>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
            {renderSeasonalBanner()}
            {renderFeaturedAd()}
          </section>
        </>
      )}

      {/* LAYOUT 4: Floating Dock Framed Centerpiece + Quick Launch Bar */}
      {layoutMode === 'floating-dock' && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-8 space-y-7">
          <section className="relative h-[400px] sm:h-[470px] rounded-3xl overflow-hidden border border-[#D4AF37]/30 shadow-2xl">
            {renderSlidesBackdrop(false)}
            <div className="absolute inset-0 z-20 bg-radial from-black/55 via-black/70 to-black/85" />
            <div className="relative z-30 h-full px-5 sm:px-10 flex flex-col items-center justify-center text-center">
              <div className="inline-flex items-center gap-2 text-xs text-slate-200 mb-3 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{onlineCount} عضو متصل الآن</span>
                <span aria-hidden="true">·</span>
                <span>{homeContent.site_slogan}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white max-w-3xl leading-tight mb-3 drop-shadow">
                {current.phrase}
              </h1>
              <p className="text-xs sm:text-base text-slate-200 max-w-2xl leading-relaxed mb-6">
                {homeContent.hero_description}
              </p>
              {renderPrimaryCtas(true)}
            </div>
          </section>

          <div className="-mt-12 relative z-30 mx-auto max-w-4xl px-2">
            <div className="rounded-2xl bg-[#14100C]/90 backdrop-blur-xl border border-[#D4AF37]/30 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 shadow-2xl">
              <button
                onClick={() => navigate('chat')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" />
                دخول الدردشة
              </button>
              <button
                onClick={() => navigate('rooms')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[#F5EFE6] hover:border-[#D4AF37] text-xs font-bold whitespace-nowrap"
              >
                <Compass className="w-4 h-4 text-[#D4AF37]" />
                دليل الغرف
              </button>
              <button
                onClick={() => navigate('radio')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[#F5EFE6] hover:border-[#D4AF37] text-xs font-bold whitespace-nowrap"
              >
                <Radio className="w-4 h-4 text-[#D4AF37]" />
                بث الإذاعة
              </button>
              <button
                onClick={() => navigate('store')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[#F5EFE6] hover:border-[#D4AF37] text-xs font-bold whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
                المتجر والهدايا
              </button>
            </div>
          </div>

          <section className="space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-display text-lg font-bold text-[#F5EFE6]">{homeContent.sections_heading}</h2>
                <div className="sadu-divider w-24 sm:w-48" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {categoryTiles.map((tile) => (
                  <button
                    key={tile.id}
                    onClick={() => navigate(tile.page)}
                    className="text-right p-4 rounded-2xl bg-[#14100C]/85 border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all flex items-center gap-3.5"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                      {tile.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#F5EFE6] truncate">{tile.title}</h3>
                      <p className="text-xs text-[#D9C3A3] mt-0.5 truncate">{tile.sub}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            {renderSeasonalBanner()}
            {renderFeaturedAd()}
          </section>
        </div>
      )}

      {/* LAYOUT 5: Diwaniya Focus Action Portal Above the Fold */}
      {layoutMode === 'diwaniya-stream' && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 relative min-h-[340px] sm:min-h-[410px] rounded-2xl overflow-hidden border border-[#D4AF37]/30">
              {renderSlidesBackdrop(false)}
              <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/90 via-black/50 to-black/25" />
              <div className="relative z-30 h-full p-5 sm:p-7 flex flex-col justify-end">
                <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-bold mb-2 tabular-nums">
                  <span>{homeContent.site_slogan}</span>
                  <span aria-hidden="true">·</span>
                  <span>{onlineCount} متواجد الآن</span>
                </div>
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight mb-2">
                  {current.phrase}
                </h1>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-4">
                  {homeContent.hero_description}
                </p>
                {renderPrimaryCtas(false)}
                {renderCarouselDotsAndArrows(true)}
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-2.5">
                  <h2 className="text-sm font-bold text-[#F5EFE6]">بوابة الوصول الفوري</h2>
                  <span className="text-xs font-mono-nums font-bold text-[#D4AF37]">{onlineCount} متصل</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label: 'دخول الغرف', sub: '27 غرفة', icon: <Compass className="w-4 h-4 text-[#D4AF37]" />, page: 'rooms' as const },
                    { label: 'بث الإذاعة', sub: 'موسيقى حية', icon: <Radio className="w-4 h-4 text-emerald-400" />, page: 'radio' as const },
                    { label: 'المتجر الملكي', sub: '70+ هدية', icon: <ShoppingBag className="w-4 h-4 text-sky-400" />, page: 'store' as const },
                    { label: 'المسابقات', sub: 'جوائز يومية', icon: <Trophy className="w-4 h-4 text-amber-400" />, page: 'competitions' as const },
                  ].map((qa) => (
                    <button
                      key={qa.page}
                      onClick={() => navigate(qa.page)}
                      className="p-3 rounded-xl bg-[#1A140F] border border-[#D4AF37]/20 hover:border-[#D4AF37] text-right flex flex-col gap-1 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        {qa.icon}
                        <ChevronLeft className="w-3.5 h-3.5 text-[#D9C3A3]/60" />
                      </div>
                      <span className="text-xs font-bold text-[#F5EFE6] mt-1">{qa.label}</span>
                      <span className="text-[10px] text-[#D9C3A3]">{qa.sub}</span>
                    </button>
                  ))}
                </div>
                {occasions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate('store')}
                    className="w-full p-2.5 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 flex items-center justify-between gap-2 text-right hover:bg-[#D4AF37]/20 transition-colors"
                  >
                    <span className="text-xs font-bold text-[#D4AF37] truncate">
                      {occasions[0].icon} {occasions[0].title_ar}
                    </span>
                    <span className="text-[11px] font-bold text-[#F5EFE6] shrink-0">عرض الموسم</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#D4AF37]">المساحة الإعلانية</p>
                  <p className="text-xs font-bold text-[#F5EFE6] truncate">
                    {homeAds.length > 0 ? homeAds[adIdx % homeAds.length].title : 'احجز إعلانك الآن على الرئيسية'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openQuickOwnerContact(
                      'طلب حجز مساحة إعلانية',
                      'مرحباً شيخ الخيمه، أرغب في حجز مساحة إعلانية على الصفحة الرئيسية لمنصة خيمتنا.'
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  أعلن معنا
                </button>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#F5EFE6]">{homeContent.sections_heading}</h2>
                <div className="sadu-divider flex-1 max-w-sm" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {categoryTiles.map((tile) => (
                  <CompactCategoryTile
                    key={tile.id}
                    icon={tile.icon}
                    title={tile.title}
                    sub={tile.sub}
                    onClick={() => navigate(tile.page)}
                  />
                ))}
              </div>
            </div>
            {renderFeaturedAd()}
          </section>
        </div>
      )}

      {renderLegalFooter()}
    </div>
  );
}

function CompactCategoryTile({
  icon,
  title,
  sub,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-right p-2.5 rounded-xl bg-[#14100C] border border-[#D4AF37]/15 hover:border-[#D4AF37]/55 transition-all flex items-center gap-2.5 group"
    >
      <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/20 transition-colors">
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="text-xs font-bold text-[#F5EFE6] truncate">{title}</h3>
        <p className="text-[10px] text-[#D9C3A3]/80 truncate">{sub}</p>
      </div>
    </button>
  );
}
