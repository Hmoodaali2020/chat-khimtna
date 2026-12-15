import React, { useState } from 'react';
import { Download, Smartphone, Share, X, WifiOff } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  className = '',
  fullWidth = false,
  alwaysShowGuideFallback = false,
}: {
  className?: string;
  fullWidth?: boolean;
  alwaysShowGuideFallback?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) return null;

  if (!isInstallable && !isIOS && !alwaysShowGuideFallback) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#B87333] text-[#0B0907] hover:brightness-105 text-xs font-extrabold transition-all shadow-[0_2px_12px_rgba(212,175,55,0.28)] whitespace-nowrap shrink-0 ${
          fullWidth ? 'w-full py-2.5' : ''
        } ${className}`}
        title="تثبيت تطبيق خيمتنا على هاتفك مباشرة"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>تثبيت التطبيق على الهاتف</span>
      </button>

      {showGuideModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="bg-[#16110C] border border-[#D4AF37]/40 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#D4AF37]" />
                <h3 className="text-base font-bold text-[#F5EFE6]">تثبيت تطبيق خيمتنا</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-[#D9C3A3] hover:text-white hover:bg-white/10"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#E5D5BE] space-y-2.5 leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0">1</span>
                  <span>
                    اضغط على أيقونة <strong className="text-[#FDE047]">المشاركة</strong> <Share className="inline w-3.5 h-3.5 text-[#D4AF37]" /> أسفل متصفح Safari
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0">2</span>
                  <span>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0">3</span>
                  <span>اضغط «إضافة» وسيعمل التطبيق بملء الشاشة</span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-[#E5D5BE] leading-relaxed">
                <p>للتثبيت كتطبيق مستقل على أندرويد مباشرة من الهاتف:</p>
                <ol className="space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                    <span>افتح قائمة متصفح Chrome (الثلاث نقاط في الأعلى ⋮) واختر <strong className="text-[#FDE047]">تثبيت التطبيق</strong> أو <strong className="text-[#FDE047]">Install app</strong>.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                    <span>أو لتحميل ملف <strong dir="ltr" className="text-emerald-300">.apk</strong> حقيقي من الهاتف: افتح <strong dir="ltr" className="text-sky-300">pwabuilder.com</strong> وألصق رابط الموقع واضغط Package For Stores ← Android.</span>
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold text-xs"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      dir="rtl"
      className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[90] bg-amber-950/95 border border-[#D4AF37]/60 text-[#FEF08A] px-4 py-2.5 rounded-xl shadow-2xl flex items-center justify-center gap-2 text-xs font-bold backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-4 h-4 text-[#D4AF37] shrink-0" />
      <span>أنت غير متصل بالإنترنت حالياً — ستستأنف الدردشة والراديو تلقائياً فور عودة الاتصال.</span>
    </div>
  );
}
