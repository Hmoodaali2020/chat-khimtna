import React, { useState } from 'react';
import { CheckCircle2, Crown, KeyRound, LogIn, Mail, MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { signInWithGooglePopup } from '../lib/firebase';
import type { AuthUserPayload } from '../types/kheimtna';

export function AuthPages({ mode }: { mode: 'login' | 'register' }) {
  const { hasSiteOwner, loginSuccess, navigate } = useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'forgot' | 'claim'>(
    !hasSiteOwner ? 'claim' : mode
  );

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [loginConfirm, setLoginConfirm] = useState<{ to: string; mailSent?: boolean } | null>(null);
  const [loginConfirmCode, setLoginConfirmCode] = useState('');
  const [pendingVerify, setPendingVerify] = useState<{
    email: string;
    mailConfigured?: boolean;
    mailSent?: boolean;
    message?: string;
  } | null>(null);
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifySuccessMsg, setVerifySuccessMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const startResendTimer = () => {
    setResendCooldown(45);
    const id = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingVerify) return;
    setError('');
    setVerifySuccessMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message?: string; ok?: boolean }>('/api/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ email: pendingVerify.email, code: verifyCodeInput.trim() }),
      });
      setVerifySuccessMsg(res.message || 'تم توثيق بريدك الإلكتروني بنجاح! يمكنك تسجيل الدخول الآن.');
      setIdentifier(pendingVerify.email);
      setPendingVerify(null);
      setVerifyCodeInput('');
      setTab('login');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerify || resendCooldown > 0 || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message?: string; mailConfigured?: boolean; mailSent?: boolean }>(
        '/api/auth/resend-verification-email',
        {
          method: 'POST',
          body: JSON.stringify({ email: pendingVerify.email }),
        }
      );
      setPendingVerify((prev) =>
        prev
          ? {
              ...prev,
              mailConfigured: res.mailConfigured ?? prev.mailConfigured,
              mailSent: res.mailSent ?? prev.mailSent,
              message: res.message || 'تم إعادة إرسال رسالة التحقق.',
            }
          : null
      );
      startResendTimer();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'claim') {
        const res = await apiFetch<{ token: string; user: AuthUserPayload }>('/api/auth/claim-owner', {
          method: 'POST',
          body: JSON.stringify({ username, email, password, displayName }),
        });
        loginSuccess(res.token, res.user);
      } else if (tab === 'login') {
        if (loginConfirm) {
          const res = await apiFetch<{ token: string; user: AuthUserPayload }>('/api/auth/confirm-login', {
            method: 'POST',
            body: JSON.stringify({ identifier, code: loginConfirmCode }),
          });
          loginSuccess(res.token, res.user);
          return;
        }
        const res = await apiFetch<{
          token?: string;
          user?: AuthUserPayload;
          requiresEmailConfirmation?: boolean;
          email?: string;
          mailSent?: boolean;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        if (res.requiresEmailConfirmation) {
          setLoginConfirm({ to: res.email || identifier, mailSent: res.mailSent });
          setLoginConfirmCode('');
        } else if (res.token && res.user) {
          loginSuccess(res.token, res.user);
        }
      } else if (tab === 'register') {
        const res = await apiFetch<{
          token?: string;
          user?: AuthUserPayload;
          requiresVerification?: boolean;
          email?: string;
          mailConfigured?: boolean;
          mailSent?: boolean;
          message?: string;
        }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ username, email, password, displayName }),
        });
        if (res.requiresVerification) {
          setPendingVerify({
            email: res.email || email,
            mailConfigured: res.mailConfigured,
            mailSent: res.mailSent,
            message: res.message,
          });
          setVerifyCodeInput('');
          startResendTimer();
        } else if (res.token && res.user) {
          loginSuccess(res.token, res.user);
        }
      } else if (tab === 'forgot') {
        if (!resetRequested) {
          const res = await apiFetch<{ message?: string }>('/api/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email }),
          });
          setResetRequested(true);
          setResetNotice(res.message || 'تم إرسال رمز استعادة كلمة المرور إلى بريدك الإلكتروني إذا كان مسجلاً.');
        } else {
          await apiFetch('/api/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, code: resetCode, newPassword }),
          });
          setTab('login');
          setResetRequested(false);
          setResetNotice(null);
        }
      }
    } catch (err) {
      const apiErr = err as Error & { data?: { requiresVerification?: boolean; email?: string; error?: string } };
      if (apiErr.data?.requiresVerification && apiErr.data?.email) {
        setPendingVerify({
          email: apiErr.data.email,
          message: apiErr.data.error || 'يجب تأكيد بريدك الإلكتروني قبل تسجيل الدخول.',
        });
        setVerifyCodeInput('');
      } else {
        setError(apiErr.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const fbUser = await signInWithGooglePopup();
      const idToken = await fbUser.getIdToken();
      const res = await apiFetch<{ token: string; user: AuthUserPayload }>('/api/auth/firebase-google', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      loginSuccess(res.token, res.user);
    } catch (err) {
      setError((err as Error).message || 'تعذر تسجيل الدخول عبر Google');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="glass-majlis-strong rounded-2xl p-6 sm:p-8 shadow-2xl">
        {!hasSiteOwner && (
          <div className="mb-6 p-4 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-start gap-3">
            <Crown className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#F5EFE6]">تأسيس حساب مالك الموقع الأول</h2>
              <p className="text-xs text-[#D9C3A3] mt-1">
                لم يتم تسجيل مالك الموقع بعد. قم بإنشاء حساب المالك الآن لامتلاك الصلاحيات الكاملة على المنصة.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 p-1 rounded-xl bg-[#0B0907] border border-[#D4AF37]/15 mb-6">
          {!hasSiteOwner && (
            <button
              onClick={() => { setTab('claim'); setLoginConfirm(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${tab === 'claim' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'}`}
            >
              تأسيس المالك
            </button>
          )}
          <button
            onClick={() => { setTab('login'); setError(''); setLoginConfirm(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${tab === 'login' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'}`}
          >
            تسجيل الدخول
          </button>
          <button
            onClick={() => { setTab('register'); setError(''); setLoginConfirm(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${tab === 'register' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'}`}
          >
            حساب جديد
          </button>
          <button
            onClick={() => { setTab('forgot'); setError(''); setLoginConfirm(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${tab === 'forgot' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'}`}
          >
            استعادة
          </button>
        </div>

        {verifySuccessMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{verifySuccessMsg}</span>
          </div>
        )}

        {pendingVerify ? (
          <form onSubmit={handleVerifyEmailCode} className="flex flex-col gap-4">
            <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/40 text-xs space-y-2">
              <div className="flex items-center gap-2 text-[#D4AF37] font-bold text-sm">
                <MailCheck className="w-5 h-5 shrink-0" />
                <span>تفعيل البريد الإلكتروني مطلوب</span>
              </div>
              <p className="text-[#F5EFE6] leading-relaxed">
                {pendingVerify.message || `أرسلنا رمز تحقق مكوّن من 6 أرقام ورابط تفعيل مباشر إلى بريدك:`}{' '}
                <strong className="text-[#D4AF37]" dir="ltr">{pendingVerify.email}</strong>
              </p>
              {pendingVerify.mailConfigured === false && (
                <p className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 leading-relaxed">
                  ملاحظة: خدمة إرسال البريد (SMTP) غير مهيأة حالياً على الخادم. يرجى إعلام مالك الموقع لتوثيق حسابك من لوحة التحكم أو إعداد بيانات البريد.
                </p>
              )}
            </div>

            <Field
              label="رمز التحقق المكون من 6 أرقام"
              value={verifyCodeInput}
              onChange={setVerifyCodeInput}
              placeholder="123456"
              required
            />

            {error && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading || !verifyCodeInput.trim()}
              className="py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold text-sm hover:bg-[#E5C158] transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تفعيل الحساب والمتابعة لتسجيل الدخول</span>
            </button>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendVerification}
                className="text-[#D4AF37] hover:underline disabled:opacity-50 font-semibold"
              >
                {resendCooldown > 0 ? `إعادة الإرسال بعد ${resendCooldown} ثانية` : 'إعادة إرسال رمز التحقق'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingVerify(null);
                  setError('');
                  setTab('login');
                }}
                className="text-[#D9C3A3] hover:text-white"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {tab === 'login' && !loginConfirm && (
            <>
              <Field label="اسم المستخدم أو البريد الإلكتروني" value={identifier} onChange={setIdentifier} placeholder="أدخل اسم المستخدم أو البريد" required />
              <Field label="كلمة المرور" type="password" value={password} onChange={setPassword} placeholder="••••••••" required />
            </>
          )}

          {tab === 'login' && loginConfirm && (
            <div className="flex flex-col gap-3">
              <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/40 text-xs flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[#D4AF37] font-bold">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>تأكيد تسجيل الدخول عبر البريد الإلكتروني</span>
                </div>
                <p className="text-[#D9C3A3]">
                  تم إرسال رمز تأكيد الدخول إلى بريدك الإلكتروني <strong className="text-[#F5EFE6]">{loginConfirm.to}</strong> (صالح لمدة 10 دقائق).
                </p>
              </div>
              <Field
                label="أدخل رمز تأكيد الدخول المرسل"
                value={loginConfirmCode}
                onChange={setLoginConfirmCode}
                placeholder="رمز من 6 أرقام"
                required
              />
              <button
                type="button"
                onClick={() => {
                  setLoginConfirm(null);
                  setLoginConfirmCode('');
                }}
                className="text-xs text-[#D9C3A3] hover:text-[#D4AF37] self-start underline"
              >
                تعديل بيانات الدخول
              </button>
            </div>
          )}

          {(tab === 'register' || tab === 'claim') && (
            <>
              <Field label="اسم المستخدم (فريد)" value={username} onChange={setUsername} placeholder="مثال: abu_fahad" required />
              <Field label="الاسم الظاهر في المجالس" value={displayName} onChange={setDisplayName} placeholder="مثال: أبو فهد" />
              <Field label="البريد الإلكتروني" type="email" value={email} onChange={setEmail} placeholder="name@example.com" required />
              <Field label="كلمة المرور" type="password" value={password} onChange={setPassword} placeholder="6 أحرف على الأقل" required />
            </>
          )}

          {tab === 'forgot' && (
            <>
              <Field label="البريد الإلكتروني المسجل" type="email" value={email} onChange={setEmail} placeholder="name@example.com" required />
              {resetRequested && (
                <>
                  {resetNotice && (
                    <div className="p-3 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-xs text-[#F5EFE6]">
                      {resetNotice}
                    </div>
                  )}
                  <Field label="رمز الاستعادة" value={resetCode} onChange={setResetCode} placeholder="أدخل الرمز المكون من 6 أرقام" required />
                  <Field label="كلمة المرور الجديدة" type="password" value={newPassword} onChange={setNewPassword} placeholder="6 أحرف على الأقل" required />
                </>
              )}
            </>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold text-sm hover:bg-[#E5C158] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {tab === 'claim' && <><ShieldCheck className="w-4 h-4" /> تأسيس حساب المالك والدخول</>}
            {tab === 'login' && (
              <>
                <LogIn className="w-4 h-4" /> {loginConfirm ? 'تأكيد الدخول برسالة البريد' : 'دخول إلى خيمتنا'}
              </>
            )}
            {tab === 'register' && <><UserPlus className="w-4 h-4" /> إنشاء الحساب وإرسال رمز التفعيل</>}
            {tab === 'forgot' && <><KeyRound className="w-4 h-4" /> {resetRequested ? 'تعيين كلمة المرور الجديدة' : 'إرسال رمز الاستعادة'}</>}
          </button>

          {tab === 'register' && (
            <p className="text-[11px] text-[#D9C3A3]/80 text-center leading-relaxed">
              بإنشائك للحساب فأنت توافق على{' '}
              <button type="button" onClick={() => navigate('legal-terms')} className="text-[#D4AF37] hover:underline">
                شروط الاستخدام
              </button>
              ،{' '}
              <button type="button" onClick={() => navigate('legal-privacy')} className="text-[#D4AF37] hover:underline">
                سياسة الخصوصية
              </button>
              ،{' '}
              <button type="button" onClick={() => navigate('legal-refund')} className="text-[#D4AF37] hover:underline">
                سياسة عدم رد الأموال
              </button>
              ، و{' '}
              <button type="button" onClick={() => navigate('legal-disclaimer')} className="text-[#D4AF37] hover:underline">
                إخلاء المسؤولية
              </button>
              .
            </p>
          )}
        </form>
        )}

        {(tab === 'login' || tab === 'register') && hasSiteOwner && (
          <div className="mt-4 pt-4 border-t border-[#D4AF37]/15 flex flex-col gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/35 hover:border-[#D4AF37] text-xs font-bold text-[#F5EFE6] flex items-center justify-center gap-2 transition-colors"
            >
              <MailCheck className="w-4 h-4 text-[#D4AF37]" />
              الدخول وتوثيق الإيميل عبر Google
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-[#D4AF37]/15 text-center">
          <button onClick={() => navigate('hero')} className="text-xs text-[#D9C3A3] hover:text-[#D4AF37]">
            العودة إلى الواجهة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-[#D9C3A3]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6] placeholder:text-[#D9C3A3]/40 focus:outline-none focus:border-[#D4AF37]"
      />
    </label>
  );
}

export function EmailVerifyBanner() {
  const { user, refreshAuth, pushCelebration } = useApp();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user || user.email_verified === 1) return null;

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      await apiFetch('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ code }) });
      await refreshAuth();
      pushCelebration({
        kind: 'info',
        title: 'تم توثيق البريد الإلكتروني',
        subtitle: 'تم تأكيد بريدك الإلكتروني بنجاح (بدون مكافآت خبرة أو مستوى).',
      });
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestVerifyEmail = async () => {
    setMsg('');
    setBusy(true);
    try {
      const res = await apiFetch<{ message?: string; mailSent?: boolean }>(
        '/api/auth/request-verify',
        { method: 'POST' }
      );
      setMsg(res.message || 'تم إرسال رسالة تأكيد البريد الإلكتروني.');
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MailCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#F5EFE6]">توثيق البريد الإلكتروني برسالة تأكيد</p>
            <p className="text-xs text-[#D9C3A3] mt-0.5">
              اطلب رسالة التأكيد أو أدخل رمز التحقق لتوثيق بريدك ({user.email}).{' '}
              <strong className="text-[#F5EFE6]">التوثيق مجاني بدون أي زيادة في الخبرة أو المستوى أو العملات.</strong>
            </p>
            {msg && <p className="text-xs text-rose-300 mt-1">{msg}</p>}
          </div>
        </div>
        <form onSubmit={verify} className="flex items-center gap-2 shrink-0 flex-wrap">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="الرمز"
            className="w-28 px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/30 text-xs text-center font-mono-nums"
          />
          <button type="submit" disabled={busy} className="px-3 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold">
            تأكيد
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={requestVerifyEmail}
            className="px-3 py-2 rounded-lg border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37]/10"
          >
            إرسال رسالة تأكيد البريد
          </button>
        </form>
      </div>
    </div>
  );
}
