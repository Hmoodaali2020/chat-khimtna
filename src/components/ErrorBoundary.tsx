import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع في الواجهة' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen flex items-center justify-center bg-[#0B0907] text-[#F5EFE6] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#D4AF37]/30 bg-[#14110E] p-6 text-center space-y-4">
            <h2 className="text-xl font-bold text-[#D4AF37]">حدث تنبيه غير متوقع</h2>
            <p className="text-sm text-[#D6C7B2] break-words">
              تعذر إكمال العملية المطلوبة. يرجى تحديث الصفحة والمحاولة مرة أخرى.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#14110E] font-bold text-sm cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
