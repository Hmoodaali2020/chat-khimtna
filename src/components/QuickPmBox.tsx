import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Mail, Send, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { ProfileTierBadge, SapphireAvatar } from './SapphireAvatar';
import {
  ChatBoxBackdrop,
  DEFAULT_CHAT_BG_COLOR,
  DEFAULT_CHAT_BG_IMAGE,
  DEFAULT_CHAT_BG_OPACITY,
  isLightBackgroundHex,
} from './ChatBoxBackdrop';
import type { PrivateMessageItem } from '../types/kheimtna';

interface ConversationPartner {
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
}

interface OnlineFriend {
  id: number;
  username: string;
  display_name: string;
  avatar_url?: string;
  has_diamond_frame?: number;
  profile_tier?: string;
  role_name?: string;
  role_color?: string;
  is_online: boolean;
}

export function QuickPmBox() {
  const { user, pmBoxOpen, setPmBoxOpen, pmTargetUserId, navigate, wsSubscribe, refreshAuth, siteSettings } = useApp();
  const [convos, setConvos] = useState<ConversationPartner[]>([]);
  const [onlineFriends, setOnlineFriends] = useState<OnlineFriend[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(pmTargetUserId);
  const [msgs, setMsgs] = useState<PrivateMessageItem[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pmTargetUserId) setSelectedId(pmTargetUserId);
  }, [pmTargetUserId]);

  const loadConvos = () => {
    if (!user) return;
    apiFetch<{ conversations: ConversationPartner[]; onlineFriends?: OnlineFriend[] }>('/api/pm/conversations')
      .then((d) => {
        setConvos(d.conversations || []);
        setOnlineFriends(d.onlineFriends || []);
        if (!selectedId && (d.conversations?.length || d.onlineFriends?.length)) {
          setSelectedId(d.conversations?.[0]?.id || d.onlineFriends?.[0]?.id || null);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (pmBoxOpen && user) {
      loadConvos();
    }
  }, [pmBoxOpen, user?.id]);

  useEffect(() => {
    if (!pmBoxOpen || !user || !selectedId) return;
    apiFetch<{ messages: PrivateMessageItem[] }>(`/api/pm/${selectedId}`)
      .then((d) => {
        setMsgs(d.messages || []);
        loadConvos();
        refreshAuth();
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      })
      .catch(() => {});
  }, [pmBoxOpen, user?.id, selectedId]);

  useEffect(() => {
    return wsSubscribe((ev, payload) => {
      if (ev === 'pm:new') {
        const pm = payload as PrivateMessageItem;
        if (pm.sender_id === selectedId || pm.receiver_id === selectedId) {
          setMsgs((prev) => (prev.some((m) => m.id === pm.id) ? prev : [...prev, pm]));
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        }
        if (pmBoxOpen) loadConvos();
      }
    });
  }, [selectedId, pmBoxOpen, wsSubscribe]);

  if (!user || !pmBoxOpen) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !text.trim() || sending) return;
    setSending(true);
    setErr('');
    try {
      await apiFetch(`/api/pm/${selectedId}`, { method: 'POST', body: JSON.stringify({ content: text }) });
      setText('');
      loadConvos();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const activePartner =
    convos.find((c) => c.id === selectedId) || onlineFriends.find((f) => f.id === selectedId) || null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-3 right-3 sm:right-auto sm:left-5 sm:w-[410px] h-[520px] max-h-[78dvh] z-50 glass-majlis-strong rounded-2xl border border-[#D4AF37]/45 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#0B0907]/90 border-b border-[#D4AF37]/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Mail className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span className="text-xs font-bold text-[#F5EFE6] truncate">صندوق الرسائل الخاصة</span>
          {user.unreadPmCount ? (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-nums">
              {user.unreadPmCount}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPmBoxOpen(false);
              navigate('pm', selectedId ? { pmUserId: selectedId } : undefined);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#D9C3A3] hover:text-[#D4AF37]"
            title="فتح صفحة الرسائل الكاملة"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPmBoxOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#D9C3A3] hover:text-white"
            aria-label="إغلاق صندوق الرسائل"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Online Friends & Partners Strip */}
      <div className="px-3 py-2 bg-[#110D0A] border-b border-white/10 flex items-center gap-2 overflow-x-auto shrink-0">
        {onlineFriends.length === 0 && convos.length === 0 ? (
          <span className="text-[11px] text-[#D9C3A3]/70 flex items-center gap-1.5 py-0.5">
            <Users className="w-3.5 h-3.5" /> لا توجد محادثات خاصة حالياً
          </span>
        ) : (
          <>
            {onlineFriends.map((f) => (
              <button
                key={`onl-${f.id}`}
                type="button"
                onClick={() => setSelectedId(f.id)}
                className={`px-2 py-1 rounded-xl border flex items-center gap-1.5 shrink-0 transition-colors ${
                  selectedId === f.id
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5EFE6]'
                    : 'bg-[#0B0907] border-emerald-400/25 text-[#D9C3A3] hover:border-emerald-400/60'
                }`}
              >
                <SapphireAvatar
                  src={f.avatar_url}
                  name={f.display_name}
                  hasDiamondFrame={f.has_diamond_frame}
                  size="xs"
                  isOnline={true}
                />
                <span className="text-[11px] font-bold max-w-[80px] truncate">{f.display_name}</span>
              </button>
            ))}
            {convos
              .filter((c) => !onlineFriends.some((f) => f.id === c.id))
              .map((c) => (
                <button
                  key={`cnv-${c.id}`}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`px-2 py-1 rounded-xl border flex items-center gap-1.5 shrink-0 transition-colors ${
                    selectedId === c.id
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5EFE6]'
                      : 'bg-[#0B0907] border-white/15 text-[#D9C3A3]'
                  }`}
                >
                  <SapphireAvatar
                    src={c.avatar_url}
                    name={c.display_name}
                    hasDiamondFrame={c.has_diamond_frame}
                    size="xs"
                    isOnline={Boolean(c.is_online)}
                  />
                  <span className="text-[11px] font-bold max-w-[80px] truncate">{c.display_name}</span>
                  {c.unread_count > 0 && (
                    <span className="px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono-nums">
                      {c.unread_count}
                    </span>
                  )}
                </button>
              ))}
          </>
        )}
      </div>

      {/* Active Partner Subheader */}
      {activePartner && (
        <div className="px-3.5 py-2 bg-[#14100C] border-b border-white/10 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SapphireAvatar
              src={activePartner.avatar_url}
              name={activePartner.display_name}
              hasDiamondFrame={activePartner.has_diamond_frame}
              size="xs"
              isOnline={Boolean(activePartner.is_online)}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-bold text-[#F5EFE6] truncate">{activePartner.display_name}</p>
                <ProfileTierBadge tier={activePartner.profile_tier} compact />
              </div>
              {activePartner.role_name && (
                <p className="text-[10px] truncate" style={{ color: activePartner.role_color || '#D4AF37' }}>
                  {activePartner.role_name}
                </p>
              )}
            </div>
          </div>
          <span className={`text-[10px] ${activePartner.is_online ? 'text-emerald-400 font-bold' : 'text-[#D9C3A3]/70'}`}>
            {activePartner.is_online ? 'متصل الآن' : 'غير متصل'}
          </span>
        </div>
      )}

      {/* Messages Feed showing Sender Name, Avatar, Rank & Perks over configurable Private Box Backdrop */}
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
              compact
            />
            <div className="relative z-10 flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
              {!selectedId ? (
                <p className={`m-auto text-xs text-center font-semibold px-3 py-1.5 rounded-xl ${isLightPm ? 'text-[#4A3D31] bg-white/85 border border-[#D4AF37]/25' : 'text-[#D9C3A3]'}`}>
                  اختر عضواً أو صديقاً متصلاً لبدء المحادثة الخاصة.
                </p>
              ) : msgs.length === 0 ? (
                <p className={`m-auto text-xs text-center font-semibold px-3 py-1.5 rounded-xl ${isLightPm ? 'text-[#4A3D31] bg-white/85 border border-[#D4AF37]/25' : 'text-[#D9C3A3]'}`}>
                  لا توجد رسائل بعد. اكتب أول رسالة!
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
                    <div key={m.id} className={`flex items-start gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
                      <SapphireAvatar
                        src={senderAvatar}
                        name={senderName}
                        hasDiamondFrame={senderDiamond}
                        size="xs"
                      />
                      <div
                        className={`max-w-[78%] rounded-xl px-3 py-2 border shadow-sm ${hasSheen ? 'perk-bubble-sheen' : ''} ${
                          isLightPm
                            ? isMine
                              ? 'bg-[#FFF8E6]/95 border-[#D4AF37]/55 text-[#1E1812]'
                              : 'bg-[#FAF6EE]/95 border-[#D4AF37]/30 text-[#1E1812]'
                            : isMine
                            ? 'bg-[#241D15] border-[#D4AF37]/30 text-[#F5EFE6]'
                            : 'bg-[#19140F] border-white/10 text-[#F5EFE6]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className={`text-[11px] font-bold flex items-center gap-1 ${hasGlow ? 'perk-name-glow' : ''} ${isLightPm ? 'text-[#1E1812]' : 'text-[#F5EFE6]'}`}>
                            {hasCrown && <span title="تاج السلاطين">👑</span>}
                            {senderName}
                          </span>
                          <ProfileTierBadge tier={senderTier} compact />
                          {hasWhisper && (
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/35 text-[9px] font-bold text-sky-700 dark:text-sky-300">
                              📩 مميز
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                              isLightPm ? 'bg-amber-50 border-amber-300/60' : 'bg-black/40 border-white/10'
                            }`}
                            style={{ color: isLightPm && senderRoleColor.toUpperCase() === '#D9C3A3' ? '#785A28' : senderRoleColor }}
                          >
                            {senderRole}
                          </span>
                        </div>
                        <p className={`text-xs leading-relaxed user-chat-typography break-words ${isLightPm ? '!text-[#1E1812]' : 'text-[#F5EFE6]'}`}>
                          {m.content}
                        </p>
                        <p className={`text-[9px] font-mono-nums mt-1 ${isLightPm ? 'text-[#6B5A48]' : 'text-[#D9C3A3]/55'}`}>
                          {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        );
      })()}

      {err && <p className="px-3 py-1 text-[11px] text-rose-300 bg-rose-950/30">{err}</p>}

      {selectedId && (
        <form onSubmit={send} className="p-2.5 bg-[#0B0907] border-t border-[#D4AF37]/20 flex items-center gap-1.5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="اكتب رسالتك الخاصة..."
            className="flex-1 px-3 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs text-[#F5EFE6] min-w-0 focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1 hover:bg-[#E5C158] shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}
