import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, CheckSquare, RotateCcw, Sparkles, Square, Volume2, VolumeX, Zap } from 'lucide-react';
import { BedouinTentInterior, DesertJourneyScene, DesertParticlesCanvas } from './WelcomePortalScenes';
import { welcomeSoundEngine, type WelcomeStage } from '../utils/welcomeAudio';

const WELCOME_SKIP_KEY = 'kheimtna_welcome_skip';

function detectInitialLightweight(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
      deviceMemory?: number;
    };
    if (nav.connection?.saveData) return true;
    if (nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g') return true;
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
    if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2) return true;
  } catch {
    // ignore capability probe errors
  }
  return false;
}

function getStageFromProgress(p: number): { stage: WelcomeStage; label: string } {
  if (p < 0.13) return { stage: 'desert', label: 'صحراء الأردن وقت الغروب' };
  if (p < 0.57) return { stage: 'approach', label: 'الرحلة عبر الكثبان نحو الخيمة' };
  if (p < 0.64) return { stage: 'arrival', label: 'الوصول إلى بيت الشعر' };
  if (p < 0.75) return { stage: 'dismount', label: 'النزول والتوجّه لمدخل الخيمة' };
  if (p < 0.85) return { stage: 'curtain', label: 'فتح ستارة الخيمة والدخول' };
  if (p < 0.92) return { stage: 'interior', label: 'أجواء المجلس البدوي الدافئ' };
  return { stage: 'welcome', label: 'أهلاً وسهلاً بكم في خيمتنا' };
}

export interface WelcomePortalProps {
  /** True once the main KHEIMTNA app bundle & readiness probe have completed */
  mainAppReady: boolean;
  /** Called to transition cleanly into the official site */
  onEnterMainSite: () => void;
}

export function WelcomePortal({ mainAppReady, onEnterMainSite }: WelcomePortalProps) {
  const [lightweight, setLightweight] = useState<boolean>(() => detectInitialLightweight());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [autoEnterEnabled, setAutoEnterEnabled] = useState<boolean>(false);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);
  const [dontRepeatNextTime, setDontRepeatNextTime] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WELCOME_SKIP_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [exiting, setExiting] = useState<boolean>(false);
  const [waitingReadyEnter, setWaitingReadyEnter] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const durationMs = lightweight ? 7000 : 14500;

  const { stage, label: stageLabel } = useMemo(() => getStageFromProgress(progress), [progress]);
  const isFinished = progress >= 0.995;
  const inInterior = progress >= 0.84;

  // Persist user's optional "don't repeat on future visits" choice
  const toggleDontRepeat = () => {
    const next = !dontRepeatNextTime;
    setDontRepeatNextTime(next);
    try {
      if (next) localStorage.setItem(WELCOME_SKIP_KEY, '1');
      else localStorage.removeItem(WELCOME_SKIP_KEY);
    } catch {
      // ignore storage failure
    }
  };

  // Drive smooth cinematic timeline
  useEffect(() => {
    startTimeRef.current = null;
    welcomeSoundEngine.resetCurtainFlag();

    const step = (ts: number) => {
      if (startTimeRef.current === null) startTimeRef.current = ts;
      const elapsed = ts - startTimeRef.current;
      const p = Math.min(1, elapsed / durationMs);
      setProgress(p);
      setElapsedSec(elapsed / 1000);
      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [durationMs]);

  // Synchronize Web Audio cues to current cinematic stage
  useEffect(() => {
    welcomeSoundEngine.setStage(stage);
  }, [stage]);

  // Stop audio gracefully on exit/unmount
  useEffect(() => {
    return () => {
      welcomeSoundEngine.disable();
    };
  }, []);

  const toggleSound = () => {
    if (soundEnabled) {
      welcomeSoundEngine.disable();
      setSoundEnabled(false);
    } else {
      welcomeSoundEngine.enable();
      welcomeSoundEngine.setStage(stage);
      setSoundEnabled(true);
    }
  };

  const triggerCleanEnter = useCallback(() => {
    if (exiting) return;
    if (!mainAppReady) {
      setWaitingReadyEnter(true);
      return;
    }
    setExiting(true);
    welcomeSoundEngine.disable();
    window.setTimeout(() => {
      onEnterMainSite();
    }, 520);
  }, [exiting, mainAppReady, onEnterMainSite]);

  // Complete queued enter as soon as main site finishes preloading
  useEffect(() => {
    if (waitingReadyEnter && mainAppReady && !exiting) {
      setWaitingReadyEnter(false);
      triggerCleanEnter();
    }
  }, [waitingReadyEnter, mainAppReady, exiting, triggerCleanEnter]);

  // Optional auto-enter countdown after scene ends & main app is confirmed ready
  useEffect(() => {
    if (!autoEnterEnabled || !isFinished || !mainAppReady || exiting) {
      setAutoCountdown(null);
      return;
    }
    setAutoCountdown(3);
    const interval = window.setInterval(() => {
      setAutoCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(interval);
          triggerCleanEnter();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [autoEnterEnabled, isFinished, mainAppReady, exiting, triggerCleanEnter]);

  const replayScene = () => {
    setAutoCountdown(null);
    setProgress(0);
    setElapsedSec(0);
    startTimeRef.current = null;
    welcomeSoundEngine.resetCurtainFlag();
  };

  return (
    <div
      dir="rtl"
      className="relative w-full h-[100dvh] overflow-hidden bg-[#120905] text-[#F5EFE6] select-none"
    >
      {/* Animated Exterior Sunset Desert & Camels Scene */}
      <DesertJourneyScene progress={progress} elapsedSec={elapsedSec} lightweight={lightweight} />

      {/* Warm Illuminated Bedouin Tent Interior */}
      <BedouinTentInterior visible={inInterior} elapsedSec={elapsedSec} />

      {/* Real-time Drifting Sand / Rising Golden Embers Particle Canvas */}
      <DesertParticlesCanvas mode={inInterior ? 'interior' : 'exterior'} lightweight={lightweight} />

      {/* Cinematic Widescreen Letterbox / Vignette Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, transparent 38%, rgba(9, 5, 3, 0.56) 100%)',
        }}
      />

      {/* Top Cinema Control Bar (Mobile-safe, single-line controls) */}
      <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-6 pt-3 sm:pt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={toggleSound}
            className={`min-h-[42px] px-3 sm:px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              soundEnabled
                ? 'bg-[#D4AF37] text-[#0B0907] border-[#FDE047]'
                : 'bg-[#140D08]/80 text-[#F5EFE6] border-[#D4AF37]/35 hover:border-[#D4AF37]'
            }`}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت التراثي'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 shrink-0" /> : <VolumeX className="w-4 h-4 shrink-0 text-[#D4AF37]" />}
            <span>{soundEnabled ? 'الصوت مفعّل' : 'تفعيل الصوت'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLightweight((v) => !v)}
            className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lightweight
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-[#140D08]/75 border-[#D4AF37]/25 text-[#D9C3A3] hover:text-[#F5EFE6]'
            }`}
            title="تبديل بين الجودة الكاملة والنسخة الخفيفة للأجهزة الضعيفة"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{lightweight ? 'النسخة الخفيفة' : 'وضع خفيف'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={triggerCleanEnter}
          className="min-h-[42px] px-3.5 sm:px-5 rounded-xl bg-[#140D08]/82 hover:bg-[#1E140C] border border-[#D4AF37]/40 text-xs sm:text-sm font-bold text-[#FDE047] inline-flex items-center gap-1.5 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{waitingReadyEnter ? 'جاري التحميل...' : 'تخطي المقدمة'}</span>
          <ArrowLeft className="w-4 h-4 shrink-0" />
        </button>
      </header>

      {/* Center KHEIMTNA Welcome Revelation Inside the Tent */}
      <AnimatePresence>
        {progress >= 0.89 && (
          <motion.section
            initial={{ opacity: 0, y: 22, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-30 flex items-center justify-center px-4 sm:px-6 pointer-events-none"
          >
            <div className="pointer-events-auto max-w-xl w-full text-center flex flex-col items-center gap-4 sm:gap-5 px-5 py-7 sm:px-10 sm:py-9 rounded-3xl bg-[#140B06]/78 backdrop-blur-md border border-[#D4AF37]/40 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
              {/* Illuminated Tent Crest Logo */}
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15, duration: 0.6 }}
                className="flex flex-col items-center gap-2"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#1C110A] border border-[#D4AF37]/60 shadow-[0_0_38px_rgba(229,184,75,0.38)] flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
                    <defs>
                      <linearGradient id="portalCrestGold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FEF08A" />
                        <stop offset="50%" stopColor="#D4AF37" />
                        <stop offset="100%" stopColor="#92400E" />
                      </linearGradient>
                    </defs>
                    <path d="M46 12A5 5 0 1 1 41 19A4 4 0 1 0 46 12Z" fill="#FDE047" />
                    <path
                      d="M32 11L9 50H55L32 11Z"
                      fill="url(#portalCrestGold)"
                      fillOpacity="0.22"
                      stroke="url(#portalCrestGold)"
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                    />
                    <path d="M23 50L32 29L41 50Z" fill="#F59E0B" fillOpacity="0.4" stroke="#FDE047" strokeWidth="1.6" />
                    <circle cx="32" cy="43" r="3" fill="#FEF08A" />
                    <path d="M6 52Q32 49 58 52" stroke="#B87333" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#D4AF37]">
                  خيمتنا · KHEIMTNA
                </span>
              </motion.div>

              <div className="flex flex-col gap-2">
                <h1
                  className="font-display font-bold text-[#F5EFE6] leading-tight text-balance"
                  style={{ fontSize: 'clamp(1.75rem, 4.4vw, 3rem)' }}
                >
                  أهلاً وسهلاً بك في خيمتنا
                </h1>
                <p className="text-sm sm:text-lg text-[#E6D5B8] font-medium leading-relaxed">
                  مكان يجمعنا.. ولمة تحلى بوجودكم.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-1">
                <button
                  type="button"
                  onClick={triggerCleanEnter}
                  disabled={!mainAppReady}
                  className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-xl bg-gradient-to-l from-[#D4AF37] via-[#F5CA5C] to-[#D4AF37] text-[#0B0907] text-sm sm:text-base font-extrabold shadow-[0_0_28px_rgba(229,184,75,0.45)] hover:brightness-110 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-70 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {!mainAppReady
                      ? 'جاري تجهيز الموقع الرسمي...'
                      : autoCountdown !== null && autoCountdown > 0
                        ? `ادخل خيمتنا (${autoCountdown})`
                        : 'ادخل خيمتنا'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={replayScene}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4AF37]/30 bg-[#1C110A]/75 text-xs font-bold text-[#D9C3A3] hover:text-[#F5EFE6] hover:border-[#D4AF37] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة الرحلة</span>
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Bottom Cinematic Progress & Visitor Preferences Strip */}
      <footer className="fixed bottom-0 inset-x-0 z-40 px-3 sm:px-6 pb-3 sm:pb-4 flex flex-col gap-2">
        <div className="max-w-4xl mx-auto w-full rounded-2xl bg-[#140D08]/82 backdrop-blur-md border border-[#D4AF37]/25 px-3.5 py-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
            <span className="font-bold text-[#FDE047] truncate">{stageLabel}</span>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => setAutoEnterEnabled((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[#D9C3A3] hover:text-[#F5EFE6] cursor-pointer whitespace-nowrap"
              >
                {autoEnterEnabled ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-[#D9C3A3]/70 shrink-0" />
                )}
                <span>دخول تلقائي بعد المشهد</span>
              </button>

              <button
                type="button"
                onClick={toggleDontRepeat}
                className="inline-flex items-center gap-1.5 text-[#D9C3A3] hover:text-[#F5EFE6] cursor-pointer whitespace-nowrap"
              >
                {dontRepeatNextTime ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-[#D9C3A3]/70 shrink-0" />
                )}
                <span>عدم تكرار المقدمة مستقبلاً</span>
              </button>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[#24160D] overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-[#FEF08A] via-[#D4AF37] to-[#B87333] transition-[width] duration-150"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
      </footer>

      {/* Soft Cinematic Golden-Dark Dissolve Transition Into Official Site */}
      <AnimatePresence>
        {exiting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.48 }}
            className="fixed inset-0 z-50 bg-[#0B0907] flex items-center justify-center"
          >
            <div className="text-center flex flex-col items-center gap-2">
              <span className="font-display text-2xl font-bold text-[#D4AF37]">خيمتنا</span>
              <span className="text-xs text-[#D9C3A3]">مرحباً بكم في المجلس...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
