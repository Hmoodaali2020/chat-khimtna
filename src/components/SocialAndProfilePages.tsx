import React, { useEffect, useState } from 'react';
import { Award, Ban, Bell, Check, Clock, Crown, Flag, Gem, Gift, Link2, Lock, Mail, MailCheck, MailOpen, Moon, Palette, Send, ShieldAlert, Sparkles, Sun, Type, Upload, UserCheck, UserPlus, UserX, Volume2 } from 'lucide-react';
import { FONT_FAMILIES, FONT_SIZES, useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { buildShortShareUrl } from '../lib/routes';
import { getFlagMeta } from '../utils/flags';
import { EmailVerifyBanner } from './AuthPages';
import { ProfileTierBadge, SapphireAvatar } from './SapphireAvatar';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import {
  ChatBoxBackdrop,
  DEFAULT_CHAT_BG_COLOR,
  DEFAULT_CHAT_BG_IMAGE,
  DEFAULT_CHAT_BG_OPACITY,
  isLightBackgroundHex,
} from './ChatBoxBackdrop';
import type { AuthUserPayload, CountryFlagStoreItem, EntryMessagePackItem, LuxuryAvatarItem, PresetAvatarItem, PrivateMessageItem, ProfileFrameItem } from '../types/kheimtna';

export function ProfilePage() {
  const { user, profileUsername, navigate, pushCelebration, openQuickOwnerContact, siteSettings } = useApp();
  const targetUsername = profileUsername || user?.username;
  const [data, setData] = useState<{
    profileUser: AuthUserPayload;
    isOnline: boolean;
    reportsCount?: number;
    warningsCount?: number;
    badges: Array<{ id: number; name: string; description: string; points: number; rarity: string }>;
    giftsReceived: Array<{ id: number; gift_name: string; gift_icon: string; quantity?: number; sender_name: string; receiver_share: number; created_at: number }>;
    giftsSent: Array<{ id: number; gift_name: string; gift_icon: string; quantity?: number; receiver_name: string; total_price: number; created_at: number }>;
  } | null>(null);

  useEffect(() => {
    if (!targetUsername) return;
    apiFetch<typeof data>(`/api/users/${encodeURIComponent(targetUsername)}`).then(setData).catch(() => {});
  }, [targetUsername]);

  if (!targetUsername) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <button onClick={() => navigate('login')} className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold">
          سجّل الدخول لعرض ملفك الشخصي
        </button>
      </div>
    );
  }

  if (!data) return <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-[#D9C3A3]">جاري تحميل الملف الشخصي...</div>;

  const pUser = data.profileUser;
  const isMe = user?.id === pUser.id;

  const sendFriendReq = async () => {
    try {
      await apiFetch('/api/friends/request', { method: 'POST', body: JSON.stringify({ targetUserId: pUser.id }) });
      pushCelebration({ kind: 'info', title: 'تم إرسال طلب الصداقة', subtitle: `بانتظار موافقة ${pUser.profile.display_name}` });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تنبيه', subtitle: (e as Error).message });
    }
  };

  const blockUser = async () => {
    await apiFetch('/api/blocks', { method: 'POST', body: JSON.stringify({ targetUserId: pUser.id, block: true }) });
    pushCelebration({ kind: 'info', title: 'تم حظر المستخدم', subtitle: 'لن تصلك رسائله أو تنبيهاته.' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <div className="rounded-3xl overflow-hidden bg-[#14100C] border border-[#D4AF37]/25">
        <div className="h-44 sm:h-56 bg-[#1C1610] relative">
          {pUser.profile.cover_url ? (
            <img src={pUser.profile.cover_url} alt="غلاف" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <img src="/src/assets/images/hero_sunset_camp_1796823664111.jpg" alt="غلاف خيمتنا" className="w-full h-full object-cover opacity-65" referrerPolicy="no-referrer" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#14100C] via-transparent to-transparent" />
        </div>

        <div className="px-6 pb-6 -mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <SapphireAvatar
              src={pUser.profile.avatar_url}
              name={pUser.profile.display_name}
              hasDiamondFrame={pUser.profile.has_diamond_frame}
              profileFrame={pUser.profile.active_profile_frame}
              size="xl"
              rounded="xl"
              isOnline={data.isOnline}
              fallbackFrameClass={pUser.experience.level_frame || 'border-2 border-[#D4AF37]'}
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F5EFE6] flex items-center gap-2 flex-wrap">
                {(() => {
                  const flag = getFlagMeta(pUser.profile.active_flag_code);
                  return flag ? <span title={flag.name}>{flag.emoji}</span> : null;
                })()}
                {pUser.is_site_owner === 1 ? (
                  <span className="owner-tent-nameplate text-lg sm:text-xl">⛺ {pUser.profile.display_name}</span>
                ) : (
                  <span>{pUser.profile.display_name}</span>
                )}
                <ProfileTierBadge tier={pUser.profile.profile_tier} />
                {pUser.profile.has_diamond_frame === 1 && (
                  <span className="px-2 py-0.5 rounded-lg bg-blue-500/20 border border-sky-400/50 text-[10px] font-bold text-sky-300">
                    💎 الإطار الياقوتي
                  </span>
                )}
              </h1>
              <p className="text-xs text-[#D9C3A3] mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>@{pUser.username}</span>
                <span>·</span>
                <span className="font-mono-nums font-bold text-[#D4AF37]">ID #{pUser.public_id || pUser.id}</span>
                <span>·</span>
                <span style={{ color: pUser.roles[0]?.color || '#D4AF37' }}>{pUser.roles[0]?.name || 'عضو'}</span>
                <span>·</span>
                <span className={`inline-flex items-center gap-1 ${data.isOnline ? 'text-emerald-400 font-bold' : ''}`}>
                  {data.isOnline && <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34D399]" />}
                  {data.isOnline ? 'متصل الآن' : 'غير متصل'}
                </span>
              </p>
              <p className="text-xs text-[#D4AF37] mt-1">{pUser.experience.level_name}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const shortUrl = buildShortShareUrl('profile', { profileUsername: pUser.username, siteSettings });
                navigator.clipboard?.writeText(shortUrl).catch(() => {});
                pushCelebration({
                  kind: 'info',
                  title: 'تم نسخ الرابط المختصر',
                  subtitle: shortUrl,
                });
              }}
              className="px-3 py-2 rounded-xl border border-[#D4AF37]/30 bg-[#0B0907]/70 text-xs font-bold text-[#F5EFE6] hover:border-[#D4AF37] flex items-center gap-1.5 whitespace-nowrap"
              title="نسخ الرابط المختصر للملف الشخصي"
            >
              <Link2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>نسخ الرابط</span>
            </button>
            {isMe ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('store')}
                  className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/45 text-[#D4AF37] text-xs font-bold flex items-center gap-1.5 hover:bg-[#D4AF37]/10"
                >
                  <KheimtnaCoinIcon className="w-4 h-4" /> شراء عملات
                </button>
                <button onClick={() => navigate('settings')} className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold">
                  تعديل الملف الشخصي
                </button>
              </>
            ) : user ? (
              <>
                <button onClick={sendFriendReq} className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" /> إضافة صديق
                </button>
                <button onClick={() => navigate('pm', { pmUserId: pUser.id })} className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
                  <Mail className="w-4 h-4" /> رسالة خاصة
                </button>
                <button onClick={blockUser} className="px-3 py-2 rounded-xl border border-rose-500/30 text-xs text-rose-300 flex items-center gap-1">
                  <Ban className="w-3.5 h-3.5" /> حظر
                </button>
              </>
            ) : null}
          </div>
        </div>

        <div className="px-6 pb-6 flex flex-col gap-4">
          <p className="text-sm text-[#D9C3A3]">{pUser.profile.bio || 'لا توجد نبذة تعريفية بعد.'}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 text-xs">
            <StatMini icon={<KheimtnaCoinIcon className="w-4 h-4" />} label="العملات" value={`${pUser.wallet.balance}`} />
            <StatMini icon={<Clock className="w-4 h-4 text-[#D4AF37]" />} label="وقت البقاء" value={`${Math.floor(pUser.total_stay_seconds / 60)} دقيقة`} />
            <StatMini icon={<Award className="w-4 h-4 text-[#D4AF37]" />} label="الأوسمة" value={`${data.badges.length}`} />
            <StatMini icon={<Gift className="w-4 h-4 text-[#D4AF37]" />} label="الهدايا المستلمة" value={`${data.giftsReceived.length}`} />
            {typeof data.reportsCount === 'number' && (
              <StatMini icon={<ShieldAlert className="w-4 h-4 text-rose-400" />} label="البلاغات (للإدارة فقط)" value={`${data.reportsCount}`} />
            )}
            {typeof data.warningsCount === 'number' && (
              <StatMini icon={<ShieldAlert className="w-4 h-4 text-amber-400" />} label="التنبيهات (للإدارة فقط)" value={`${data.warningsCount}`} />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
          <h2 className="text-base font-bold text-[#F5EFE6] mb-3">الأوسمة المكتسبة ({data.badges.length})</h2>
          {data.badges.length === 0 ? (
            <p className="text-xs text-[#D9C3A3]">لم يحصل على أوسمة بعد.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.badges.map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/20">
                  <p className="text-xs font-bold text-[#D4AF37]">{b.name}</p>
                  <p className="text-[11px] text-[#D9C3A3] mt-0.5">{b.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20">
          <h2 className="text-base font-bold text-[#F5EFE6] mb-3">سجل الهدايا</h2>
          {data.giftsReceived.length === 0 && data.giftsSent.length === 0 ? (
            <p className="text-xs text-[#D9C3A3]">لا توجد هدايا مسجلة بعد.</p>
          ) : (
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
              {data.giftsReceived.map((g) => (
                <div key={`r-${g.id}`} className="p-2.5 rounded-xl bg-[#0B0907] text-xs flex justify-between">
                  <span>استلم {g.gift_icon} {g.gift_name}{(g.quantity || 1) > 1 ? ` × ${g.quantity}` : ''} من {g.sender_name}</span>
                  <span className="text-emerald-400 font-mono-nums">+{g.receiver_share}</span>
                </div>
              ))}
              {data.giftsSent.map((g) => (
                <div key={`s-${g.id}`} className="p-2.5 rounded-xl bg-[#0B0907] text-xs flex justify-between">
                  <span>أرسل {g.gift_icon} {g.gift_name}{(g.quantity || 1) > 1 ? ` × ${g.quantity}` : ''} إلى {g.receiver_name}</span>
                  <span className="text-[#D4AF37] font-mono-nums">-{g.total_price}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatMini({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="p-3 rounded-xl bg-[#0B0907] border border-white/10 flex items-center gap-2.5">
      {icon}
      <div>
        <p className="text-[11px] text-[#D9C3A3]">{label}</p>
        <p className="text-sm font-bold text-[#F5EFE6] font-mono-nums">{value}</p>
      </div>
    </div>
  );
}

export function FriendsPage() {
  const { user, navigate, pushCelebration } = useApp();
  const [friends, setFriends] = useState<Array<{ rel_id: number; status: string; requester_id: number; other_id: number; username: string; display_name: string; is_online: boolean }>>([]);
  const [blocks, setBlocks] = useState<Array<{ blocked_id: number; username: string; display_name: string }>>([]);
  const [directory, setDirectory] = useState<Array<{ id: number; public_id?: number; username: string; display_name: string }>>([]);
  const [search, setSearch] = useState('');

  const load = () => {
    if (!user) return;
    apiFetch<{ friends: typeof friends; blocks: typeof blocks }>('/api/friends').then((d) => {
      setFriends(d.friends || []);
      setBlocks(d.blocks || []);
    }).catch(() => {});
    apiFetch<{ users: typeof directory }>(`/api/users/directory?q=${encodeURIComponent(search)}`)
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user?.id, search]);

  if (!user) return null;

  const respond = async (relId: number, accept: boolean, name: string) => {
    await apiFetch('/api/friends/respond', { method: 'POST', body: JSON.stringify({ relId, accept }) });
    pushCelebration({
      kind: 'info',
      title: accept ? 'تم قبول طلب الصداقة' : 'تم رفض طلب الصداقة',
      subtitle: accept ? `أصبح ${name} ضمن قائمة أصدقائك.` : `تم رفض طلب ${name}.`,
    });
    load();
  };

  const incomingRequests = friends.filter((f) => f.status === 'pending' && f.requester_id !== user.id);
  const outgoingRequests = friends.filter((f) => f.status === 'pending' && f.requester_id === user.id);
  const acceptedFriends = friends.filter((f) => f.status === 'accepted');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">الأصدقاء والحظر</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-4">
          {incomingRequests.length > 0 && (
            <div className="flex flex-col gap-2 pb-3 border-b border-[#D4AF37]/20">
              <h2 className="text-sm font-bold text-[#D4AF37] flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> طلبات صداقة واردة ({incomingRequests.length})
              </h2>
              {incomingRequests.map((f) => (
                <div key={f.rel_id} className="p-3 rounded-xl bg-[#1D160B] border border-[#D4AF37]/35 flex items-center justify-between gap-2">
                  <button onClick={() => navigate('profile', { profileUsername: f.username })} className="text-right">
                    <p className="text-sm font-bold text-[#F5EFE6]">{f.display_name}</p>
                    <p className="text-[11px] text-[#D9C3A3]">@{f.username} · يطلب إضافتك كصديق</p>
                  </button>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => respond(f.rel_id, true, f.display_name)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-1 hover:bg-emerald-500/30"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> قبول
                    </button>
                    <button
                      onClick={() => respond(f.rel_id, false, f.display_name)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs font-bold flex items-center gap-1 hover:bg-rose-500/25"
                    >
                      <UserX className="w-3.5 h-3.5" /> رفض
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <h2 className="text-base font-bold text-[#F5EFE6]">الأصدقاء ({acceptedFriends.length})</h2>
            {acceptedFriends.length === 0 ? (
              <p className="text-xs text-[#D9C3A3]">لا يوجد أصدقاء مقبولون بعد.</p>
            ) : (
              acceptedFriends.map((f) => (
                <div key={f.rel_id} className="p-3 rounded-xl bg-[#0B0907] border border-white/10 flex items-center justify-between gap-2">
                  <button onClick={() => navigate('profile', { profileUsername: f.username })} className="text-right flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        f.is_online ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]' : 'bg-white/20'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-bold text-[#F5EFE6]">{f.display_name}</p>
                      <p className={`text-[11px] ${f.is_online ? 'text-emerald-400 font-semibold' : 'text-[#D9C3A3]'}`}>
                        {f.is_online ? 'متصل الآن' : 'غير متصل'}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => navigate('pm', { pmUserId: f.other_id })}
                    className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] text-xs font-bold hover:bg-[#D4AF37]/30"
                  >
                    مراسلة
                  </button>
                </div>
              ))
            )}
          </div>

          {outgoingRequests.length > 0 && (
            <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold text-[#D9C3A3]">طلبات مرسلة بانتظار الموافقة ({outgoingRequests.length})</h3>
              {outgoingRequests.map((f) => (
                <div key={f.rel_id} className="p-2.5 rounded-xl bg-[#0B0907] border border-white/10 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#F5EFE6]">{f.display_name}</span>
                  <span className="text-[#D4AF37]">بانتظار القبول</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-3">
          <h2 className="text-base font-bold text-[#F5EFE6]">البحث عن أعضاء لإضافتهم</h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو اسم المستخدم..."
            className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
          />
          <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
            {directory
              .filter((u) => u.id !== user.id)
              .map((u) => (
                <div key={u.id} className="p-2.5 rounded-xl bg-[#0B0907] flex items-center justify-between text-xs">
                  <button onClick={() => navigate('profile', { profileUsername: u.username })} className="font-bold text-[#F5EFE6]">
                    {u.display_name} (@{u.username}) <span className="font-mono-nums text-[#D4AF37]">#{u.public_id || u.id}</span>
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await apiFetch('/api/friends/request', { method: 'POST', body: JSON.stringify({ targetUserId: u.id }) });
                        pushCelebration({ kind: 'info', title: 'تم إرسال طلب الصداقة', subtitle: u.display_name });
                        load();
                      } catch (e) {
                        pushCelebration({ kind: 'info', title: 'تنبيه', subtitle: (e as Error).message });
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold"
                  >
                    إضافة
                  </button>
                </div>
              ))}
          </div>

          {blocks.length > 0 && (
            <div className="pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold text-rose-300 mb-2">قائمة المحظورين</h3>
              {blocks.map((b) => (
                <div key={b.blocked_id} className="flex items-center justify-between text-xs py-1">
                  <span>{b.display_name}</span>
                  <button
                    onClick={async () => {
                      await apiFetch('/api/blocks', { method: 'POST', body: JSON.stringify({ targetUserId: b.blocked_id, block: false }) });
                      load();
                    }}
                    className="text-[#D4AF37] underline"
                  >
                    إلغاء الحظر
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function PrivateMessagesPage() {
  const { user, pmTargetUserId, wsSubscribe, refreshAuth, siteSettings } = useApp();
  const [convos, setConvos] = useState<
    Array<{
      id: number;
      username: string;
      display_name: string;
      avatar_url?: string;
      has_diamond_frame?: number;
      profile_tier?: string;
      role_name?: string;
      role_color?: string;
      unread_count: number;
      is_online?: boolean;
    }>
  >([]);
  const [onlineFriends, setOnlineFriends] = useState<
    Array<{
      id: number;
      username: string;
      display_name: string;
      avatar_url?: string;
      has_diamond_frame?: number;
      profile_tier?: string;
      role_name?: string;
      role_color?: string;
      is_online: boolean;
    }>
  >([]);
  const [selectedId, setSelectedId] = useState<number | null>(pmTargetUserId);
  const [msgs, setMsgs] = useState<PrivateMessageItem[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (pmTargetUserId) setSelectedId(pmTargetUserId);
  }, [pmTargetUserId]);

  const loadConvos = () => {
    if (!user) return;
    apiFetch<{ conversations: typeof convos; onlineFriends?: typeof onlineFriends }>('/api/pm/conversations')
      .then((d) => {
        setConvos(d.conversations || []);
        setOnlineFriends(d.onlineFriends || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConvos();
  }, [user?.id]);

  useEffect(() => {
    if (!user || !selectedId) return;
    apiFetch<{ messages: PrivateMessageItem[] }>(`/api/pm/${selectedId}`).then((d) => {
      setMsgs(d.messages || []);
      loadConvos();
      refreshAuth();
    }).catch(() => {});
  }, [user?.id, selectedId]);

  useEffect(() => {
    return wsSubscribe((ev, payload) => {
      if (ev === 'pm:new') {
        const pm = payload as PrivateMessageItem;
        if (pm.sender_id === selectedId || pm.receiver_id === selectedId) {
          setMsgs((prev) => (prev.some((m) => m.id === pm.id) ? prev : [...prev, pm]));
        }
        loadConvos();
      }
    });
  }, [selectedId, wsSubscribe]);

  if (!user) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !text.trim()) return;
    setErr('');
    try {
      await apiFetch(`/api/pm/${selectedId}`, { method: 'POST', body: JSON.stringify({ content: text }) });
      setText('');
      loadConvos();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const activePartner =
    convos.find((c) => c.id === selectedId) || onlineFriends.find((f) => f.id === selectedId) || null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 md:grid-cols-12 gap-5 h-[calc(100vh-8rem)]">
      <div className="md:col-span-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-4 overflow-y-auto flex flex-col gap-4">
        {/* Online Friends Section */}
        <div>
          <h2 className="text-xs font-bold text-emerald-400 mb-2 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
            الأصدقاء المتصلون الآن ({onlineFriends.length})
          </h2>
          {onlineFriends.length === 0 ? (
            <p className="text-[11px] text-[#D9C3A3]/70">لا يوجد أصدقاء متصلون حالياً.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {onlineFriends.map((f) => (
                <button
                  key={`online-${f.id}`}
                  onClick={() => setSelectedId(f.id)}
                  className={`w-full text-right px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                    selectedId === f.id
                      ? 'bg-[#D4AF37] text-[#0B0907]'
                      : 'bg-[#0B0907] border border-emerald-400/20 text-[#F5EFE6] hover:border-emerald-400/50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <SapphireAvatar
                      src={f.avatar_url}
                      name={f.display_name}
                      hasDiamondFrame={f.has_diamond_frame}
                      size="xs"
                      isOnline={true}
                    />
                    <span className="truncate">{f.display_name}</span>
                  </span>
                  <span className={`text-[10px] shrink-0 ${selectedId === f.id ? 'text-[#0B0907]/75' : 'text-emerald-400'}`}>متصل</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Conversations List */}
        <div className="pt-2 border-t border-white/10">
          <h2 className="text-sm font-bold text-[#F5EFE6] mb-2.5">المحادثات الخاصة</h2>
          {convos.length === 0 ? (
            <p className="text-xs text-[#D9C3A3]">ابدأ محادثة خاصة من الأصدقاء المتصلين أو الملف الشخصي لأي عضو.</p>
          ) : (
            convos.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-right p-2.5 rounded-xl mb-1.5 text-xs font-bold flex items-center justify-between gap-2 ${
                  selectedId === c.id ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#0B0907] text-[#F5EFE6]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <SapphireAvatar
                    src={c.avatar_url}
                    name={c.display_name}
                    hasDiamondFrame={c.has_diamond_frame}
                    size="xs"
                    isOnline={Boolean(c.is_online)}
                  />
                  <span className="truncate">{c.display_name}</span>
                </span>
                {c.unread_count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-mono-nums shrink-0">
                    {c.unread_count}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="md:col-span-8 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col overflow-hidden">
        {activePartner && (
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#0B0907]/60">
            <div className="flex items-center gap-2.5">
              <SapphireAvatar
                src={activePartner.avatar_url}
                name={activePartner.display_name}
                hasDiamondFrame={activePartner.has_diamond_frame}
                size="sm"
                isOnline={Boolean(activePartner.is_online)}
              />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[#F5EFE6]">{activePartner.display_name}</span>
                  <ProfileTierBadge tier={activePartner.profile_tier} compact />
                  {activePartner.role_name && (
                    <span className="text-[10px] font-bold" style={{ color: activePartner.role_color || '#D4AF37' }}>
                      {activePartner.role_name}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#D9C3A3]">@{activePartner.username}</span>
              </div>
            </div>
            <span className={`text-[11px] ${activePartner.is_online ? 'text-emerald-400 font-bold' : 'text-[#D9C3A3]'}`}>
              {activePartner.is_online ? 'متصل الآن' : 'غير متصل'}
            </span>
          </div>
        )}
        {(() => {
          const pmBgEnabled = siteSettings.private_chat_bg_enabled !== 'false';
          const pmBgColor = siteSettings.private_chat_bg_color || DEFAULT_CHAT_BG_COLOR;
          const pmBgImage = siteSettings.private_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE;
          const pmBgOpacity = Number(siteSettings.private_chat_bg_opacity ?? DEFAULT_CHAT_BG_OPACITY);
          const isLightPm = isLightBackgroundHex(pmBgColor);

          return (
            <div className={`relative flex-1 min-h-0 overflow-hidden flex flex-col ${isLightPm ? 'chat-surface-light' : ''}`}>
              <ChatBoxBackdrop
                bgColor={pmBgColor}
                bgImage={pmBgImage}
                opacityPercent={pmBgOpacity}
                enabled={pmBgEnabled}
              />
              <div className="relative z-10 flex-1 p-4 overflow-y-auto flex flex-col gap-3">
                {!selectedId ? (
                  <p className={`text-xs m-auto font-semibold px-4 py-2 rounded-xl ${isLightPm ? 'text-[#4A3D31] bg-white/85 border border-[#D4AF37]/25' : 'text-[#D9C3A3]'}`}>
                    اختر صديقاً متصلاً أو محادثة لعرض الرسائل الخاصة.
                  </p>
                ) : msgs.length === 0 ? (
                  <p className={`text-xs m-auto font-semibold px-4 py-2 rounded-xl ${isLightPm ? 'text-[#4A3D31] bg-white/85 border border-[#D4AF37]/25' : 'text-[#D9C3A3]'}`}>
                    ابدأ أول رسالة في هذه المحادثة الخاصة.
                  </p>
                ) : (
                  msgs.map((m) => {
                    const isMine = m.sender_id === user.id;
                    const senderName = m.sender_name || (isMine ? user.profile.display_name : activePartner?.display_name || 'عضو');
                    const senderAvatar = m.sender_avatar ?? (isMine ? user.profile.avatar_url : activePartner?.avatar_url);
                    const senderDiamond = m.sender_has_diamond_frame ?? (isMine ? user.profile.has_diamond_frame : activePartner?.has_diamond_frame);
                    const senderTier = m.sender_profile_tier ?? (isMine ? user.profile.profile_tier : activePartner?.profile_tier);
                    const senderRole = m.sender_role_name || (isMine ? user.roles[0]?.name : activePartner?.role_name) || 'عضو عادي';
                    const senderRoleColor = m.sender_role_color || (isMine ? user.roles[0]?.color : activePartner?.role_color) || '#B45309';
                    const perks = Array.isArray(m.sender_chat_perks) ? m.sender_chat_perks : [];
                    const hasSheen = perks.includes('vip_bubble_sheen');
                    const hasGlow = perks.includes('golden_name_glow');
                    const hasCrown = perks.includes('crown_chat_emblem');
                    const hasWhisper = perks.includes('priority_whisper');

                    return (
                      <div key={m.id} className={`flex items-start gap-2.5 ${isMine ? 'flex-row-reverse' : ''}`}>
                        <SapphireAvatar
                          src={senderAvatar}
                          name={senderName}
                          hasDiamondFrame={senderDiamond}
                          size="sm"
                        />
                        <div
                          className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm user-chat-typography shadow-sm ${hasSheen ? 'perk-bubble-sheen' : ''} ${
                            isLightPm
                              ? isMine
                                ? 'bg-[#FFF8E6]/95 border border-[#D4AF37]/55 text-[#1E1812]'
                                : 'bg-[#FAF6EE]/95 border border-[#D4AF37]/30 text-[#1E1812]'
                              : isMine
                              ? 'bg-[#241D15] border border-[#D4AF37]/30'
                              : 'bg-[#1A1510] border border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className={`text-xs font-bold flex items-center gap-1 ${hasGlow ? 'perk-name-glow' : ''} ${isLightPm ? 'text-[#1E1812]' : 'text-[#F5EFE6]'}`}>
                              {hasCrown && <span title="تاج السلاطين">👑</span>}
                              {senderName}
                            </span>
                            <ProfileTierBadge tier={senderTier} compact />
                            {hasWhisper && (
                              <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/35 text-[9px] font-bold text-sky-700 dark:text-sky-300">
                                📩 خاص مميز
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                isLightPm ? 'bg-amber-50 border-amber-300/60' : 'bg-black/45 border-white/10'
                              }`}
                              style={{ color: isLightPm && senderRoleColor.toUpperCase() === '#D9C3A3' ? '#785A28' : senderRoleColor }}
                            >
                              {senderRole}
                            </span>
                          </div>
                          <p className={isLightPm ? '!text-[#1E1812]' : undefined}>{m.content}</p>
                          <p className={`text-[10px] font-mono-nums mt-1 ${isLightPm ? 'text-[#6B5A48]' : 'text-[#D9C3A3]/55'}`}>
                            {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}
        {err && <p className="px-4 py-1 text-xs text-rose-300">{err}</p>}
        {selectedId && (
          <form onSubmit={send} className="p-3 border-t border-white/10 flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب رسالتك الخاصة..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1">
              <Send className="w-4 h-4" /> إرسال
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { user, refreshAuth } = useApp();
  const [notifs, setNotifs] = useState<Array<{ id: number; title: string; body: string; is_read: number; created_at: number }>>([]);

  const load = () => {
    if (!user) return;
    apiFetch<{ notifications: typeof notifs }>('/api/notifications').then((d) => setNotifs(d.notifications || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user?.id]);

  if (!user) return null;

  const markAll = async () => {
    await apiFetch('/api/notifications/read', { method: 'POST', body: JSON.stringify({}) });
    await refreshAuth();
    load();
  };

  const toggleRead = async (n: typeof notifs[number]) => {
    await apiFetch('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ id: n.id, isRead: n.is_read === 0 }),
    });
    await refreshAuth();
    load();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6] flex items-center gap-2">
          <Bell className="w-6 h-6 text-[#D4AF37]" /> مركز الإشعارات
        </h1>
        <button onClick={markAll} className="px-4 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
          <Check className="w-4 h-4" /> تحديد الكل كمقروء
        </button>
      </div>

      <div className="flex flex-col gap-2.5">
        {notifs.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#14100C] text-center text-xs text-[#D9C3A3]">لا توجد إشعارات حالياً.</div>
        ) : (
          notifs.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read === 0 ? 'bg-[#1D160B] border-[#D4AF37]/45' : 'bg-[#14100C] border-white/10 opacity-80'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {n.is_read === 0 && <span className="w-2 h-2 rounded-full bg-[#D4AF37] mt-1.5 shrink-0" />}
                <div>
                  <h3 className="text-sm font-bold text-[#F5EFE6]">{n.title}</h3>
                  <p className="text-xs text-[#D9C3A3] mt-1">{n.body}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                <span className="text-[11px] font-mono-nums text-[#D9C3A3]/60">
                  {new Date(n.created_at).toLocaleString('ar-SA')}
                </span>
                <button
                  onClick={() => toggleRead(n)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-[11px] font-bold text-[#D4AF37] flex items-center gap-1 hover:border-[#D4AF37]"
                >
                  <MailOpen className="w-3.5 h-3.5" />
                  {n.is_read === 0 ? 'تحديد كمقروء' : 'تحديد كغير مقروء'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const FONT_COLOR_SWATCHES = ['#F5EFE6', '#D4AF37', '#34D399', '#38BDF8', '#FDA4AF', '#FDBA74'];

export function SettingsPage() {
  const {
    user,
    navigate,
    refreshAuth,
    pushCelebration,
    siteSettings,
    activeTemplate,
    activeTemplateColor,
    fontFamily,
    fontSize,
    fontColor,
    updateAppearance,
    notifSoundsMuted,
    setNotifSoundsMuted,
  } = useApp();
  const [displayName, setDisplayName] = useState(user?.profile?.display_name || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [statusText, setStatusText] = useState(user?.profile?.status_text || '');
  const [allowPm, setAllowPm] = useState(user?.profile?.allow_pm || 'everyone');
  const [showOnline, setShowOnline] = useState(user?.profile?.privacy_show_online !== 0);
  const [showGifts, setShowGifts] = useState(user?.profile?.privacy_show_gifts !== 0);
  const [reduceMotion, setReduceMotion] = useState(user?.profile?.reduce_motion === 1);
  const [loginEmailVerify, setLoginEmailVerify] = useState(user?.login_email_verify === 1);
  const [customWelcomeMessage, setCustomWelcomeMessage] = useState(user?.profile?.custom_welcome_message || '');
  const [uploadError, setUploadError] = useState('');
  const [uploadingKind, setUploadingKind] = useState<'avatar' | 'cover' | null>(null);
  const [presetAvatars, setPresetAvatars] = useState<PresetAvatarItem[]>([]);
  const [ownerExclusiveAvatar, setOwnerExclusiveAvatar] = useState<{ id: string; label: string; url: string } | null>(null);
  const [avatarCat, setAvatarCat] = useState<'all' | 'girls' | 'boys' | 'animals'>('all');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [profileFrames, setProfileFrames] = useState<ProfileFrameItem[]>([]);
  const [entryPacks, setEntryPacks] = useState<EntryMessagePackItem[]>([]);
  const [luxuryAvatars, setLuxuryAvatars] = useState<LuxuryAvatarItem[]>([]);
  const [countryFlags, setCountryFlags] = useState<CountryFlagStoreItem[]>([]);

  useEffect(() => {
    setCustomWelcomeMessage(user?.profile?.custom_welcome_message || '');
  }, [user?.profile?.custom_welcome_message]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ avatars: PresetAvatarItem[]; ownerExclusive: { id: string; label: string; url: string } | null }>('/api/profile/avatars')
      .then((d) => {
        setPresetAvatars(d.avatars || []);
        setOwnerExclusiveAvatar(d.ownerExclusive || null);
      })
      .catch(() => {});
    apiFetch<{ frames: ProfileFrameItem[] }>('/api/store/profile-frames')
      .then((d) => setProfileFrames(d.frames || []))
      .catch(() => {});
    apiFetch<{ packs: EntryMessagePackItem[] }>('/api/store/entry-packs')
      .then((d) => setEntryPacks(d.packs || []))
      .catch(() => {});
    apiFetch<{ avatars: LuxuryAvatarItem[] }>('/api/store/luxury-avatars')
      .then((d) => setLuxuryAvatars(d.avatars || []))
      .catch(() => {});
    apiFetch<{ flags: CountryFlagStoreItem[] }>('/api/store/seasonal')
      .then((d) => setCountryFlags(d.flags || []))
      .catch(() => {});
  }, [user?.id, user?.profile?.active_profile_frame, user?.profile?.active_entry_pack_key, user?.profile?.active_flag_code]);

  if (!user) return null;

  const isOwner = user.is_site_owner === 1;
  const canUploadCustomPhoto = isOwner || Boolean(user.canUploadCustomPhoto) || user.profile.can_upload_custom_avatar === 1;
  const canSetWelcomeMsg = isOwner || Boolean(user.subscription);
  const avatarCost = Math.max(0, Number(siteSettings.avatar_change_cost ?? 250));
  const coverCost = Math.max(0, Number(siteSettings.cover_change_cost ?? 150));
  const freeCovers = user.profile.free_cover_changes || 0;

  const selectPresetAvatar = async (avatarUrl: string) => {
    if (savingAvatar) return;
    setSavingAvatar(true);
    try {
      await apiFetch('/api/profile/avatar-preset', {
        method: 'POST',
        body: JSON.stringify({ avatarUrl }),
      });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم تغيير الصورة الرمزية', subtitle: 'تم تحديث صورتك الشخصية فوراً.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التغيير', subtitle: (e as Error).message });
    } finally {
      setSavingAvatar(false);
    }
  };

  const equipProfileFrame = async (frameKey: string) => {
    try {
      await apiFetch('/api/profile/frame', { method: 'POST', body: JSON.stringify({ frameKey }) });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم تحديث إطار الملف', subtitle: 'تم حفظ اختيارك بنجاح.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التحديث', subtitle: (e as Error).message });
    }
  };

  const equipEntryPack = async (packKey: string) => {
    try {
      await apiFetch('/api/profile/entry-pack', { method: 'POST', body: JSON.stringify({ packKey }) });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم تحديث رسالة الدخول', subtitle: 'ستظهر عند انضمامك لأي غرفة.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التحديث', subtitle: (e as Error).message });
    }
  };

  const equipLuxuryAvatar = async (avatarKey: string) => {
    try {
      await apiFetch('/api/profile/luxury-avatar', { method: 'POST', body: JSON.stringify({ avatarKey }) });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم تفعيل الأفتار الفخم', subtitle: 'تم تحديث صورتك الشخصية فوراً.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التفعيل', subtitle: (e as Error).message });
    }
  };

  const equipCountryFlag = async (flagCode: string) => {
    try {
      await apiFetch('/api/profile/flag', { method: 'POST', body: JSON.stringify({ flagCode }) });
      await refreshAuth();
      pushCelebration({
        kind: 'info',
        title: flagCode ? 'تم تفعيل علم الدولة' : 'تمت إزالة العلم',
        subtitle: flagCode ? 'سيظهر علم دولتك بجانب اسمك في الغرف والملف الشخصي.' : 'لم يعد هناك علم بجانب اسمك.',
      });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التحديث', subtitle: (e as Error).message });
    }
  };

  const ownedTiers = (() => {
    try {
      const arr = JSON.parse(user.profile.owned_profile_tiers_json || '[]');
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  })();

  const tierChoices: Array<{ key: string; label: string; icon: string }> = [
    { key: 'none', label: 'بدون شارة', icon: '—' },
    { key: 'royal', label: 'ملف ملكي', icon: '👑' },
    { key: 'legendary', label: 'ملف أسطوري', icon: '⭐' },
    { key: 'kheimtna', label: 'ملف خيمتنا', icon: '⛺' },
  ];

  const selectProfileTier = async (tierKey: string) => {
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ profile_tier: tierKey }),
      });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم تحديث شارة الملف', subtitle: 'تم تفعيل المظهر المختار لملفك الشخصي.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تعذر التحديث', subtitle: (e as Error).message });
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          display_name: displayName,
          bio,
          status_text: statusText,
          allow_pm: allowPm,
          privacy_show_online: showOnline,
          privacy_show_gifts: showGifts,
          reduce_motion: reduceMotion,
          login_email_verify: loginEmailVerify,
          ...(canSetWelcomeMsg ? { custom_welcome_message: customWelcomeMessage } : {}),
        }),
      });
      await refreshAuth();
      pushCelebration({ kind: 'info', title: 'تم حفظ الإعدادات', subtitle: 'تم تحديث بيانات ملفك والخصوصية.' });
    } catch (e) {
      pushCelebration({ kind: 'info', title: 'تنبيه', subtitle: (e as Error).message });
    }
  };

  const uploadImg = async (kind: 'avatar' | 'cover', file: File) => {
    setUploadError('');
    setUploadingKind(kind);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      const res = await apiFetch<{ costPaid?: number; usedFreeCover?: boolean }>('/api/profile/upload', {
        method: 'POST',
        body: fd,
      });
      await refreshAuth();
      const extraMsg = res.usedFreeCover
        ? ' (تم استخدام رصيد التغيير المجاني لمرة واحدة)'
        : res.costPaid && res.costPaid > 0
          ? ` (تم خصم ${res.costPaid} عملة)`
          : '';
      pushCelebration({ kind: 'info', title: 'تم تحديث الصورة', subtitle: `تم رفع الصورة وحفظها بنجاح${extraMsg}.` });
    } catch (e) {
      const msg = (e as Error).message;
      setUploadError(msg);
      pushCelebration({ kind: 'info', title: 'تعذر تغيير الصورة', subtitle: msg });
    } finally {
      setUploadingKind(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6]">إعدادات الحساب والمظهر</h1>
      <EmailVerifyBanner />

      {/* Owner-Activated Site Template & Typography Controls */}
      <section className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <div>
              <h2 className="text-sm font-bold text-[#F5EFE6]">قالب وألوان الموقع النشطة</h2>
              <p className="text-[11px] text-[#D9C3A3]">
                {activeTemplate.name} · اللون المفعّل: {activeTemplateColor.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {activeTemplate.colors.map((c) => (
                <span
                  key={c.key}
                  title={c.name}
                  className={`w-4 h-4 rounded-full border ${c.key === activeTemplateColor.key ? 'border-white scale-110' : 'border-white/20 opacity-65'}`}
                  style={{ backgroundColor: c.accent }}
                />
              ))}
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => navigate('admin-themes')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:brightness-105"
              >
                إدارة وتفعيل القوالب (5×5)
              </button>
            )}
          </div>
        </div>

        {/* Owned Profile Tier Switcher */}
        <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#D4AF37]" /> شارة تطوير الملف الشخصي المملوكة
            </h2>
            <button
              type="button"
              onClick={() => navigate('store')}
              className="text-xs font-bold text-[#D4AF37] hover:underline"
            >
              شراء باقات التطوير من المتجر ←
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {tierChoices.map((tc) => {
              const unlocked = tc.key === 'none' || isOwner || ownedTiers.includes(tc.key);
              const active = (user.profile.profile_tier || 'none') === tc.key;
              return (
                <button
                  key={tc.key}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => selectProfileTier(tc.key)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                      : unlocked
                        ? 'border-white/15 bg-[#0B0907] text-[#F5EFE6] hover:border-[#D4AF37]/50'
                        : 'border-white/10 bg-[#0B0907]/50 text-[#D9C3A3]/45 cursor-not-allowed'
                  }`}
                >
                  <span>{tc.icon}</span>
                  <span>{tc.label}</span>
                  {!unlocked && <span className="text-[10px]">(مقفلة)</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
          <h2 className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
            <Type className="w-4 h-4 text-[#D4AF37]" /> التحكم بنوع الخط وحجمه ولونه
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
              نوع الخط
              <select
                value={fontFamily}
                onChange={(e) => updateAppearance({ font_family: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f.key} value={f.key}>{f.label}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
              حجم الخط
              <div className="grid grid-cols-3 gap-1.5">
                {FONT_SIZES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => updateAppearance({ font_size: s.key })}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      fontSize === s.key ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]' : 'bg-[#0B0907] border-white/15 text-[#D9C3A3]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </label>

            <div className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
              <span>لون الخط</span>
              <div className="flex items-center gap-1.5 pt-1">
                {FONT_COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateAppearance({ font_color: c })}
                    className={`w-6 h-6 rounded-full border-2 ${fontColor === c ? 'border-white scale-110' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
                <input
                  type="color"
                  value={fontColor}
                  onChange={(e) => updateAppearance({ font_color: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  title="لون مخصص"
                />
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0B0907] border border-white/10">
            <p className="text-[11px] text-[#D9C3A3] mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" /> معاينة فورية لخط الرسائل (يظهر لون خطك المختار لجميع الأعضاء في الدردشة):
            </p>
            <p className="user-chat-typography" data-custom-font-color="true" style={{ color: fontColor }}>
              حيّاكم الله في خيمتنا.. هنا تحلى السوالف واللمة الطيبة!
            </p>
          </div>
        </div>
      </section>

      {/* 30 Curated Preset Profile Avatars Picker (Girls, Boys, Animals + Owner Exclusive Sheikh) */}
      <section className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SapphireAvatar
              src={user.profile.avatar_url}
              name={user.profile.display_name}
              hasDiamondFrame={user.profile.has_diamond_frame}
              profileFrame={user.profile.active_profile_frame}
              size="md"
            />
            <div>
              <h2 className="text-sm font-bold text-[#F5EFE6]">الصور الرمزية الجاهزة ({presetAvatars.length} صورة مجانية)</h2>
              <p className="text-[11px] text-[#D9C3A3]">اختر صورتك الشخصية من مجموعة البنات أو الشباب أو الحيوانات في أي وقت.</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            {[
              ['all', 'الكل (30)'],
              ['girls', 'بنات (10)'],
              ['boys', 'شباب (10)'],
              ['animals', 'حيوانات (10)'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAvatarCat(key as typeof avatarCat)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                  avatarCat === key ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#0B0907] border border-white/10 text-[#D9C3A3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 gap-2.5 max-h-64 overflow-y-auto p-1">
          {isOwner && ownerExclusiveAvatar && (
            <button
              type="button"
              disabled={savingAvatar}
              onClick={() => selectPresetAvatar(ownerExclusiveAvatar.url)}
              className={`p-1 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                user.profile.avatar_url === ownerExclusiveAvatar.url
                  ? 'border-[#FACC15] bg-[#D4AF37]/25 scale-105'
                  : 'border-[#D4AF37]/45 bg-[#0B0907] hover:border-[#FACC15]'
              }`}
              title={ownerExclusiveAvatar.label}
            >
              <img src={ownerExclusiveAvatar.url} alt={ownerExclusiveAvatar.label} className="w-12 h-12 rounded-lg object-cover" />
              <span className="text-[9px] font-bold text-[#FDE047] truncate w-full text-center">الشيخ 👑</span>
            </button>
          )}
          {presetAvatars
            .filter((a) => (avatarCat === 'all' ? true : a.category === avatarCat))
            .map((a) => {
              const active = user.profile.avatar_url === a.url;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={savingAvatar}
                  onClick={() => selectPresetAvatar(a.url)}
                  className={`p-1 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    active ? 'border-[#D4AF37] bg-[#D4AF37]/20 scale-105' : 'border-white/10 bg-[#0B0907] hover:border-[#D4AF37]/50'
                  }`}
                  title={a.label}
                >
                  <img src={a.url} alt={a.label} className="w-12 h-12 rounded-lg object-cover" />
                  <span className="text-[9px] text-[#D9C3A3] truncate w-full text-center">{a.label}</span>
                </button>
              );
            })}
        </div>

        {/* Owned Luxury Avatars Switcher */}
        {!isOwner && luxuryAvatars.some((a) => a.owned) && (
          <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
                <Gem className="w-3.5 h-3.5 text-[#D4AF37]" /> الأفتارات الفخمة المملوكة
              </h3>
              <button type="button" onClick={() => navigate('store')} className="text-[11px] font-bold text-[#D4AF37] hover:underline">
                شراء المزيد من المتجر ←
              </button>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
              {luxuryAvatars
                .filter((a) => a.owned)
                .map((a) => {
                  const src = a.url || a.image_url || '';
                  const active = user.profile.avatar_url === src;
                  return (
                    <button
                      key={a.avatar_key}
                      type="button"
                      onClick={() => equipLuxuryAvatar(a.avatar_key)}
                      className={`p-1 rounded-xl border flex flex-col items-center gap-1 transition ${
                        active ? 'border-[#D4AF37] bg-[#D4AF37]/20' : 'border-white/10 bg-[#0B0907] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <img src={src} alt={a.name} className="w-12 h-12 rounded-lg object-cover" />
                      <span className="text-[9px] text-[#D9C3A3] truncate w-full text-center">{a.name}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Owned Country Flag Switcher */}
        <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-[#D4AF37]" /> علم الدولة بجانب الاسم
            </h3>
            <button type="button" onClick={() => navigate('store')} className="text-[11px] font-bold text-[#D4AF37] hover:underline">
              الأعلام وعروض اليوم الوطني ←
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => equipCountryFlag('')}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 ${
                !user.profile.active_flag_code
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                  : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
              }`}
            >
              بدون علم
            </button>
            {countryFlags
              .filter((f) => f.owned || isOwner)
              .map((f) => {
                const active = (user.profile.active_flag_code || '').toUpperCase() === f.code;
                return (
                  <button
                    key={f.code}
                    type="button"
                    onClick={() => equipCountryFlag(f.code)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 flex items-center gap-1.5 ${
                      active ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]' : 'bg-[#0B0907] border-white/10 text-[#F5EFE6]'
                    }`}
                  >
                    <span>{f.emoji}</span>
                    <span>{f.name_ar}</span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Owned Profile Avatar Frames Switcher */}
        <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#F5EFE6]">إطارات الصورة الشخصية المملوكة</h3>
            <button type="button" onClick={() => navigate('store')} className="text-[11px] font-bold text-[#D4AF37] hover:underline">
              استعراض الإطارات في المتجر ←
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => equipProfileFrame('')}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 ${
                !user.profile.active_profile_frame
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                  : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
              }`}
            >
              بدون إطار
            </button>
            {profileFrames
              .filter((pf) => pf.owned)
              .map((pf) => {
                const active = user.profile.active_profile_frame === pf.css_class;
                return (
                  <button
                    key={pf.frame_key}
                    type="button"
                    onClick={() => equipProfileFrame(pf.frame_key)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 flex items-center gap-1.5 ${
                      active ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]' : 'bg-[#0B0907] border-white/15 text-[#F5EFE6]'
                    }`}
                  >
                    <span>{pf.icon}</span>
                    <span>{pf.name}</span>
                  </button>
                );
              })}
            {profileFrames.filter((pf) => pf.owned).length === 0 && (
              <span className="text-[11px] text-[#D9C3A3]/75">لم تشترِ أي إطار ملف شخصي بعد.</span>
            )}
          </div>
        </div>

        {/* Owned Entry Message Packs Switcher */}
        <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#F5EFE6]">رسالة الدخول للغرف المملوكة</h3>
            <button type="button" onClick={() => navigate('store')} className="text-[11px] font-bold text-[#D4AF37] hover:underline">
              شراء رسائل دخول من المتجر ←
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => equipEntryPack('')}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 ${
                !user.profile.active_entry_pack_key
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                  : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
              }`}
            >
              الدخول الافتراضي
            </button>
            {entryPacks
              .filter((ep) => ep.owned)
              .map((ep) => {
                const active = user.profile.active_entry_pack_key === ep.pack_key;
                return (
                  <button
                    key={ep.pack_key}
                    type="button"
                    onClick={() => equipEntryPack(ep.pack_key)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 flex items-center gap-1.5 ${
                      active ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]' : 'bg-[#0B0907] border-white/15 text-[#F5EFE6]'
                    }`}
                  >
                    <span>{ep.icon}</span>
                    <span>{ep.name}</span>
                  </button>
                );
              })}
            {entryPacks.filter((ep) => ep.owned).length === 0 && (
              <span className="text-[11px] text-[#D9C3A3]/75">لم تشترِ أي رسالة دخول خاصة بعد.</span>
            )}
          </div>
        </div>
      </section>

      <form onSubmit={save} className="p-6 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 flex flex-col gap-4">
        {/* Custom device photo upload is COMPLETELY HIDDEN until a profile upgrade package is purchased */}
        {canUploadCustomPhoto ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="cursor-pointer p-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-center flex items-center justify-center gap-2 hover:border-[#D4AF37]">
                <Upload className="w-4 h-4 text-[#D4AF37]" />
                <span>{uploadingKind === 'avatar' ? 'جاري الرفع...' : 'رفع صورة شخصية من جهازك'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={Boolean(uploadingKind)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) uploadImg('avatar', f);
                  }}
                />
              </label>
              <p className="text-[11px] text-[#D9C3A3] px-1">
                {isOwner
                  ? 'مجاني لمالك الموقع'
                  : avatarCost > 0
                    ? `الرسوم لكل تغيير: ${avatarCost} عملة (رصيدك: ${user.wallet.balance})`
                    : 'رفع الصورة الشخصية متاح مجاناً'}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="cursor-pointer p-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-center flex items-center justify-center gap-2 hover:border-[#D4AF37]">
                <Upload className="w-4 h-4 text-[#D4AF37]" />
                <span>{uploadingKind === 'cover' ? 'جاري الرفع...' : 'رفع صورة غلاف من جهازك'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={Boolean(uploadingKind)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) uploadImg('cover', f);
                  }}
                />
              </label>
              <p className="text-[11px] text-[#D9C3A3] px-1">
                {isOwner
                  ? 'مجاني لمالك الموقع'
                  : freeCovers > 0
                    ? `لديك (${freeCovers}) رصيد تغيير غلاف مجاني متاح`
                    : coverCost > 0
                      ? `الرسوم: ${coverCost} عملة أو شراء باقة التغيير المجاني من المتجر`
                      : 'تغيير الغلاف متاح مجاناً'}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-[#D9C3A3]">
              <Lock className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <div>
                <p className="font-bold text-[#F5EFE6]">رفع الصور من جهازك متاح بعد ترقية الملف الشخصي</p>
                <p className="text-[11px] mt-0.5">يمكنك اختيار أي صورة مجانية من القائمة أعلاه، أو شراء باقة تطوير الملف لفتح الرفع من جهازك.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('store')}
              className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold hover:bg-[#E5C158] shrink-0"
            >
              ترقية الملف لفتح رفع الصور
            </button>
          </div>
        )}

        {uploadError && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-2">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => navigate('store')}
              className="px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0B0907] font-bold"
            >
              فتح متجر التطوير
            </button>
          </div>
        )}

        <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
          الاسم الظاهر
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6]" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
          الحالة الشخصية
          <input value={statusText} onChange={(e) => setStatusText(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6]" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
          النبذة التعريفية
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6]" />
        </label>

        {/* Subscriber Custom Room Welcome Message */}
        <div className="flex flex-col gap-1.5 text-xs text-[#D9C3A3]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#F5EFE6] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              رسالة الترحيب الخاصة عند دخول الغرف (ميزة المشتركين)
            </span>
            {!canSetWelcomeMsg && (
              <button type="button" onClick={() => navigate('store')} className="text-[11px] font-bold text-[#D4AF37] hover:underline">
                اشترك للتفعيل ←
              </button>
            )}
          </div>
          {canSetWelcomeMsg ? (
            <input
              value={customWelcomeMessage}
              onChange={(e) => setCustomWelcomeMessage(e.target.value.slice(0, 160))}
              maxLength={160}
              placeholder="مثال: حيّاكم الله جميعاً، نور المجلس بوجودكم ✨"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/30 text-sm text-[#F5EFE6]"
            />
          ) : (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#0B0907]/70 border border-white/10 text-[11px] text-[#D9C3A3]/80 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span>قم بتفعيل أي اشتراك من المتجر لكتابة رسالة ترحيب شخصية تظهر للجميع عند دخولك الغرف.</span>
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1 text-xs text-[#D9C3A3]">
          استقبال الرسائل الخاصة
          <select value={allowPm} onChange={(e) => setAllowPm(e.target.value as typeof allowPm)} className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm text-[#F5EFE6]">
            <option value="everyone">من الجميع</option>
            <option value="friends">من الأصدقاء فقط</option>
            <option value="none">إغلاق الرسائل الخاصة</option>
          </select>
        </label>

        <div className="flex flex-col gap-2 text-xs text-[#D9C3A3] pt-2">
          <label className="flex items-center gap-2 text-[#F5EFE6] font-semibold">
            <input
              type="checkbox"
              checked={loginEmailVerify}
              onChange={(e) => setLoginEmailVerify(e.target.checked)}
            />
            <MailCheck className="w-4 h-4 text-[#D4AF37]" />
            تفعيل توثيق الدخول برسالة تأكيد عبر البريد الإلكتروني عند تسجيل الدخول
          </label>
          <label className="flex items-center gap-2 text-[#F5EFE6] font-semibold">
            <input
              type="checkbox"
              checked={!notifSoundsMuted}
              onChange={(e) => setNotifSoundsMuted(!e.target.checked)}
            />
            <Volume2 className="w-4 h-4 text-[#D4AF37]" />
            تفعيل أصوات الإشعارات (الرسائل الخاصة، دخول وخروج الأعضاء، وتشريف المالك)
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={showOnline} onChange={(e) => setShowOnline(e.target.checked)} /> إظهار حالة اتصالي في الغرف</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={showGifts} onChange={(e) => setShowGifts(e.target.checked)} /> إظهار سجل الهدايا في ملفي</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={reduceMotion} onChange={(e) => setReduceMotion(e.target.checked)} /> تقليل الحركة والتأثيرات البصرية</label>
        </div>

        <button type="submit" className="mt-2 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold hover:bg-[#E5C158]">
          حفظ التعديلات
        </button>
      </form>
    </div>
  );
}
