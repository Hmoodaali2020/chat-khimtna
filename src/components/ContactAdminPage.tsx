import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Crown, Headphones, Lock, Mail, Send, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import type { SupportMessageItem, SupportThreadItem } from '../types/kheimtna';

export function ContactAdminPage() {
  const { user, navigate, wsSubscribe, supportPrefill, setSupportPrefill } = useApp();
  const [thread, setThread] = useState<SupportThreadItem | null>(null);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThread = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiFetch<{ thread: SupportThreadItem; messages: SupportMessageItem[] }>('/api/support/my');
      setThread(data.thread);
      setMessages(data.messages || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل رسائل الإدارة');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadThread();
    } else {
      setLoading(false);
    }
  }, [user, loadThread]);

  useEffect(() => {
    if (supportPrefill) {
      const text = supportPrefill.subject
        ? `【${supportPrefill.subject}】\n${supportPrefill.message || ''}`
        : supportPrefill.message || '';
      if (text.trim()) setInput(text);
      setSupportPrefill(null);
    }
  }, [supportPrefill, setSupportPrefill]);

  useEffect(() => {
    if (!user) return;
    return wsSubscribe((event, payload) => {
      if (event === 'support:reply') {
        const p = payload as { message?: SupportMessageItem };
        if (p?.message) {
          setMessages((prev) => (prev.some((m) => m.id === p.message!.id) ? prev : [...prev, p.message!]));
        } else {
          loadThread();
        }
      } else if (event === 'support:accepted') {
        loadThread();
      }
    });
  }, [user, wsSubscribe, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    if (!content || sending || thread?.is_ignored === 1) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: SupportMessageItem; thread: SupportThreadItem }>('/api/support/message', {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setMessages((prev) => [...prev, res.message]);
      setThread(res.thread);
      setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة');
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="glass-majlis rounded-2xl p-6 sm:p-8 flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
            <Headphones className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#F5EFE6]">التواصل المباشر مع الإدارة</h1>
          <p className="text-sm text-[#D9C3A3] max-w-md">
            يرجى تسجيل الدخول لإرسال رسالتك وملاحظاتك مباشرة إلى مالك الموقع ومتابعة الرد الفوري.
          </p>
          <button
            onClick={() => navigate('login')}
            className="px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-8">
      <div className="glass-majlis rounded-2xl overflow-hidden flex flex-col min-h-[72vh] max-h-[82vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#D4AF37]/20 bg-[#14100C] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#F5EFE6] truncate">
                التواصل مع إدارة خيمتنا
              </h1>
              <p className="text-xs text-[#D9C3A3] truncate">
                تصل رسائلك مباشرة إلى مالك الموقع في تبويب خاص مع إمكانية الرد الفوري
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 shrink-0 tabular-nums">
            معرّفك #{user.public_id || user.id}
          </span>
        </div>

        {/* Accepted & Transferred to PM Banner */}
        {thread?.status === 'accepted' && (
          <div className="mx-4 mt-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2.5">
            <span className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
              تم قبول تواصلك من شيخ الخيمه ونقل جميع الرسائل إلى صندوق الرسائل الخاصة بينكما.
            </span>
            <button
              type="button"
              onClick={() => navigate('pm')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#0B0907] font-extrabold text-[11px] inline-flex items-center gap-1 hover:brightness-105"
            >
              <Mail className="w-3.5 h-3.5" />
              فتح الرسائل الخاصة
            </button>
          </div>
        )}

        {/* Ignored Banner */}
        {thread?.is_ignored === 1 && (
          <div className="mx-4 mt-4 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 shrink-0 text-rose-400" />
            <span>تم تجاهل هذه المحادثة من قِبل الإدارة حالياً، لا يمكنك إرسال رسائل جديدة.</span>
          </div>
        )}

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3">
          {loading ? (
            <p className="text-center text-xs text-[#D9C3A3] py-10">جاري تحميل المحادثة...</p>
          ) : messages.length === 0 ? (
            <div className="my-auto text-center py-10 flex flex-col items-center gap-2">
              <Headphones className="w-10 h-10 text-[#D4AF37]/70" />
              <p className="text-sm font-bold text-[#F5EFE6]">أهلاً بك {user.profile.display_name}</p>
              <p className="text-xs text-[#D9C3A3] max-w-sm">
                اكتب رسالتك أو استفسارك أو بلاغك هنا وسيصل مباشرة إلى مالك الموقع للرد عليك.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const fromOwner = m.is_from_owner === 1;
              return (
                <div
                  key={m.id}
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm ${
                    fromOwner
                      ? 'self-start bg-gradient-to-l from-[#D4AF37]/20 to-[#1A140F] border border-[#D4AF37]/45 text-[#F5EFE6]'
                      : 'self-end bg-[#14100C] border border-white/10 text-[#F5EFE6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className={`text-[11px] font-bold flex items-center gap-1 ${fromOwner ? 'text-[#D4AF37]' : 'text-[#D9C3A3]'}`}>
                      {fromOwner ? (
                        <>
                          <Crown className="w-3.5 h-3.5" /> إدارة خيمتنا ({m.sender_name || 'شيخ الخيمه'})
                        </>
                      ) : (
                        user.profile.display_name
                      )}
                    </span>
                    <span className="text-[10px] text-[#D9C3A3]/70 tabular-nums">
                      {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed break-words">{m.content}</p>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={send} className="p-3 sm:p-4 border-t border-[#D4AF37]/20 bg-[#14100C] flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={thread?.is_ignored === 1 || sending}
            maxLength={1500}
            placeholder={thread?.is_ignored === 1 ? 'الإرسال مقيد من الإدارة' : 'اكتب رسالتك لإدارة الموقع...'}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF37] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={thread?.is_ignored === 1 || sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1.5 hover:bg-[#E5C158] disabled:opacity-50 shrink-0"
          >
            {thread?.is_ignored === 1 ? <Lock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            <span>{sending ? 'إرسال...' : 'إرسال'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
