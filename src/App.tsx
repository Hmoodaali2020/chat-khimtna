import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { WelcomePortal } from './components/WelcomePortal';

const WELCOME_SKIP_KEY = 'kheimtna_welcome_skip';

const loadMainApp = () => import('./MainApp');
const MainApp = lazy(loadMainApp);

function shouldStartWithWelcome(): boolean {
  if (typeof window === 'undefined') return false;
  const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  if (path === '/welcome') return true;
  if (path !== '/') return false;
  try {
    return localStorage.getItem(WELCOME_SKIP_KEY) !== '1';
  } catch {
    return true;
  }
}

function BrandedBootFallback() {
  return (
    <div dir="rtl" className="min-h-[100dvh] bg-[#0B0907] text-[#F5EFE6] flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#17110B] border border-[#D4AF37]/45 flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.28)]">
          <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
            <path d="M24 8L6 38H42L24 8Z" fill="#D4AF37" fillOpacity="0.22" stroke="#D4AF37" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M18 38L24 22L30 38Z" fill="#F59E0B" fillOpacity="0.4" stroke="#FDE047" strokeWidth="1.4" />
          </svg>
        </div>
        <span className="font-display text-xl font-bold text-[#D4AF37]">خيمتنا · KHEIMTNA</span>
        <span className="text-xs text-[#D9C3A3]">جاري فتح أبواب الخيمة...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [showWelcome, setShowWelcome] = useState<boolean>(() => shouldStartWithWelcome());
  const [mainAppReady, setMainAppReady] = useState<boolean>(false);

  // Preload official site chunk + verify API readiness before allowing portal exit
  useEffect(() => {
    let active = true;
    const chunkPromise = loadMainApp().catch(() => null);
    const healthPromise = Promise.race([
      fetch('/api/health').catch(() => null),
      new Promise((resolve) => window.setTimeout(resolve, 1800)),
    ]);

    Promise.all([chunkPromise, healthPromise]).finally(() => {
      if (active) setMainAppReady(true);
    });

    return () => {
      active = false;
    };
  }, []);

  // Support replaying the cinematic Welcome Portal anytime from inside the app or browser history
  useEffect(() => {
    const onReplay = () => {
      setShowWelcome(true);
      try {
        if (window.location.pathname !== '/welcome') {
          window.history.pushState(null, '', '/welcome');
        }
      } catch {
        // ignore sandbox history constraints
      }
    };
    const onPopState = () => {
      const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
      if (path === '/welcome') {
        setShowWelcome(true);
      } else if (path !== '/') {
        setShowWelcome(false);
      }
    };
    window.addEventListener('kheimtna:replay-welcome', onReplay);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('kheimtna:replay-welcome', onReplay);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const handleEnterMainSite = useCallback(() => {
    try {
      if (window.location.pathname === '/welcome') {
        window.history.replaceState(null, '', '/');
      }
    } catch {
      // ignore history constraints
    }
    setShowWelcome(false);
  }, []);

  if (showWelcome) {
    return <WelcomePortal mainAppReady={mainAppReady} onEnterMainSite={handleEnterMainSite} />;
  }

  return (
    <Suspense fallback={<BrandedBootFallback />}>
      <MainApp />
    </Suspense>
  );
}
