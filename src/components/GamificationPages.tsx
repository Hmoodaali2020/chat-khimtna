import React, { useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, Clock, Crown, Lock, Sparkles, Star, Timer, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import type { BadgeItem, CompetitionItem, LevelItem, TaskItem } from '../types/kheimtna';

export function LevelsPage() {
  const { user } = useApp();
  const [levels, setLevels] = useState<LevelItem[]>([]);

  useEffect(() => {
    apiFetch<{ levels: LevelItem[] }>('/api/levels').then((d) => setLevels(d.levels || [])).catch(() => {});
  }, []);

  const currentXp = user?.experience?.xp || 0;
  const nextMin = user?.nextLevel?.min_xp || Math.max(100, currentXp);
  const progressPct = user?.nextLevel ? Math.min(100, Math.round((currentXp / Math.max(1, nextMin)) * 100)) : 100;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">نظام المستويات والنجوم</h1>
        <p className="text-sm text-[#D9C3A3] mt-1">7 مراحل نجمية متدرجة من البرونزية إلى الألماسية مع مستويات فرعية وإطارات مضيئة</p>
      </div>

      {user && (
        <div className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#D9C3A3]">مستواك الحالي</p>
              <h2 className="text-xl font-bold text-[#D4AF37]">{user.experience.level_name}</h2>
            </div>
            <div className="text-left font-mono-nums">
              <p className="text-sm font-bold text-[#F5EFE6]">{currentXp} XP</p>
              {user.nextLevel && <p className="text-xs text-[#D9C3A3]">التالي: {user.nextLevel.min_xp} XP</p>}
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-[#0B0907] overflow-hidden border border-[#D4AF37]/20">
            <div className="h-full bg-[#D4AF37] transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="text-xs text-[#D9C3A3]/80 tabular-nums">
            إجمالي البقاء الفعلي: {Math.floor(user.total_stay_seconds / 60)} دقيقة · يُحتسب التقدم من الحضور النشط والدردشة والمهام والمسابقات.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {levels.map((lvl) => {
          const isReached = (user?.experience?.current_level_id || 1) >= lvl.id;
          return (
            <div
              key={lvl.id}
              className={`p-5 rounded-2xl bg-[#14100C] border transition-all flex items-center gap-4 ${
                isReached ? 'border-[#D4AF37]/50' : 'border-white/10 opacity-80'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-full bg-[#0B0907] flex items-center justify-center shrink-0 ${lvl.frame_style}`}
                style={{ boxShadow: `0 0 18px ${lvl.glow_color}` }}
              >
                <Star className="w-6 h-6" style={{ color: lvl.color }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#F5EFE6] truncate">{lvl.name}</p>
                <p className="text-xs text-[#D9C3A3] mt-1 font-mono-nums">
                  {lvl.min_xp} XP · {lvl.min_stay_minutes} د · {lvl.min_messages} رسالة
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BadgesPage() {
  const { user } = useApp();
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [cat, setCat] = useState('الكل');

  useEffect(() => {
    apiFetch<{ badges: BadgeItem[] }>('/api/badges').then((d) => setBadges(d.badges || [])).catch(() => {});
  }, [user?.id]);

  const categories = ['الكل', ...Array.from(new Set(badges.map((b) => b.category)))];
  const filtered = cat === 'الكل' ? badges : badges.filter((b) => b.category === cat);
  const ownedCount = badges.filter((b) => b.owned_at !== null).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">الأوسمة ({badges.length} وساماً)</h1>
          <p className="text-sm text-[#D9C3A3] mt-1">أوسمة تلقائية وسرية تُفتح عند استيفاء شروطها أو تُمنح من الإدارة</p>
        </div>
        {user && (
          <div className="px-4 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/30 text-xs font-bold text-[#D4AF37] tabular-nums">
            أوسمتك المفتوحة: {ownedCount} / {badges.length}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              cat === c ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#14100C] border border-white/10 text-[#D9C3A3]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((b) => {
          const owned = Boolean(b.owned_at);
          return (
            <div
              key={b.id}
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                owned ? 'bg-[#18130D] border-[#D4AF37]/50' : 'bg-[#14100C] border-white/10 opacity-85'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  owned ? 'bg-[#D4AF37]/20 text-[#D4AF37]' : 'bg-[#0B0907] text-[#D9C3A3]/40'
                }`}
              >
                {b.is_secret === 1 && !owned ? <Lock className="w-5 h-5" /> : <Award className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#F5EFE6] truncate">{b.name}</h3>
                  <span className="text-[11px] font-mono-nums text-[#D4AF37]">+{b.points}</span>
                </div>
                <p className="text-xs text-[#D9C3A3] mt-1 leading-relaxed">{b.description}</p>
                <p className="text-[11px] text-[#B87333] mt-1.5">
                  {b.category} · {b.rarity} {owned ? '· مفتوح' : ''}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TasksPage() {
  const { user, navigate, refreshAuth, pushCelebration } = useApp();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [freq, setFreq] = useState('all');

  const loadTasks = () => {
    if (!user) return;
    apiFetch<{ tasks: TaskItem[] }>('/api/tasks').then((d) => setTasks(d.tasks || [])).catch(() => {});
  };

  useEffect(() => {
    loadTasks();
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="glass-majlis-strong rounded-2xl p-8">
          <h2 className="text-lg font-bold text-[#F5EFE6] mb-3">المهام والإنجازات</h2>
          <p className="text-xs text-[#D9C3A3] mb-5">سجّل دخولك لمتابعة مهامك اليومية والأسبوعية وحصد العملات.</p>
          <button onClick={() => navigate('login')} className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold">
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  const claim = async (taskId: number) => {
    try {
      const res = await apiFetch<{ reward_coins: number; reward_xp: number }>(`/api/tasks/${taskId}/claim`, {
        method: 'POST',
      });
      await refreshAuth();
      loadTasks();
      pushCelebration({
        kind: 'level',
        title: 'تم استلام مكافأة المهمة!',
        subtitle: `+${res.reward_coins} عملة و +${res.reward_xp} نقطة خبرة`,
      });
    } catch {
      // ignore
    }
  };

  const filtered = freq === 'all' ? tasks : tasks.filter((t) => t.frequency === freq);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">المهام والإنجازات</h1>
        <p className="text-sm text-[#D9C3A3] mt-1">أنجز المهام اليومية والأسبوعية والشهرية والدائمة لتربح العملات والأوسمة</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          ['all', 'الكل'],
          ['daily', 'يومية'],
          ['weekly', 'أسبوعية'],
          ['monthly', 'شهرية'],
          ['permanent', 'دائمة'],
          ['secret', 'سرية'],
        ].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setFreq(k)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              freq === k ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#14100C] border border-white/10 text-[#D9C3A3]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {filtered.map((t) => {
          const pct = Math.min(100, Math.round((t.progress / Math.max(1, t.target_count)) * 100));
          return (
            <div key={t.id} className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#F5EFE6]">{t.title}</h3>
                  <span className="text-[11px] text-[#B87333]">· {t.frequency}</span>
                </div>
                <p className="text-xs text-[#D9C3A3] mt-1">{t.description}</p>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-[#0B0907] overflow-hidden">
                    <div className="h-full bg-[#D4AF37]" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-mono-nums text-[#D9C3A3]">
                    {t.progress}/{t.target_count}
                  </span>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                <span className="text-xs font-mono-nums text-[#D4AF37]">
                  +{t.reward_coins} عملة · +{t.reward_xp} XP
                </span>
                {t.claimed_at ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" /> تم الاستلام
                  </span>
                ) : t.completed_at ? (
                  <button
                    onClick={() => claim(t.id)}
                    className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158]"
                  >
                    استلام المكافأة
                  </button>
                ) : (
                  <span className="text-xs text-[#D9C3A3]/60">قيد التقدم</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CompetitionsPage() {
  const { user, navigate, refreshAuth, pushCelebration, wsSubscribe } = useApp();
  const [comps, setComps] = useState<CompetitionItem[]>([]);
  const [activeComp, setActiveComp] = useState<CompetitionItem | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [err, setErr] = useState('');
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const canManageCompetitions = Boolean(user && (user.is_site_owner === 1 || user.permissions.includes('competitions.manage')));

  const load = () => {
    apiFetch<{ competitions: CompetitionItem[]; serverNowMs?: number }>('/api/competitions')
      .then((d) => {
        setComps(d.competitions || []);
        if (d.serverNowMs) {
          const offset = d.serverNowMs - Date.now();
          setClockOffsetMs(offset);
          setNowMs(Date.now() + offset);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user?.id]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 1000);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  useEffect(() => {
    const unsub = wsSubscribe((event) => {
      if (event === 'competition:updated' || event === 'competition:started' || event === 'competition:winner_approved') {
        load();
        if (event === 'competition:winner_approved') {
          refreshAuth();
        }
      }
    });
    return unsub;
  }, [wsSubscribe, refreshAuth]);

  const joinAndStart = async (c: CompetitionItem) => {
    if (!user) {
      navigate('login');
      return;
    }
    setErr('');
    try {
      await apiFetch(`/api/competitions/${c.id}/join`, { method: 'POST' });
      setAnswers({});
      setActiveComp(c);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const submitQuiz = async () => {
    if (!activeComp) return;
    try {
      const res = await apiFetch<{ score: number; correctCount: number; totalQuestions: number }>(
        `/api/competitions/${activeComp.id}/submit`,
        { method: 'POST', body: JSON.stringify({ answers }) }
      );
      setActiveComp(null);
      await refreshAuth();
      load();
      pushCelebration({
        kind: 'badge',
        title: `انتهت المسابقة! نتيجتك: ${res.score}`,
        subtitle: `أجبت إجابة صحيحة على ${res.correctCount} من ${res.totalQuestions}`,
      });
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const approveWinner = async (compId: number, winnerUserId?: number) => {
    if (approvingId) return;
    setErr('');
    setApprovingId(compId);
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
      load();
      await refreshAuth();
      pushCelebration({
        kind: 'badge',
        title: `تم اعتماد الفائز ${res.result.winnerName} وتحويل ${res.result.prizeCoins} عملة`,
        subtitle: `السؤال: ${res.result.questionText}`,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setApprovingId(null);
    }
  };

  const formatCountdown = (ms: number) => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${hrs > 0 ? `${hrs}س ` : ''}${String(mins).padStart(2, '0')}د:${String(secs).padStart(2, '0')}ث`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">قسم لوحة المسابقات والتحديات</h1>
          <p className="text-sm text-[#D9C3A3] mt-1">مسابقات مجدولة تظهر أعلى الغرف مع اعتماد الفائزين ونشر السؤال وتحويل الجائزة مباشرة</p>
        </div>
        {canManageCompetitions && (
          <button
            onClick={() => navigate('admin-competitions')}
            className="px-4 py-2.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold hover:bg-[#D4AF37]/25 flex items-center gap-1.5"
          >
            <Crown className="w-4 h-4" /> إنشاء وإدارة المسابقات
          </button>
        )}
      </div>

      {err && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{err}</div>}

      {activeComp && (
        <div className="p-6 rounded-2xl glass-majlis-strong border border-[#D4AF37]/50 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#D4AF37]">{activeComp.title}</h2>
            <span className="text-xs text-[#D9C3A3] flex items-center gap-1 font-mono-nums">
              <Timer className="w-4 h-4" /> {activeComp.questions.length} أسئلة
            </span>
          </div>
          {activeComp.questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl bg-[#0B0907] border border-white/10 flex flex-col gap-3">
              <p className="text-sm font-bold text-[#F5EFE6]">
                {idx + 1}. {q.q}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oi) => (
                  <button
                    key={oi}
                    onClick={() => setAnswers((prev) => ({ ...prev, [String(q.id)]: oi }))}
                    className={`p-3 rounded-xl border text-right text-xs font-semibold transition-colors ${
                      answers[String(q.id)] === oi
                        ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                        : 'bg-[#14100C] border-white/10 text-[#D9C3A3] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="flex gap-3">
            <button onClick={submitQuiz} className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold">
              اعتماد الإجابات
            </button>
            <button onClick={() => setActiveComp(null)} className="px-5 py-3 rounded-xl border border-white/15 text-xs text-[#D9C3A3]">
              إلغاء
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {comps.map((c) => {
          const isScheduledFuture = nowMs < c.start_at && c.status === 'active';
          const isEnded = nowMs > c.end_at || c.status === 'completed';
          const hasApprovedWinner = Boolean(c.winner_payout_done === 1 && c.winner_name);
          return (
            <div key={c.id} className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#B87333] font-semibold">{c.type}</span>
                    <span className="px-2 py-0.5 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/25 text-[10px] text-[#D4AF37]">
                      {c.room_name ? `غرفة: ${c.room_name}` : 'جميع الغرف'}
                    </span>
                    {hasApprovedWinner ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] text-emerald-300 font-bold">
                        مكتملة · تم صرف الجائزة
                      </span>
                    ) : isScheduledFuture ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] text-amber-300 font-bold">
                        مجدولة · تبدأ خلال {formatCountdown(c.start_at - nowMs)}
                      </span>
                    ) : isEnded ? (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-[#D9C3A3]">منتهية</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] text-emerald-300 font-bold">
                        مباشرة الآن
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#F5EFE6] mt-1">{c.title}</h3>
                </div>
                <Trophy className="w-5 h-5 text-[#D4AF37] shrink-0" />
              </div>

              {c.description && <p className="text-xs text-[#D9C3A3]">{c.description}</p>}

              <div className="p-3 rounded-xl bg-[#0B0907] border border-white/10 flex flex-col gap-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-[#D9C3A3]">
                  <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>موعد البدء: {new Date(c.start_at).toLocaleString('ar-SA')}</span>
                </div>
                {(c.winning_question || c.question_preview) && (
                  <p className="text-[#F5EFE6] font-semibold">
                    السؤال: {c.winning_question || c.question_preview}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-3 text-xs font-mono-nums text-[#D4AF37]">
                <span className="flex items-center gap-1">
                  <KheimtnaCoinIcon className="w-3.5 h-3.5" /> الجائزة: {c.reward_coins} عملة
                </span>
                <span>·</span>
                <span>+{c.reward_xp} XP</span>
                <span>·</span>
                <span>المشاركون: {c.participantsCount}/{c.max_participants}</span>
              </div>

              {hasApprovedWinner && (
                <div className="p-4 rounded-xl bg-gradient-to-l from-[#2A1E0C] to-[#17110A] border border-[#D4AF37]/50 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#FDE047] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>🏆 الفائز بتحدي اليوم: {c.winner_name} — الجائزة: {c.reward_coins} عملة</span>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 font-mono-nums">
                      تم التحويل مباشرة
                    </span>
                  </div>
                  {(c.winning_question || c.question_preview) && (
                    <p className="text-[11px] text-[#F5EFE6]/90">
                      السؤال: {c.winning_question || c.question_preview}
                    </p>
                  )}
                </div>
              )}

              {c.topResults.length > 0 && (
                <div className="pt-3 border-t border-white/10">
                  <p className="text-xs font-bold text-[#F5EFE6] mb-2">لوحة المتسابقين والنتائج:</p>
                  <div className="flex flex-col gap-1.5">
                    {c.topResults.slice(0, 5).map((r, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs text-[#D9C3A3] bg-[#0B0907]/70 px-2.5 py-1.5 rounded-lg">
                        <span className="truncate">#{i + 1} {r.display_name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-nums text-[#D4AF37]">{r.score} نقطة ({r.correct_count} صح)</span>
                          {canManageCompetitions && !hasApprovedWinner && r.user_id && (
                            <button
                              type="button"
                              disabled={approvingId === c.id}
                              onClick={() => approveWinner(c.id, r.user_id)}
                              className="px-2 py-1 rounded bg-emerald-500 text-[#0B0907] text-[10px] font-bold hover:bg-emerald-400 disabled:opacity-60"
                            >
                              اعتماد وتحويل
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-2 flex flex-col gap-2">
                {c.myEntry?.submitted_at ? (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-semibold">
                    تمت المشاركة · نتيجتك: {c.myEntry.score} نقطة
                  </div>
                ) : isScheduledFuture ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-semibold flex items-center justify-center gap-1.5 font-mono-nums">
                    <Clock className="w-3.5 h-3.5" /> تبدأ المسابقة خلال {formatCountdown(c.start_at - nowMs)}
                  </div>
                ) : !isEnded ? (
                  <button
                    onClick={() => joinAndStart(c)}
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158]"
                  >
                    بدء التحدي والمشاركة
                  </button>
                ) : null}

                {canManageCompetitions && !hasApprovedWinner && c.topResults.length > 0 && (
                  <button
                    type="button"
                    disabled={approvingId === c.id}
                    onClick={() => approveWinner(c.id, c.topResults[0]?.user_id)}
                    className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 disabled:opacity-60"
                  >
                    {approvingId === c.id
                      ? 'جاري تحويل الجائزة...'
                      : `موافقة على المرشح الأول (${c.topResults[0].display_name}) وتحويل ${c.reward_coins} عملة`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const USER_RANK_TABS = [
  ['most_active', 'الأكثر نشاطاً', 'xp'],
  ['longest_stay', 'الأكثر بقاءً', 'total_stay_seconds'],
  ['most_messages', 'الأكثر رسائل', 'messages_count'],
  ['highest_level', 'الأعلى مستوى', 'xp'],
  ['most_badges', 'الأكثر أوسمة', 'badges_count'],
  ['most_gifts_sent', 'الأكثر إرسالاً للهدايا', 'gifts_sent_count'],
  ['most_gifts_received', 'الأكثر استقبالاً للهدايا', 'gifts_received_count'],
  ['most_comp_wins', 'الأكثر فوزاً بالمسابقات', 'comp_wins_count'],
  ['most_tasks', 'الأكثر إنجازاً للمهام', 'tasks_count'],
  ['richest_coins', 'الأكثر امتلاكاً للعملات', 'coins_balance'],
] as const;

const MOD_RANK_TABS = [
  ['best_mod', 'أفضل مشرف', 'mod_actions_count'],
  ['most_active_mod', 'أكثر المشرفين نشاطاً', 'xp'],
  ['most_helpful_mod', 'أكثر المشرفين مساعدة', 'messages_count'],
  ['most_rooms_mod', 'أكثر المشرفين إدارة للغرف', 'mod_actions_count'],
  ['highest_rated_mod', 'المشرف الأكثر تقييماً', 'badges_count'],
] as const;

export function LeaderboardsPage() {
  const { navigate } = useApp();
  const [period, setPeriod] = useState('all');
  const [group, setGroup] = useState<'users' | 'moderators'>('users');
  const [subTab, setSubTab] = useState<string>('most_active');
  const [data, setData] = useState<{ users: Record<string, Array<Record<string, unknown>>>; moderators: Record<string, Array<Record<string, unknown>>> } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>(`/api/leaderboards?period=${period}`).then(setData).catch(() => {});
  }, [period]);

  const activeTabs = group === 'users' ? USER_RANK_TABS : MOD_RANK_TABS;
  const activeTabMeta = activeTabs.find((t) => t[0] === subTab) || activeTabs[0];
  const rows = (data?.[group]?.[activeTabMeta[0]] || []) as Array<Record<string, unknown>>;

  const formatMetric = (row: Record<string, unknown>) => {
    const key = activeTabMeta[2];
    const val = Number(row[key] || 0);
    if (key === 'total_stay_seconds') return `${Math.floor(val / 60)} دقيقة`;
    return `${val.toLocaleString('en-US')}`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">لوحة الصدارة والتصنيفات</h1>
          <p className="text-sm text-[#D9C3A3] mt-1">تصنيفات مبنية على السجلات الفعلية للأعضاء والمشرفين</p>
        </div>
        <div className="flex items-center gap-1.5 bg-[#14100C] p-1 rounded-xl border border-[#D4AF37]/20">
          {[
            ['daily', 'يومي'],
            ['weekly', 'أسبوعي'],
            ['monthly', 'شهري'],
            ['yearly', 'سنوي'],
            ['all', 'الكل'],
          ].map(([p, l]) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                period === p ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => { setGroup('users'); setSubTab('most_active'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${group === 'users' ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#14100C] text-[#D9C3A3]'}`}
        >
          صدارة المستخدمين (10)
        </button>
        <button
          onClick={() => { setGroup('moderators'); setSubTab('best_mod'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${group === 'moderators' ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#14100C] text-[#D9C3A3]'}`}
        >
          صدارة المشرفين
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {activeTabs.map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setSubTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTabMeta[0] === k ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50' : 'bg-[#14100C] text-[#D9C3A3]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Top 3 Podium */}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rows.slice(0, 3).map((r, i) => (
            <button
              key={String(r.id)}
              onClick={() => navigate('profile', { profileUsername: String(r.username) })}
              className={`p-5 rounded-2xl border text-right flex items-center gap-4 transition-transform hover:-translate-y-0.5 ${
                i === 0
                  ? 'bg-[#1D160B] border-[#D4AF37]/60'
                  : i === 1
                  ? 'bg-[#171410] border-slate-300/35'
                  : 'bg-[#16120E] border-[#B87333]/40'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#0B0907] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-[#D4AF37] text-lg shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-[#D4AF37]">المركز #{i + 1}</span>
                <h3 className="text-base font-bold text-[#F5EFE6] truncate">{String(r.display_name)}</h3>
                <p className="text-xs text-[#D9C3A3] truncate">{String(r.level_name || 'عضو')} · {String(r.role_name || '')}</p>
                <p className="text-sm font-bold text-[#D4AF37] font-mono-nums mt-1">{formatMetric(r)}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Full Table */}
      <div className="rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#D9C3A3]">لا توجد سجلات كافية في هذه الفئة بعد.</div>
        ) : (
          <div className="divide-y divide-white/10">
            {rows.map((r, idx) => (
              <div key={String(r.id)} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-xs font-mono-nums font-bold text-[#D4AF37]">#{idx + 1}</span>
                  <button
                    onClick={() => navigate('profile', { profileUsername: String(r.username) })}
                    className="text-sm font-bold text-[#F5EFE6] hover:text-[#D4AF37] truncate"
                  >
                    {String(r.display_name)}
                  </button>
                  <span className="hidden sm:inline text-xs text-[#D9C3A3] truncate">
                    {String(r.level_name || '')} · {Number(r.badges_count || 0)} وسام
                  </span>
                </div>
                <span className="text-sm font-bold font-mono-nums text-[#D4AF37] shrink-0">{formatMetric(r)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
