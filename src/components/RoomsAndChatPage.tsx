import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BellOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CornerUpRight,
  Crown,
  Edit3,
  Eraser,
  Flag,
  Frame,
  Gift,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  MessageSquareText,
  Music,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  Tag,
  Trash2,
  Trophy,
  Type,
  Unlock,
  User,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FONT_FAMILIES, FONT_SIZES, useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { buildShortShareUrl } from '../lib/routes';
import { getFlagMeta, getModFlairClass } from '../utils/flags';
import { playJoinSound, playLeaveSound, playOwnerEntrySound } from '../utils/sound';
import { ProfileTierBadge, SapphireAvatar } from './SapphireAvatar';
import {
  ALL_KHEIMTNA_STICKERS,
  KHEIMTNA_STICKER_CATEGORIES,
  KheimtnaStickerArt,
  formatStickerPreview,
  getKheimtnaSticker,
  getStickersByCategory,
  type KheimtnaStickerCategoryId,
} from './KheimtnaStickers';
import {
  ROOM_BACKGROUND_PRESETS,
  RoomBackdrop,
  getRoomCategoryStyle,
} from './RoomCountryArtworks';
import {
  ChatBoxBackdrop,
  DEFAULT_CHAT_BG_COLOR,
  DEFAULT_CHAT_BG_IMAGE,
  DEFAULT_CHAT_BG_OPACITY,
  isLightBackgroundHex,
  sanitizeReadableColorOnChatSurface,
} from './ChatBoxBackdrop';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import type {
  ChatFrameItem,
  ChatMessage,
  CompetitionItem,
  GiftItem,
  ModeratorDurationLimits,
  PhrasePackItem,
  ProfilePackageItem,
  RolePresetItem,
  RoomItem,
  RoomOnlineMember,
} from '../types/kheimtna';

const CATEGORIES = [
  'الكل',
  'الدول العربية',
  'السوالف العامة',
  'مجالس البر',
  'المجالس الهادئة',
  'مجالس الأصدقاء',
  'المسابقات',
  'المجالس الخاصة',
];

const ROOMS_PER_PAGE = 15; // Wider 3-column showcase grid (1 col mobile / 2 col tablet / 3 col desktop)

const SMILEY_GROUPS: Array<{ label: string; items: string[] }> = [
  {
    label: 'مشاعر وترحيب',
    items: ['😊', '😄', '😁', '😂', '🤣', '😍', '🥰', '😘', '🤗', '🤝', '👏', '🙏', '🤲', '✨', '🌹', '💐', '❤️', '🧡', '💛', '💚', '💙', '🤍'],
  },
  {
    label: 'خيمتنا والتراث',
    items: ['⛺', '☕', '🫖', '🐪', '🦅', '🌴', '🔥', '🏜️', '🌙', '⭐', '🌟', '🕯️', '🥁', '🪕', '🧿', '🕌'],
  },
  {
    label: 'فخامة واحتفال',
    items: ['👑', '💎', '🏆', '🥇', '🎖️', '🎉', '🎊', '🎈', '🎁', '🪄', '💫', '⚡', '💯', '👌', '👍', '🔥'],
  },
];

const STICKERS = [
  { id: 'coffee', label: 'فنجان قهوة', icon: '☕ حيّاكم على القهوة' },
  { id: 'tent', label: 'أهلاً بالخيمة', icon: '⛺ منورين خيمتنا' },
  { id: 'fire', label: 'شبة النار', icon: '🔥 شبة نار وسوالف' },
  { id: 'falcon', label: 'صقر الصحراء', icon: '🦅 كفو والله' },
  { id: 'crown', label: 'تاج الفخامة', icon: '👑 تحية ملكية' },
  { id: 'rose', label: 'وردة ترحيب', icon: '🌹 باقة ورد للجميع' },
  { id: 'dua', label: 'مساكم خير', icon: '🌙 مسّاكم الله بالخير' },
  { id: 'diamond', label: 'حضور ياقوتي', icon: '💎 حيّ الله الغالين' },
];

const ROOM_GIFT_CATEGORIES = ['الكل', 'بسيطة', 'فاخرة', 'رومانسية', 'بدوية', 'ملكية', 'أسطورية', 'نادرة'];

const PERMISSION_LABELS_AR: Record<string, string> = {
  'room.delete_messages': 'حذف رسائل الغرفة',
  'room.mute_members': 'كتم الأعضاء',
  'room.kick_members': 'طرد الأعضاء',
  'room.ban_members': 'حظر من الغرفة',
  'room.pin_messages': 'تثبيت الرسائل',
  'room.post_announcements': 'نشر إعلانات الغرفة',
  'room.manage_members': 'إدارة أعضاء الغرفة',
  'room.view_reports': 'عرض بلاغات الغرفة',
  'messages.delete': 'حذف الرسائل العام',
  'messages.pin': 'تثبيت الرسائل العام',
  'users.mute': 'كتم المستخدمين',
  'users.kick': 'طرد المستخدمين',
  'users.ban': 'حظر المستخدمين',
  'users.view': 'عرض المستخدمين',
  'users.edit': 'تعديل بيانات الأعضاء',
  'rooms.create_public': 'إنشاء غرف عامة',
  'rooms.manage': 'إدارة الغرف',
  'radio.manage': 'إدارة الراديو',
  'competitions.manage': 'إدارة المسابقات',
  'roles.manage': 'إدارة الرتب والصلاحيات',
  'admin.panel': 'لوحة الإدارة',
};

type OnlineMember = RoomOnlineMember;

function sortOnlineMembers(list: OnlineMember[]): OnlineMember[] {
  return [...list].sort((a, b) => {
    const ownerDiff = (b.is_site_owner === 1 ? 1 : 0) - (a.is_site_owner === 1 ? 1 : 0);
    if (ownerDiff !== 0) return ownerDiff;
    const rankA = typeof a.role_sort_order === 'number' ? a.role_sort_order : 9999;
    const rankB = typeof b.role_sort_order === 'number' ? b.role_sort_order : 9999;
    if (rankA !== rankB) return rankA - rankB;
    const roomOwnerDiff = (b.is_room_owner === 1 ? 1 : 0) - (a.is_room_owner === 1 ? 1 : 0);
    if (roomOwnerDiff !== 0) return roomOwnerDiff;
    const modA = (a.room_permissions?.length || 0) > 0 || Boolean(a.room_mod_rank_name) ? 1 : 0;
    const modB = (b.room_permissions?.length || 0) > 0 || Boolean(b.room_mod_rank_name) ? 1 : 0;
    if (modB !== modA) return modB - modA;
    return (a.display_name || '').localeCompare(b.display_name || '', 'ar');
  });
}

function getSafeCustomFontColor(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return undefined;
  if (trimmed.toUpperCase() === '#F5EFE6') return undefined;
  return trimmed;
}

export function RoomsPage() {
  const { user, navigate, siteSettings, wsSubscribe, activeTemplate } = useApp();
  const layoutMode = activeTemplate.layoutMode;
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [filterCat, setFilterCat] = useState('الكل');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('السوالف العامة');
  const [backgroundPreset, setBackgroundPreset] = useState('royal-majlis');
  const [roomFlag, setRoomFlag] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState('');

  const roomBgGlobalEnabled = siteSettings.room_backgrounds_enabled !== 'false';

  const loadRooms = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiFetch<{ rooms: RoomItem[] }>('/api/rooms');
      setRooms(data.rooms || []);
    } catch {
      // ignore
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, [user?.id]);

  useEffect(() => {
    const unsub = wsSubscribe((event) => {
      if (event === 'rooms:updated' || event === 'room:settings' || event === 'settings:updated') {
        loadRooms(true);
      }
    });
    return unsub;
  }, [wsSubscribe]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterCat]);

  const canCreatePublic =
    user && (user.is_site_owner === 1 || user.permissions.includes('rooms.create_public'));
  const canCreatePrivate = user && user.is_site_owner === 1;

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          category,
          is_private: isPrivate,
          flag: roomFlag || undefined,
          background_preset: backgroundPreset || undefined,
        }),
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      setRoomFlag('');
      setBackgroundPreset('royal-majlis');
      await loadRooms();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const filtered = filterCat === 'الكل' ? rooms : rooms.filter((r) => r.category === filterCat);
  const totalPages = Math.max(1, Math.ceil(filtered.length / ROOMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRooms = filtered.slice((safePage - 1) * ROOMS_PER_PAGE, safePage * ROOMS_PER_PAGE);

  const renderCategoryButton = (cat: string, vertical = false) => {
    const catStyle = getRoomCategoryStyle(cat);
    const isActive = filterCat === cat;
    if (layoutMode === 'diwaniya-stream' && !vertical) {
      return (
        <button
          key={cat}
          onClick={() => setFilterCat(cat)}
          className={`px-3.5 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            isActive
              ? 'border-[#D4AF37] text-[#D4AF37] bg-[#14100C]'
              : 'border-transparent text-[#D9C3A3] hover:text-[#F5EFE6]'
          }`}
        >
          {catStyle.icon}
          <span>{catStyle.label}</span>
        </button>
      );
    }
    return (
      <button
        key={cat}
        onClick={() => setFilterCat(cat)}
        className={`${
          vertical ? 'w-full justify-between px-3 py-2.5' : 'px-3.5 py-2 shrink-0'
        } rounded-xl text-xs font-bold whitespace-nowrap border transition-all inline-flex items-center gap-1.5 ${
          isActive
            ? `${catStyle.activeBg} ${catStyle.activeText}`
            : `${catStyle.inactiveBorder} ${catStyle.inactiveText}`
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          {catStyle.icon}
          <span className="truncate">{catStyle.label}</span>
        </span>
        {vertical && (
          <span className="text-[10px] font-mono-nums opacity-75">
            {cat === 'الكل' ? rooms.length : rooms.filter((r) => r.category === cat).length}
          </span>
        )}
      </button>
    );
  };

  const renderRoomsHeaderControls = (hideTabsOnDesktop = false) => (
    <div
      className={`flex items-center justify-between gap-2.5 mb-5 ${
        layoutMode === 'diwaniya-stream' ? 'border-b border-[#D4AF37]/20 pb-0' : ''
      }`}
    >
      <div
        className={`${hideTabsOnDesktop ? 'flex lg:hidden' : 'flex'} items-center gap-2 overflow-x-auto ${
          layoutMode === 'diwaniya-stream' ? 'pb-0' : 'pb-1.5'
        } flex-1`}
      >
        {CATEGORIES.map((cat) => renderCategoryButton(cat, false))}
      </div>
      {hideTabsOnDesktop && (
        <div className="hidden lg:flex items-center gap-2 text-xs text-[#D9C3A3]">
          <strong className="text-sm text-[#F5EFE6]">{filterCat}</strong>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{filtered.length} غرفة</span>
        </div>
      )}
      {(canCreatePublic || canCreatePrivate) && (
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] shrink-0 whitespace-nowrap shadow-md"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">إنشاء غرفة جديدة</span>
          <span className="sm:hidden">إنشاء</span>
        </button>
      )}
    </div>
  );

  const renderRoomCard = (room: RoomItem) => {
    const catStyle = getRoomCategoryStyle(room.category);
    const modsCount = room.moderators_count ?? 0;

    if (layoutMode === 'sidebar-rail') {
      return (
        <div
          key={room.id}
          className="group rounded-2xl overflow-hidden bg-[#14100C] border border-[#D4AF37]/25 hover:border-[#D4AF37]/75 transition-all flex flex-col sm:flex-row"
        >
          <div className="relative h-36 sm:h-auto sm:w-48 shrink-0 bg-[#1C1610] overflow-hidden">
            <RoomBackdrop room={room} mode="card" globalEnabled={roomBgGlobalEnabled} />
            <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-1.5 z-10">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold backdrop-blur-md ${catStyle.badgeBg}`}>
                {catStyle.icon}
                <span className="truncate">{room.category}</span>
              </span>
              {room.flag && <span className="text-lg leading-none">{room.flag}</span>}
            </div>
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#F5EFE6] truncate flex items-center gap-1.5">
                  {room.is_private === 1 && <Lock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
                  <span className="truncate">{room.name}</span>
                </h3>
                <span className="text-[11px] font-bold text-emerald-400 tabular-nums shrink-0">{room.online_count} متصل</span>
              </div>
              <p className="text-xs text-[#D9C3A3] line-clamp-2 mt-1">
                {room.description || 'مجلس تفاعلي للدردشة والصحبة الطيبة.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D4AF37]/15">
              <div className="flex items-center gap-3 text-[11px] text-[#D9C3A3] tabular-nums">
                <span>المالك: <strong className="text-[#D4AF37]">{room.owner_name || 'المنصة'}</strong></span>
                <span>{modsCount} مشرف</span>
                <span>{room.message_count} رسالة</span>
              </div>
              <button
                onClick={() => navigate(user ? 'chat' : 'login', { roomId: room.id })}
                className="px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:brightness-110 whitespace-nowrap"
              >
                دخول الغرفة
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (layoutMode === 'editorial-split') {
      return (
        <div
          key={room.id}
          className="group rounded-2xl overflow-hidden bg-[#14100C] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all flex flex-col md:flex-row items-stretch"
        >
          <div className="relative h-40 md:h-auto md:w-64 lg:w-72 shrink-0 bg-[#1C1610] overflow-hidden">
            <RoomBackdrop room={room} mode="card" globalEnabled={roomBgGlobalEnabled} />
            <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold backdrop-blur-md ${catStyle.badgeBg}`}>
                {catStyle.icon}
                <span>{room.category}</span>
              </span>
            </div>
          </div>
          <div className="flex-1 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                {room.flag && <span className="text-xl leading-none">{room.flag}</span>}
                <h3 className="font-display text-lg font-bold text-[#F5EFE6] truncate">{room.name}</h3>
                {room.is_private === 1 && <Lock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
              </div>
              <p className="text-xs sm:text-sm text-[#D9C3A3] line-clamp-2 leading-relaxed">
                {room.description || 'مجلس تفاعلي للدردشة والصحبة الطيبة.'}
              </p>
              <p className="text-[11px] text-[#D9C3A3]/80 mt-2">
                إشراف المالك: <strong className="text-[#D4AF37]">{room.owner_name || 'المنصة'}</strong>
              </p>
            </div>
            <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0 border-t md:border-t-0 md:border-r border-[#D4AF37]/15 pt-3 md:pt-0 md:pr-5">
              <div className="flex items-center gap-4 text-xs text-[#D9C3A3] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <strong className="text-[#F5EFE6]">{room.online_count}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  <strong className="text-[#F5EFE6]">{modsCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <strong className="text-[#F5EFE6]">{room.message_count}</strong>
                </span>
              </div>
              <button
                onClick={() => navigate(user ? 'chat' : 'login', { roomId: room.id })}
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:brightness-110 whitespace-nowrap"
              >
                دخول المجلس
              </button>
            </div>
          </div>
        </div>
      );
    }

    const compactCard = layoutMode === 'floating-dock';
    return (
      <div
        key={room.id}
        className="group rounded-2xl overflow-hidden bg-[#14100C] border border-[#D4AF37]/25 hover:border-[#D4AF37]/75 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(0,0,0,0.48)] transition-all flex flex-col"
      >
        <div className={`relative ${compactCard ? 'h-32 sm:h-36' : 'h-36 sm:h-44'} bg-[#1C1610] overflow-hidden`}>
          <RoomBackdrop room={room} mode="card" globalEnabled={roomBgGlobalEnabled} />

          <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2 z-10">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold backdrop-blur-md ${catStyle.badgeBg}`}
            >
              {catStyle.icon}
              <span>{room.category}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {room.is_private === 1 && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/65 border border-[#D4AF37]/40 text-[#FDE047] text-[11px] font-bold backdrop-blur-md">
                  <Lock className="w-3 h-3" />
                  <span>خاصة</span>
                </span>
              )}
              {room.flag && (
                <span
                  className="w-8 h-8 rounded-lg bg-black/55 border border-white/15 backdrop-blur-md flex items-center justify-center text-xl leading-none shadow"
                  aria-hidden="true"
                >
                  {room.flag}
                </span>
              )}
            </div>
          </div>

          <div className="absolute bottom-3 right-3.5 left-3.5 flex items-end justify-between gap-2 z-10">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-[#F5EFE6] drop-shadow-md flex items-center gap-1.5 truncate">
                <span className="truncate">{room.name}</span>
              </h3>
              <p className="text-[11px] text-[#E6D5B8]/90 truncate mt-0.5">
                المالك: <span className="text-[#FDE047] font-semibold">{room.owner_name || 'المنصة'}</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/65 border border-white/15 text-[11px] font-bold text-[#F5EFE6] tabular-nums shrink-0 backdrop-blur-md">
              <span
                className={`w-2 h-2 rounded-full ${
                  room.online_count > 0 ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]' : 'bg-white/35'
                }`}
              />
              <span>{room.online_count} متصل</span>
            </span>
          </div>
        </div>

        <div className="p-4 flex-1 flex flex-col gap-3">
          <p className="text-xs sm:text-[13px] text-[#D9C3A3] line-clamp-2 leading-relaxed min-h-[2.4rem]">
            {room.description || 'مجلس تفاعلي للدردشة والصحبة الطيبة.'}
          </p>

          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#D4AF37]/15 text-xs text-[#D9C3A3] tabular-nums">
            <span className="inline-flex items-center gap-1.5" title="عدد المتواجدين حالياً">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <strong className="text-[#F5EFE6]">{room.online_count}</strong>
              <span>مستخدم</span>
            </span>
            <span className="inline-flex items-center gap-1.5" title="عدد المشرفين المعينين بالغرفة">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <strong className="text-[#F5EFE6]">{modsCount}</strong>
              <span>مشرف</span>
            </span>
            <span className="inline-flex items-center gap-1.5" title="إجمالي الرسائل">
              <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <strong className="text-[#F5EFE6]">{room.message_count}</strong>
              <span>رسالة</span>
            </span>
          </div>

          <button
            onClick={() => navigate(user ? 'chat' : 'login', { roomId: room.id })}
            className="mt-auto w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#C69C2E] text-[#0B0907] text-xs sm:text-sm font-bold hover:brightness-110 transition-all shadow-md whitespace-nowrap"
          >
            دخول الغرفة
          </button>
        </div>
      </div>
    );
  };

  const roomsGridClass =
    layoutMode === 'editorial-split'
      ? 'flex flex-col gap-3.5'
      : layoutMode === 'floating-dock'
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
      : layoutMode === 'diwaniya-stream' || layoutMode === 'sidebar-rail'
      ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
      : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5';

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className={layoutMode === 'sidebar-rail' ? 'flex flex-col lg:flex-row gap-5 items-start' : ''}>
        {layoutMode === 'sidebar-rail' && (
          <aside className="hidden lg:flex w-56 shrink-0 flex-col gap-1.5 p-3 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 sticky top-20">
            <p className="text-[11px] font-bold text-[#D4AF37] px-1 mb-1">فئات المجالس</p>
            {CATEGORIES.map((cat) => renderCategoryButton(cat, true))}
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full">
          {renderRoomsHeaderControls(layoutMode === 'sidebar-rail')}

          {loading ? (
            <div className={roomsGridClass}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-52 rounded-2xl bg-[#14100C] animate-pulse border border-[#D4AF37]/15" />
              ))}
            </div>
          ) : paginatedRooms.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-[#14100C] border border-[#D4AF37]/15 text-sm text-[#D9C3A3]">
              لا توجد غرف متاحة في هذا التصنيف حالياً.
            </div>
          ) : (
            <>
              <div className={roomsGridClass}>{paginatedRooms.map(renderRoomCard)}</div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-6">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="px-3.5 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs font-bold text-[#F5EFE6] disabled:opacity-40 flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" /> السابق
                  </button>
                  <span className="text-xs text-[#D9C3A3] tabular-nums">
                    الصفحة {safePage} من {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="px-3.5 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 text-xs font-bold text-[#F5EFE6] disabled:opacity-40 flex items-center gap-1"
                  >
                    التالي <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md glass-majlis-strong rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#F5EFE6]">إنشاء غرفة جديدة</h3>
              <button onClick={() => setShowCreate(false)} className="text-[#D9C3A3]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createRoom} className="flex flex-col gap-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسم الغرفة"
                required
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="وصف مختصر للغرفة"
                rows={2}
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm"
              >
                {CATEGORIES.filter((c) => c !== 'الكل').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={backgroundPreset}
                onChange={(e) => {
                  const key = e.target.value;
                  setBackgroundPreset(key);
                  const found = ROOM_BACKGROUND_PRESETS.find((p) => p.key === key);
                  if (found && key.length === 2) setRoomFlag(found.flag);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-sm"
              >
                {ROOM_BACKGROUND_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.flag} خلفية: {p.label}
                  </option>
                ))}
              </select>
              {canCreatePrivate && (
                <label className="flex items-center gap-2 text-xs text-[#D9C3A3] py-1">
                  <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
                  غرفة خاصة (حصري لمالك الموقع)
                </label>
              )}
              {error && <p className="text-xs text-rose-300">{error}</p>}
              <button type="submit" className="mt-2 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-sm font-bold">
                إنشاء الغرفة
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatPage() {
  const {
    user,
    activeRoomId,
    navigate,
    wsSend,
    wsSubscribe,
    pushCelebration,
    refreshAuth,
    siteSettings,
    fontFamily,
    fontSize,
    fontColor,
    updateAppearance,
    openPmBoxWithUser,
    activeTemplate,
  } = useApp();
  const chatLayoutMode = activeTemplate.layoutMode;
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [roomInfo, setRoomInfo] = useState<RoomItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pinned, setPinned] = useState<ChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineMember[]>([]);
  const [myRoomPerms, setMyRoomPerms] = useState<string[]>([]);
  const [myModLimits, setMyModLimits] = useState<ModeratorDurationLimits>({
    maxKickMinutes: 0,
    maxBanMinutes: 0,
    maxMuteMinutes: 0,
    unlimited: false,
  });
  const [inRoomGiftQty, setInRoomGiftQty] = useState<number>(1);
  const [roomModBusy, setRoomModBusy] = useState(false);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [selectedEffect, setSelectedEffect] = useState<string>('');
  const [selectedChatFrame, setSelectedChatFrame] = useState<string>('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [smileyTab, setSmileyTab] = useState(0);
  const [customStickerCat, setCustomStickerCat] = useState<KheimtnaStickerCategoryId>('ai');
  const [stickerSearch, setStickerSearch] = useState('');
  const [showPhrasesDrawer, setShowPhrasesDrawer] = useState(false);
  const [showFramesDrawer, setShowFramesDrawer] = useState(false);
  const [showFontControls, setShowFontControls] = useState(false);
  const [phrasePacks, setPhrasePacks] = useState<PhrasePackItem[]>([]);
  const [chatFramesList, setChatFramesList] = useState<ChatFrameItem[]>([]);
  const [rolesPresets, setRolesPresets] = useState<RolePresetItem[]>([]);
  const [activePackId, setActivePackId] = useState<number | null>(null);

  // Left-side Online Users box toggled by an icon across desktop & mobile
  const [showOnlineBox, setShowOnlineBox] = useState(false);
  const [showRoomTools, setShowRoomTools] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<number, string>>({});
  const [muteNotifs, setMuteNotifs] = useState(false);
  const [error, setError] = useState('');

  // Member Click Action Modal (Kick, Ban/Unban, Mute/Unmute + duration, Gift, Report, Warn, Send Coins)
  const [selectedMember, setSelectedMember] = useState<OnlineMember | null>(null);
  const [modDuration, setModDuration] = useState<number>(30);
  const [actionReason, setActionReason] = useState('');
  const [coinAmount, setCoinAmount] = useState<string>('50');
  const [memberActionBusy, setMemberActionBusy] = useState(false);

  // In-Room Store Gift & Action Modal (opened when clicking username in chat or online sidebar)
  const [giftTarget, setGiftTarget] = useState<{ id: number; name: string; username?: string } | null>(null);
  const [inRoomStoreTab, setInRoomStoreTab] = useState<'gifts' | 'coins' | 'packages'>('gifts');
  const [inRoomGiftCat, setInRoomGiftCat] = useState<string>('الكل');
  const [inRoomGiftSearch, setInRoomGiftSearch] = useState<string>('');
  const [inRoomCoinsAmt, setInRoomCoinsAmt] = useState<string>('50');
  const [giftsList, setGiftsList] = useState<GiftItem[]>([]);
  const [profilePackages, setProfilePackages] = useState<ProfilePackageItem[]>([]);
  const [ownedTiers, setOwnedTiers] = useState<string[]>([]);
  const [giftSending, setGiftSending] = useState(false);

  // Quick Song Request Modal inside Room
  const [showSongReqModal, setShowSongReqModal] = useState(false);
  const [songReqTitle, setSongReqTitle] = useState('');
  const [songReqArtist, setSongReqArtist] = useState('');
  const [songReqDedication, setSongReqDedication] = useState('');
  const [songReqBusy, setSongReqBusy] = useState(false);

  // 1.5s Anti-Spam Cooldown
  const [sendCooldownUntil, setSendCooldownUntil] = useState(0);
  const [cooldownLeftMs, setCooldownLeftMs] = useState(0);

  // Top-of-room Contest Announcement + Winner Showcase
  const [roomContestBanner, setRoomContestBanner] = useState<{
    activeCompetition: CompetitionItem | null;
    latestApprovedWinner: CompetitionItem | null;
    serverNowMs: number;
  } | null>(null);
  const [contestClockOffsetMs, setContestClockOffsetMs] = useState(0);
  const [bannerNowMs, setBannerNowMs] = useState(Date.now());
  const [contestQuizOpen, setContestQuizOpen] = useState<CompetitionItem | null>(null);
  const [contestAnswers, setContestAnswers] = useState<Record<string, number>>({});
  const [contestQuizBusy, setContestQuizBusy] = useState(false);
  const [contestQuizError, setContestQuizError] = useState('');

  // Room Tools Modal States
  const [announcementInput, setAnnouncementInput] = useState('');
  const [inviteUserId, setInviteUserId] = useState('');
  const [modUserId, setModUserId] = useState('');
  const [modRoleId, setModRoleId] = useState<string>('');
  const [modRankName, setModRankName] = useState('مشرف غرفة');
  const [modRankColor, setModRankColor] = useState('#38BDF8');
  const [modDurationDays, setModDurationDays] = useState<number>(30);
  const [modPerms, setModPerms] = useState<string[]>(['room.delete_messages', 'room.mute_members']);
  const [roomAds, setRoomAds] = useState<Array<{ id: number; title: string; body: string }>>([]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadPhrasePacks = async () => {
    try {
      const d = await apiFetch<{ packs: PhrasePackItem[] }>('/api/phrase-packs');
      const all = d.packs || [];
      setPhrasePacks(all);
      const firstOwned = all.find((p) => p.owned);
      if (firstOwned && !activePackId) setActivePackId(firstOwned.id);
    } catch {
      // ignore
    }
  };

  const loadRoomContestBanner = async (roomIdNum: number) => {
    try {
      const d = await apiFetch<{
        activeCompetition: CompetitionItem | null;
        latestApprovedWinner: CompetitionItem | null;
        serverNowMs: number;
      }>(`/api/competitions/room-banner/${roomIdNum}`);
      setRoomContestBanner(d);
      if (d.serverNowMs) {
        const offset = d.serverNowMs - Date.now();
        setContestClockOffsetMs(offset);
        setBannerNowMs(Date.now() + offset);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (sendCooldownUntil <= Date.now()) {
      setCooldownLeftMs(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, sendCooldownUntil - Date.now());
      setCooldownLeftMs(left);
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [sendCooldownUntil]);

  useEffect(() => {
    const id = setInterval(() => {
      setBannerNowMs(Date.now() + contestClockOffsetMs);
    }, 1000);
    return () => clearInterval(id);
  }, [contestClockOffsetMs]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ rooms: RoomItem[] }>('/api/rooms').then((d) => setRooms(d.rooms || [])).catch(() => {});
    apiFetch<{ gifts: GiftItem[] }>('/api/gifts').then((d) => setGiftsList(d.gifts || [])).catch(() => {});
    apiFetch<{ packages: ProfilePackageItem[]; ownedTiers: string[] }>('/api/store/profile-packages')
      .then((d) => {
        setProfilePackages(d.packages || []);
        setOwnedTiers(d.ownedTiers || []);
      })
      .catch(() => {});
    apiFetch<{ ads: Array<{ id: number; title: string; body: string }> }>('/api/ads/active?placement=rooms')
      .then((d) => setRoomAds(d.ads || []))
      .catch(() => {});
    apiFetch<{ frames: ChatFrameItem[] }>('/api/store/chat-frames')
      .then((d) => setChatFramesList(d.frames || []))
      .catch(() => {});
    apiFetch<{ roles: RolePresetItem[] }>('/api/roles/presets')
      .then((d) => setRolesPresets(d.roles || []))
      .catch(() => {});
    loadPhrasePacks();
    const defFx = user.effects.find((e) => e.is_default === 1);
    if (defFx) setSelectedEffect(defFx.effect_key);
    try {
      const savedFrame = localStorage.getItem(`kheimtna_chat_frame_${user.id}`);
      if (savedFrame) {
        const ownedReady = user.ownedChatFrames || [];
        if (ownedReady.includes(savedFrame)) {
          setSelectedChatFrame(savedFrame);
        } else {
          setSelectedChatFrame('');
        }
      }
    } catch {
      // ignore storage failure
    }
  }, [user?.id, user?.ownedChatFrames]);

  useEffect(() => {
    if (!user) return;
    setError('');
    setMessages([]);
    loadRoomContestBanner(activeRoomId);
    Promise.all([
      apiFetch<{
        room: RoomItem;
        pinned: ChatMessage[];
        myRoomPerms: string[];
        myModLimits?: ModeratorDurationLimits;
        onlineUsers: OnlineMember[];
      }>(
        `/api/rooms/${activeRoomId}`
      ),
      apiFetch<{ messages: ChatMessage[] }>(`/api/rooms/${activeRoomId}/messages?limit=5`),
    ])
      .then(([info, hist]) => {
        setRoomInfo(info.room);
        setPinned(info.pinned || []);
        setMyRoomPerms(info.myRoomPerms || []);
        if (info.myModLimits) setMyModLimits(info.myModLimits);
        setOnlineUsers(sortOnlineMembers(info.onlineUsers || []));
        setAnnouncementInput(info.room?.announcement || '');
        setMessages((hist.messages || []).slice(-5));
        wsSend('room:join', { roomId: activeRoomId });
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      })
      .catch((err) => setError((err as Error).message));

    return () => {
      wsSend('room:leave');
    };
  }, [activeRoomId, user?.id, wsSend]);

  useEffect(() => {
    const unsub = wsSubscribe((event, payload) => {
      if (event === 'message:new') {
        const msg = payload as ChatMessage;
        if (msg.room_id === activeRoomId) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        }
      } else if (event === 'message:deleted') {
        const { id } = payload as { id: number };
        setMessages((prev) => prev.filter((m) => m.id !== id));
      } else if (event === 'message:updated') {
        const { id, content, is_edited } = payload as { id: number; content: string; is_edited: number };
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content, is_edited } : m)));
      } else if (event === 'message:pinned') {
        apiFetch<{ pinned: ChatMessage[] }>(`/api/rooms/${activeRoomId}`)
          .then((d) => setPinned(d.pinned || []))
          .catch(() => {});
      } else if (event === 'room:presence') {
        const p = payload as { roomId: number; users: OnlineMember[] };
        if (p.roomId === activeRoomId) setOnlineUsers(sortOnlineMembers(p.users || []));
      } else if (event === 'room:announcement') {
        const p = payload as { roomId: number; announcement: string };
        if (p.roomId === activeRoomId) {
          setRoomInfo((prev) => (prev ? { ...prev, announcement: p.announcement } : prev));
        }
      } else if (event === 'room:cleared') {
        const p = payload as { roomId: number };
        if (p.roomId === activeRoomId) {
          setMessages((prev) => prev.filter((m) => m.is_pinned === 1));
        }
      } else if (event === 'rooms:updated') {
        apiFetch<{ rooms: RoomItem[] }>('/api/rooms').then((d) => setRooms(d.rooms || [])).catch(() => {});
        apiFetch<{ room: RoomItem }>(`/api/rooms/${activeRoomId}`)
          .then((d) => {
            if (d.room) setRoomInfo(d.room);
          })
          .catch(() => {});
      } else if (event === 'room:settings') {
        const p = payload as {
          roomId: number;
          name?: string;
          description?: string;
          flag?: string;
          image_url?: string;
          background_preset?: string;
          background_enabled?: number;
          is_locked?: number;
          slow_mode_seconds?: number;
        };
        if (p.roomId === activeRoomId) {
          setRoomInfo((prev) =>
            prev
              ? {
                  ...prev,
                  name: typeof p.name === 'string' ? p.name : prev.name,
                  description: typeof p.description === 'string' ? p.description : prev.description,
                  flag: typeof p.flag === 'string' ? p.flag : prev.flag,
                  image_url: typeof p.image_url === 'string' ? p.image_url : prev.image_url,
                  background_preset: typeof p.background_preset === 'string' ? p.background_preset : prev.background_preset,
                  background_enabled: typeof p.background_enabled === 'number' ? p.background_enabled : prev.background_enabled,
                  is_locked: typeof p.is_locked === 'number' ? p.is_locked : prev.is_locked,
                  slow_mode_seconds:
                    typeof p.slow_mode_seconds === 'number' ? p.slow_mode_seconds : prev.slow_mode_seconds,
                }
              : prev
          );
        }
      } else if (event === 'room:warning') {
        const p = payload as { roomId: number; userId: number; reason: string };
        if (p.roomId === activeRoomId && p.userId === user?.id) {
          pushCelebration({ kind: 'info', title: 'تحذير إشرافي لك', subtitle: p.reason });
        }
      } else if (event === 'room:kicked') {
        const p = payload as { roomId: number; userId: number };
        if (p.roomId === activeRoomId && p.userId === user?.id) {
          pushCelebration({ kind: 'info', title: 'تنبيه الغرفة', subtitle: 'تم إخراجك من هذه الغرفة.' });
          navigate('rooms');
        }
      } else if (event === 'room:typing') {
        const p = payload as { roomId: number; userId: number; displayName: string; isTyping: boolean };
        if (p.roomId === activeRoomId && p.userId !== user?.id) {
          setTypingUsers((prev) => {
            const copy = { ...prev };
            if (p.isTyping) copy[p.userId] = p.displayName;
            else delete copy[p.userId];
            return copy;
          });
        }
      } else if (event === 'room:sound_event') {
        const p = payload as { kind: 'join' | 'leave' | 'owner_enter'; roomId: number; userId: number };
        if (p.roomId === activeRoomId && p.userId !== user?.id && !muteNotifs) {
          if (p.kind === 'join') playJoinSound();
          else if (p.kind === 'leave') playLeaveSound();
          else if (p.kind === 'owner_enter') playOwnerEntrySound();
        }
      } else if (event === 'gift:celebration' && !muteNotifs) {
        const g = payload as {
          senderName: string;
          receiverName: string;
          quantity?: number;
          totalPrice?: number;
          receiverShare?: number;
          gift: { name: string; icon: string; price?: number };
        };
        const qty = g.quantity && g.quantity > 1 ? g.quantity : 1;
        const total = g.totalPrice ?? (g.gift.price || 0) * qty;
        pushCelebration({
          kind: 'gift',
          icon: g.gift.icon,
          title: `${g.senderName} أهدى ${g.receiverName} (${g.gift.name}${qty > 1 ? ` ×${qty}` : ''})`,
          subtitle: `الإجمالي: ${total} عملة · للمستقبل +${g.receiverShare || 0} عملة (5%)`,
        });
      } else if (event === 'competition:updated' || event === 'competition:started' || event === 'competition:winner_approved') {
        loadRoomContestBanner(activeRoomId);
        if (event === 'competition:winner_approved') {
          const w = payload as { winnerUserId?: number; winnerName?: string; rewardCoins?: number; title?: string };
          if (w.winnerUserId === user?.id) {
            refreshAuth();
          }
          if (!muteNotifs && w.winnerName) {
            pushCelebration({
              kind: 'badge',
              title: `🏆 مبروك للفائز ${w.winnerName}!`,
              subtitle: `فاز بـ ${w.rewardCoins || 0} عملة في ${w.title || 'المسابقة'}`,
            });
          }
        }
      }
    });
    return unsub;
  }, [activeRoomId, user?.id, muteNotifs, wsSubscribe, pushCelebration, navigate, refreshAuth]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="glass-majlis-strong rounded-2xl p-8">
          <MessageSquare className="w-10 h-10 text-[#D4AF37] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#F5EFE6] mb-2">الدردشة المباشرة للأعضاء</h2>
          <p className="text-sm text-[#D9C3A3] mb-6">سجّل دخولك أو أنشئ حساباً جديداً للانضمام إلى المجالس والتفاعل مباشرة.</p>
          <button
            onClick={() => navigate('login')}
            className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0B0907] font-bold text-sm"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  const handleTyping = (val: string) => {
    setInputText(val);
    wsSend('typing', { isTyping: val.length > 0 });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      wsSend('typing', { isTyping: false });
    }, 2000);
  };

  const sendMessage = async (e?: React.FormEvent, stickerText?: string, phraseId?: number) => {
    if (e) e.preventDefault();
    const content = stickerText || inputText.trim();
    if (!content && !phraseId) return;
    if (!editingMsg && Date.now() < sendCooldownUntil) {
      const waitSec = ((sendCooldownUntil - Date.now()) / 1000).toFixed(1);
      setError(`يرجى الانتظار ${waitSec} ثانية قبل إرسال رسالة أخرى (معدل رسالة كل 1.5 ثانية).`);
      return;
    }
    setError('');
    try {
      if (editingMsg) {
        await apiFetch(`/api/rooms/${activeRoomId}/messages/${editingMsg.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ content }),
        });
        setEditingMsg(null);
      } else {
        await apiFetch(`/api/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            content,
            message_type: stickerText ? 'sticker' : 'text',
            reply_to_id: replyTo?.id || null,
            effect_key: selectedEffect || null,
            frame_css: selectedChatFrame || null,
            phrase_id: phraseId || null,
          }),
        });
        const slowMs = !canManageRoom && (roomInfo?.slow_mode_seconds || 0) > 0
          ? Math.round((roomInfo?.slow_mode_seconds || 0) * 1000)
          : 0;
        setSendCooldownUntil(Date.now() + Math.max(1500, slowMs));
      }
      if (!phraseId && !stickerText) setInputText('');
      setReplyTo(null);
      setShowEmoji(false);
      setShowPhrasesDrawer(false);
      setShowFramesDrawer(false);
      wsSend('typing', { isTyping: false });
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes('1.5') || msg.includes('الانتظار')) {
        setSendCooldownUntil(Date.now() + 1500);
      }
      setError(msg);
    }
  };

  const openRoomContestModal = async (comp: CompetitionItem) => {
    setContestQuizError('');
    try {
      await apiFetch(`/api/competitions/${comp.id}/join`, { method: 'POST' });
      setContestAnswers({});
      setContestQuizOpen(comp);
      loadRoomContestBanner(activeRoomId);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submitRoomContest = async () => {
    if (!contestQuizOpen || contestQuizBusy) return;
    setContestQuizBusy(true);
    setContestQuizError('');
    try {
      const res = await apiFetch<{ score: number; correctCount: number; totalQuestions: number }>(
        `/api/competitions/${contestQuizOpen.id}/submit`,
        { method: 'POST', body: JSON.stringify({ answers: contestAnswers }) }
      );
      setContestQuizOpen(null);
      await Promise.all([refreshAuth(), loadRoomContestBanner(activeRoomId)]);
      pushCelebration({
        kind: 'badge',
        title: `تم إرسال إجابتك! نتيجتك: ${res.score} نقطة`,
        subtitle: `أجبت إجابة صحيحة على ${res.correctCount} من ${res.totalQuestions} — بانتظار اعتماد الفائز في لوحة المسابقات`,
      });
    } catch (e) {
      setContestQuizError((e as Error).message);
    } finally {
      setContestQuizBusy(false);
    }
  };

  const deleteMessage = async (msgId: number) => {
    await apiFetch(`/api/rooms/${activeRoomId}/messages/${msgId}`, { method: 'DELETE' }).catch(() => {});
  };

  const togglePin = async (msg: ChatMessage) => {
    await apiFetch(`/api/rooms/${activeRoomId}/messages/${msg.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_pinned: msg.is_pinned === 0 }),
    }).catch(() => {});
    const info = await apiFetch<{ pinned: ChatMessage[] }>(`/api/rooms/${activeRoomId}`).catch(() => null);
    if (info) setPinned(info.pinned || []);
    setMessages((prev) => prev.map((x) => (x.id === msg.id ? { ...x, is_pinned: msg.is_pinned === 0 ? 1 : 0 } : x)));
  };

  const reportMsg = async (msg: ChatMessage) => {
    await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ targetUserId: msg.user_id, messageId: msg.id, roomId: activeRoomId, reason: 'مخالفة آداب المجلس' }),
    });
    pushCelebration({ kind: 'info', title: 'تم إرسال البلاغ', subtitle: 'ستقوم الإدارة بمراجعة الرسالة.' });
  };

  const runMemberModeration = async (action: 'mute' | 'unmute' | 'kick' | 'ban' | 'unban' | 'site_ban' | 'warn') => {
    if (!selectedMember || memberActionBusy) return;
    setMemberActionBusy(true);
    setError('');
    try {
      const timedActions = ['mute', 'kick', 'ban', 'site_ban'];
      await apiFetch(`/api/rooms/${activeRoomId}/moderation`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          targetUserId: selectedMember.id,
          durationMinutes: timedActions.includes(action) ? modDuration : 0,
          reason: actionReason.trim() || 'إجراء إشرافي',
        }),
      });
      const labels: Record<string, string> = {
        mute: `تم كتم ${selectedMember.display_name}`,
        unmute: `تم فك الكتم عن ${selectedMember.display_name}`,
        kick: `تم طرد ${selectedMember.display_name}`,
        ban: `تم حظر ${selectedMember.display_name} من الغرفة`,
        site_ban: `تم حظر ${selectedMember.display_name} من الموقع`,
        unban: `تم فك الحظر عن ${selectedMember.display_name}`,
        warn: `تم إرسال تحذير إلى ${selectedMember.display_name}`,
      };
      pushCelebration({ kind: 'info', title: labels[action], subtitle: 'تم تسجيل الإجراء وتنفيذه فوراً.' });
      setActionReason('');
      if (action === 'kick' || action === 'ban' || action === 'site_ban') setSelectedMember(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMemberActionBusy(false);
    }
  };

  const runRoomControl = async (action: 'clear_chat' | 'lock_room' | 'unlock_room' | 'slow_mode', slowModeSeconds?: number) => {
    if (roomModBusy) return;
    setRoomModBusy(true);
    setError('');
    try {
      await apiFetch(`/api/rooms/${activeRoomId}/moderation`, {
        method: 'POST',
        body: JSON.stringify({ action, slowModeSeconds }),
      });
      if (action === 'clear_chat') {
        setMessages((prev) => prev.filter((m) => m.is_pinned === 1));
        pushCelebration({ kind: 'info', title: 'تم مسح نص الغرفة', subtitle: 'تمت إزالة الرسائل غير المثبتة.' });
      } else if (action === 'lock_room') {
        setRoomInfo((prev) => (prev ? { ...prev, is_locked: 1 } : prev));
        pushCelebration({ kind: 'info', title: 'تم قفل الغرفة', subtitle: 'يستطيع المشرفون فقط الإرسال حالياً.' });
      } else if (action === 'unlock_room') {
        setRoomInfo((prev) => (prev ? { ...prev, is_locked: 0 } : prev));
        pushCelebration({ kind: 'info', title: 'تم فتح الغرفة', subtitle: 'عاد الإرسال متاحاً لجميع الأعضاء.' });
      } else if (action === 'slow_mode') {
        setRoomInfo((prev) => (prev ? { ...prev, slow_mode_seconds: slowModeSeconds || 0 } : prev));
        pushCelebration({
          kind: 'info',
          title: slowModeSeconds ? `تفعيل الوضع البطيء (${slowModeSeconds}ث)` : 'إيقاف الوضع البطيء',
          subtitle: 'تم تحديث إعداد الإرسال في الغرفة.',
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRoomModBusy(false);
    }
  };

  const sendCoinsToMember = async () => {
    if (!selectedMember || memberActionBusy) return;
    const amt = Math.floor(Number(coinAmount) || 0);
    if (amt < 1) {
      setError('أدخل مبلغ عملات صحيح أكبر من 0');
      return;
    }
    setMemberActionBusy(true);
    setError('');
    try {
      await apiFetch('/api/wallet/transfer', {
        method: 'POST',
        body: JSON.stringify({ receiverId: selectedMember.id, amount: amt, roomId: activeRoomId }),
      });
      await refreshAuth();
      pushCelebration({
        kind: 'gift',
        title: `تم إرسال ${amt} عملة`,
        subtitle: `وصل الرصيد إلى محفظة ${selectedMember.display_name}`,
      });
      setSelectedMember(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMemberActionBusy(false);
    }
  };

  const reportMemberFromBox = async () => {
    if (!selectedMember || memberActionBusy) return;
    setMemberActionBusy(true);
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedMember.id,
          roomId: activeRoomId,
          reason: actionReason.trim() || 'تبليغ عن سلوك في الغرفة',
        }),
      });
      pushCelebration({ kind: 'info', title: 'تم إرسال البلاغ للإدارة', subtitle: `تم التبليغ عن ${selectedMember.display_name}` });
      setActionReason('');
      setSelectedMember(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMemberActionBusy(false);
    }
  };

  const sendGift = async (giftId: number) => {
    if (!giftTarget || giftSending) return;
    const qty = Math.max(1, Math.min(99, Math.floor(Number(inRoomGiftQty) || 1)));
    setGiftSending(true);
    try {
      await apiFetch('/api/gifts/send', {
        method: 'POST',
        body: JSON.stringify({
          receiverId: giftTarget.id,
          giftId,
          quantity: qty,
          roomId: activeRoomId,
          idempotencyKey: `${user.id}-${giftTarget.id}-${giftId}-${qty}-${Date.now()}`,
        }),
      });
      await refreshAuth();
      setInRoomGiftQty(1);
      setGiftTarget(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGiftSending(false);
    }
  };

  const canManageRoom =
    user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.length > 0;
  const canMute = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.mute_members') || user.permissions.includes('users.mute');
  const canKick = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.kick_members') || user.permissions.includes('users.kick');
  const canBan = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.ban_members') || user.permissions.includes('users.ban');
  const canSiteBan = user.is_site_owner === 1 || user.permissions.includes('users.ban') || myRoomPerms.includes('users.ban');
  const canClearChat = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.clear_chat') || myRoomPerms.includes('room.delete_messages') || user.permissions.includes('rooms.clear_chat') || user.permissions.includes('messages.delete');
  const canLockRoom = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.lock') || user.permissions.includes('rooms.lock') || user.permissions.includes('rooms.manage_all');
  const canSlowMode = user.is_site_owner === 1 || roomInfo?.owner_id === user.id || myRoomPerms.includes('room.slow_mode') || user.permissions.includes('rooms.slow_mode') || user.permissions.includes('rooms.manage_all');

  const ownedPacks = phrasePacks.filter((p) => p.owned);
  const currentPack = ownedPacks.find((p) => p.id === activePackId) || ownedPacks[0] || null;

  const onlineIdSet = new Set(onlineUsers.map((o) => o.id));
  const FONT_SWATCHES = ['#F8FAFC', '#1B1610', '#E5B84B', '#34D399', '#38BDF8', '#FB7185', '#FACC15', '#C084FC'];

  const activeComp = roomContestBanner?.activeCompetition || null;
  const compIsLive = Boolean(activeComp && activeComp.start_at <= bannerNowMs && bannerNowMs < activeComp.end_at);

  const openInRoomStoreForUser = (target: { id: number; name: string; username?: string }, initialSubTab: 'gifts' | 'coins' | 'packages' = 'gifts') => {
    setError('');
    setInRoomStoreTab(initialSubTab);
    setGiftTarget(target);
  };

  const renderOnlineMemberCard = (u: OnlineMember) => {
    const isOwnerCard = u.is_site_owner === 1;
    return (
      <button
        key={u.id}
        type="button"
        onClick={() => {
          setError('');
          setActionReason('');
          setSelectedMember(u);
        }}
        className={`relative overflow-hidden w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors text-right ${
          isOwnerCard
            ? 'border-[#D4AF37]/65 bg-gradient-to-l from-[#2A1D0A]/90 via-[#19120A]/90 to-[#110D08]/95 shadow-[0_0_16px_rgba(229,184,75,0.2)]'
            : 'bg-[#0B0907]/85 border-[#D4AF37]/15 hover:border-[#D4AF37]/55'
        }`}
      >
        {/* Illustrated Desert Tent Backdrop behind Site Owner in Online Sidebar */}
        {isOwnerCard && (
          <svg
            viewBox="0 0 180 64"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
          >
            <path d="M90 6L12 58H168L90 6Z" fill="#D4AF37" fillOpacity="0.22" stroke="#FDE047" strokeOpacity="0.55" strokeWidth="1.2" />
            <path d="M68 58L90 24L112 58" fill="#F59E0B" fillOpacity="0.24" stroke="#FDE047" strokeOpacity="0.5" strokeWidth="1" />
            <path d="M0 60Q90 54 180 60" stroke="#B87333" strokeOpacity="0.55" strokeWidth="1.5" fill="none" />
            <circle cx="28" cy="14" r="2" fill="#FEF08A" />
            <circle cx="150" cy="16" r="1.5" fill="#FEF08A" />
          </svg>
        )}

        <div className="relative z-10 flex items-center gap-2 min-w-0">
          <SapphireAvatar
            src={u.avatar_url}
            name={u.display_name}
            hasDiamondFrame={u.has_diamond_frame}
            profileFrame={u.active_profile_frame}
            size="xs"
            isOnline={true}
          />
          <div className="min-w-0">
            <p
              className={`text-xs font-bold truncate flex items-center gap-1 ${isOwnerCard ? 'text-[#FDE047]' : ''}`}
              style={isOwnerCard ? undefined : { color: u.role_color || undefined }}
            >
              {isOwnerCard ? (
                <span className="owner-tent-nameplate text-[11px] truncate">⛺ {u.display_name}</span>
              ) : (
                <span className="truncate">{u.display_name}</span>
              )}
              {getFlagMeta(u.active_flag_code) && (
                <span className="text-xs leading-none shrink-0" title={getFlagMeta(u.active_flag_code)?.name}>
                  {getFlagMeta(u.active_flag_code)?.emoji}
                </span>
              )}
              <ProfileTierBadge tier={u.profile_tier} compact />
            </p>
            <div className="flex flex-wrap items-center gap-1">
              {u.role_badge_label && !isOwnerCard ? (
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${getModFlairClass(u.role_distinct_style) || 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35'}`}>
                  {u.role_badge_label}
                </span>
              ) : (
                <span className="text-[10px] text-[#D9C3A3] truncate">{u.role_name || 'عضو'}</span>
              )}
              <span className="text-[9px] text-[#D4AF37]/80 font-mono-nums shrink-0">#{u.public_id || u.id}</span>
              {u.room_mod_rank_name && (
                <span
                  className="px-1.5 py-0.2 rounded text-[9px] font-bold border shrink-0"
                  style={{
                    color: u.room_mod_rank_color || '#38BDF8',
                    borderColor: `${u.room_mod_rank_color || '#38BDF8'}55`,
                  }}
                >
                  {u.room_mod_rank_name}
                </span>
              )}
              {typeof u.reports_count === 'number' && u.reports_count > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[9px] font-bold font-mono-nums shrink-0">
                  بلاغات: {u.reports_count}
                </span>
              )}
            </div>
          </div>
        </div>
        <span className="relative z-10 text-[10px] font-bold text-[#D4AF37] shrink-0">خيارات</span>
      </button>
    );
  };

  return (
    <div
      className={`w-full flex-1 min-h-0 h-full overflow-hidden flex ${
        chatLayoutMode === 'editorial-split' ? 'flex-row lg:flex-row-reverse' : 'flex-row'
      } ${
        chatLayoutMode === 'floating-dock'
          ? 'px-0 sm:px-4 py-0 sm:py-2.5 gap-2 sm:gap-3'
          : 'px-0 sm:px-2 py-0 sm:py-1 gap-2'
      }`}
    >
      {/* Template 2: 3-Pane Desktop Quick Rooms Sidebar (Right side in RTL) */}
      {chatLayoutMode === 'sidebar-rail' && (
        <aside className="hidden lg:flex w-52 shrink-0 rounded-2xl bg-[#14100C] border border-[#D4AF37]/20 p-2.5 flex-col h-full">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#D4AF37]/15">
            <span className="text-xs font-bold text-[#D4AF37]">التبديل السريع للغرف</span>
            <span className="text-[10px] font-mono-nums text-[#D9C3A3]">{rooms.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col gap-1">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => navigate('chat', { roomId: r.id })}
                className={`w-full px-2.5 py-2 rounded-xl text-right text-xs flex items-center justify-between gap-2 transition-colors ${
                  r.id === activeRoomId
                    ? 'bg-[#D4AF37] text-[#0B0907] font-extrabold'
                    : 'bg-[#0B0907]/70 text-[#F5EFE6] hover:bg-white/10'
                }`}
              >
                <span className="truncate flex items-center gap-1.5">
                  {r.flag && <span className="shrink-0">{r.flag}</span>}
                  <span className="truncate">{r.name}</span>
                </span>
                <span className={`text-[10px] font-mono-nums shrink-0 ${r.id === activeRoomId ? 'text-[#0B0907]' : 'text-emerald-400'}`}>
                  {r.online_count}
                </span>
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* Main Full-Screen Chat Container */}
      <div
        className={`flex-1 flex flex-col bg-[#14100C] border-t sm:border border-[#D4AF37]/20 overflow-hidden h-full min-w-0 min-h-0 ${
          chatLayoutMode === 'floating-dock' ? 'rounded-none sm:rounded-3xl shadow-2xl' : 'rounded-none sm:rounded-2xl'
        }`}
      >
        {/* Room Header (2 clean non-overlapping rows on phones, single compact bar on sm+) */}
        <div className="shrink-0 px-2 sm:px-4 py-1.5 sm:py-2 border-b border-[#D4AF37]/15 bg-[#110D0A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          {/* Right side (Row 1 on mobile): Back button, Room Title / Switcher, and Mobile Online Users button */}
          <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0 sm:flex-1">
            <button
              type="button"
              onClick={() => navigate('rooms')}
              className="sm:hidden h-8 w-8 flex items-center justify-center rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-[#D4AF37] shrink-0"
              title="العودة إلى قائمة الغرف"
              aria-label="العودة إلى قائمة الغرف"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Mobile: Seamless quick room switcher showing full active room name */}
            <div className="sm:hidden flex items-center gap-1 min-w-0 flex-1">
              {roomInfo?.is_private === 1 && <Lock className="w-3 h-3 text-[#D4AF37] shrink-0" />}
              <select
                value={activeRoomId}
                onChange={(e) => navigate('chat', { roomId: Number(e.target.value) })}
                className="w-full h-8 px-2 rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-xs font-bold text-[#F5EFE6] truncate focus:outline-none focus:border-[#D4AF37]"
                aria-label="التبديل السريع بين الغرف"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.flag ? `${r.flag} ` : ''}{r.name} ({r.online_count})
                  </option>
                ))}
              </select>
            </div>

            {/* Tablet / Desktop: Current Room Title + Announcement */}
            <div className="hidden sm:block min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {roomInfo?.flag && <span className="text-lg leading-none shrink-0">{roomInfo.flag}</span>}
                <h1 className="text-sm font-bold text-[#F5EFE6] truncate">{roomInfo?.name || 'المجلس'}</h1>
                {roomInfo?.is_private === 1 && <Lock className="w-3 h-3 text-[#D4AF37] shrink-0" />}
              </div>
              <p className="text-[10px] text-[#D9C3A3] truncate">{roomInfo?.announcement || roomInfo?.description}</p>
            </div>

            {/* Tablet / Desktop: Compact Room Switcher Dropdown */}
            <select
              value={activeRoomId}
              onChange={(e) => navigate('chat', { roomId: Number(e.target.value) })}
              className="hidden sm:block max-w-[175px] px-2 py-1.5 rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-[11px] text-[#F5EFE6] shrink-0"
              aria-label="التبديل السريع بين الغرف"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.flag ? `${r.flag} ` : ''}{r.name} ({r.online_count})
                </option>
              ))}
            </select>

            {/* Mobile: Online Users Toggle anchored cleanly on Row 1 */}
            <button
              type="button"
              onClick={() => setShowOnlineBox(!showOnlineBox)}
              className={`sm:hidden h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-bold tabular-nums shrink-0 transition-colors ${
                showOnlineBox
                  ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                  : 'bg-[#1A140F] border-[#D4AF37]/30 text-[#D4AF37]'
              }`}
              title="صندوق المتصلين"
              aria-label="صندوق المتصلين"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34D399]" />
              <Users className="w-3.5 h-3.5" />
              <span>{onlineUsers.length}</span>
            </button>
          </div>

          {/* Left side (Row 2 evenly balanced on mobile): Interactive Room Action Buttons */}
          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 w-full sm:w-auto shrink-0">
            {/* Dedicated Interactive Competitions Button */}
            <button
              type="button"
              onClick={() => {
                if (activeComp && compIsLive) {
                  openRoomContestModal(activeComp);
                } else {
                  navigate('competitions');
                }
              }}
              className={`flex-1 sm:flex-initial h-8 sm:min-h-[34px] px-1.5 sm:px-2.5 flex items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition-all whitespace-nowrap min-w-0 ${
                compIsLive
                  ? 'bg-gradient-to-l from-amber-500 via-[#E5B84B] to-yellow-400 text-[#080B12] border-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.55)] animate-pulse'
                  : 'bg-[#1A140F] border-[#D4AF37]/30 text-[#D4AF37] hover:border-[#D4AF37]'
              }`}
              title={compIsLive ? 'مسابقة جارية الآن — اضغط للمشاركة المباشرة!' : 'المسابقات اليومية'}
              aria-label="المسابقات"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{compIsLive ? 'مسابقة جارية · دخول' : 'المسابقات'}</span>
            </button>

            {/* Quick Contact Site Owner Button for Moderators */}
            {user.isModerator && user.is_site_owner !== 1 && (
              <button
                type="button"
                onClick={() => navigate('contact-admin')}
                className="flex-1 sm:flex-initial h-8 sm:min-h-[34px] px-1.5 sm:px-2.5 flex items-center justify-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/50 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap min-w-0"
                title="تواصل سريع مع مالك الموقع"
                aria-label="تواصل مع المالك"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">تواصل مع المالك</span>
              </button>
            )}

            {/* Quick Song Request Button */}
            <button
              type="button"
              onClick={() => setShowSongReqModal(true)}
              className="flex-1 sm:flex-initial h-8 sm:min-h-[34px] px-1.5 sm:px-2.5 flex items-center justify-center gap-1 rounded-lg bg-[#1A140F] border border-[#D4AF37]/30 text-[11px] font-bold text-[#D4AF37] hover:border-[#D4AF37] whitespace-nowrap min-w-0"
              title="طلب أغنية أو شيلة لإذاعة خيمتنا"
              aria-label="طلب أغنية"
            >
              <Music className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">طلب أغنية</span>
            </button>

            {/* In-Room Store Quick Trigger & Balance */}
            <button
              type="button"
              onClick={() => openInRoomStoreForUser({ id: user.id, name: user.profile.display_name, username: user.username }, 'gifts')}
              className="flex-[1.5] sm:flex-initial h-8 sm:min-h-[34px] px-2 flex items-center justify-center gap-1 rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/35 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/20 tabular-nums whitespace-nowrap min-w-0"
              title="قائمة المتجر داخل الغرفة"
              aria-label="المتجر داخل الغرفة"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">المتجر</span>
              <span className="truncate max-w-[60px] sm:max-w-none">{user.wallet.balance}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFontControls(!showFontControls)}
              className={`flex-1 sm:flex-initial h-8 sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border min-w-0 ${
                showFontControls ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]' : 'bg-[#1A140F] sm:bg-transparent border-[#D4AF37]/20 text-[#D9C3A3]'
              }`}
              title="التحكم بلون الخط ونوعه وحجمه"
              aria-label="التحكم بالخط"
            >
              <Type className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const shortRoomUrl = buildShortShareUrl('chat', { roomId: activeRoomId, siteSettings });
                navigator.clipboard?.writeText(shortRoomUrl).catch(() => {});
                pushCelebration({
                  kind: 'info',
                  title: 'تم نسخ رابط الغرفة المختصر',
                  subtitle: shortRoomUrl,
                });
              }}
              className="flex-1 sm:flex-initial h-8 sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border border-[#D4AF37]/20 bg-[#1A140F] sm:bg-transparent text-[#D9C3A3] hover:text-[#D4AF37] hover:border-[#D4AF37] min-w-0"
              title="نسخ رابط الغرفة المختصر"
              aria-label="نسخ رابط الغرفة المختصر"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMuteNotifs(!muteNotifs)}
              className={`flex-1 sm:flex-initial h-8 sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border border-[#D4AF37]/20 bg-[#1A140F] sm:bg-transparent min-w-0 ${muteNotifs ? 'text-rose-300 border-rose-400/40' : 'text-[#D9C3A3]'}`}
              title="كتم إشعارات الغرفة"
              aria-label="كتم إشعارات الغرفة"
            >
              <BellOff className="w-3.5 h-3.5" />
            </button>

            {canManageRoom && (
              <button
                type="button"
                onClick={() => setShowRoomTools(true)}
                className="flex-1 sm:flex-initial h-8 sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#1A140F] sm:bg-transparent text-[#D4AF37] min-w-0"
                title="إدارة الغرفة"
                aria-label="إدارة الغرفة"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Tablet / Desktop Left-Side Online Users Box Icon Toggle */}
            <button
              type="button"
              onClick={() => setShowOnlineBox(!showOnlineBox)}
              className={`hidden sm:flex min-h-[34px] px-2 items-center gap-1.5 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                showOnlineBox
                  ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                  : 'bg-[#1A140F] border-[#D4AF37]/30 text-[#D4AF37] hover:border-[#D4AF37]'
              }`}
              title="صندوق المتصلين"
              aria-label="صندوق المتصلين"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34D399]" />
              <Users className="w-4 h-4" />
              <span>{onlineUsers.length}</span>
            </button>
          </div>
        </div>

        {/* Quick Typography Bar (Font Family, Size, Color) */}
        {showFontControls && (
          <div className="px-3 py-2 bg-[#16110D] border-b border-[#D4AF37]/20 flex flex-wrap items-center gap-2.5 text-[11px]">
            <select
              value={fontFamily}
              onChange={(e) => updateAppearance({ font_family: e.target.value })}
              className="px-2 py-1 rounded-lg bg-[#0B0907] border border-[#D4AF37]/30 text-[#F5EFE6]"
              aria-label="نوع الخط"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              {FONT_SIZES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => updateAppearance({ font_size: s.key })}
                  className={`px-2 py-1 rounded-md font-bold ${
                    fontSize === s.key ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#0B0907] text-[#D9C3A3] border border-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {FONT_SWATCHES.map((clr) => (
                <button
                  key={clr}
                  type="button"
                  onClick={() => updateAppearance({ font_color: clr })}
                  className={`w-4 h-4 rounded-full border ${fontColor.toLowerCase() === clr.toLowerCase() ? 'border-white scale-110' : 'border-white/25'}`}
                  style={{ backgroundColor: clr }}
                  aria-label={`لون الخط ${clr}`}
                />
              ))}
              <input
                type="color"
                value={fontColor}
                onChange={(e) => updateAppearance({ font_color: e.target.value })}
                className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                title="لون مخصص"
              />
            </div>
            <span className="text-[10px] text-[#D9C3A3]/80">يظهر لون خطك لجميع الأعضاء</span>
          </div>
        )}

        {/* Compact Quick Moderator Toolbar */}
        {(canClearChat || canLockRoom || canSlowMode) && (
          <div className="px-2.5 sm:px-4 py-1.5 bg-[#0F0C09] border-b border-[#D4AF37]/15 flex items-center gap-1.5 overflow-x-auto text-[11px]">
            <span className="text-[#D4AF37] font-bold flex items-center gap-1 shrink-0 ml-1">
              <Shield className="w-3.5 h-3.5" /> إشراف:
            </span>
            {canClearChat && (
              <button
                type="button"
                disabled={roomModBusy}
                onClick={() => runRoomControl('clear_chat')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 hover:bg-rose-500/25 font-bold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Eraser className="w-3 h-3" /> مسح النص
              </button>
            )}
            {canLockRoom && (
              <button
                type="button"
                disabled={roomModBusy}
                onClick={() => runRoomControl(roomInfo?.is_locked === 1 ? 'unlock_room' : 'lock_room')}
                className={`px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  roomInfo?.is_locked === 1
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                }`}
              >
                {roomInfo?.is_locked === 1 ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {roomInfo?.is_locked === 1 ? 'فتح الغرفة' : 'قفل الغرفة'}
              </button>
            )}
            {canSlowMode && (
              <label className="flex items-center gap-1 text-[#D9C3A3] shrink-0">
                <Clock className="w-3 h-3 text-[#D4AF37]" />
                <select
                  disabled={roomModBusy}
                  value={roomInfo?.slow_mode_seconds || 0}
                  onChange={(e) => runRoomControl('slow_mode', Number(e.target.value))}
                  className="px-2 py-0.5 rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-[11px] text-[#F5EFE6]"
                >
                  <option value={0}>وضع بطيء: إيقاف</option>
                  <option value={1.5}>كل 1.5 ثانية (منع التكرار)</option>
                  <option value={3}>كل 3 ثوانٍ</option>
                  <option value={5}>كل 5 ثوانٍ</option>
                  <option value={10}>كل 10 ثوانٍ</option>
                  <option value={30}>كل 30 ثانية</option>
                </select>
              </label>
            )}
          </div>
        )}

        {/* Room locked / slow mode status strip for regular members */}
        {roomInfo && (roomInfo.is_locked === 1 || (roomInfo.slow_mode_seconds || 0) > 0) && !canManageRoom && (
          <div className="px-3 py-1 bg-amber-500/10 border-b border-amber-400/25 text-[11px] text-amber-200 flex items-center gap-3">
            {roomInfo.is_locked === 1 && (
              <span className="flex items-center gap-1 font-bold"><Lock className="w-3 h-3" /> الغرفة مقفلة مؤقتاً للمشرفين فقط</span>
            )}
            {(roomInfo.slow_mode_seconds || 0) > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> الوضع البطيء: رسالة كل {roomInfo.slow_mode_seconds}{' '}
                {roomInfo.slow_mode_seconds === 3 || roomInfo.slow_mode_seconds === 5 || roomInfo.slow_mode_seconds === 10
                  ? 'ثوانٍ'
                  : 'ثانية'}
              </span>
            )}
          </div>
        )}

        {/* Competition announcement box intentionally omitted; competitions are entered via the dedicated header button */}

        {/* Pinned Messages Banner with Direct Unpin Button */}
        {pinned.length > 0 && (
          <div className="px-3 py-1.5 bg-[#D4AF37]/10 border-b border-[#D4AF37]/20 flex items-center justify-between gap-2 text-[11px] text-[#F5EFE6]">
            <div className="flex items-center gap-2 min-w-0">
              <Pin className="w-3 h-3 text-[#D4AF37] shrink-0" />
              <span className="truncate">
                <strong>مثبت{pinned.length > 1 ? ` (${pinned.length})` : ''}:</strong> {formatStickerPreview(pinned[0].content)}
              </span>
            </div>
            {(myRoomPerms.includes('room.pin_messages') || user.permissions.includes('messages.pin') || user.is_site_owner === 1 || roomInfo?.owner_id === user.id) && (
              <button
                onClick={() => togglePin({ ...pinned[0], is_pinned: 1 })}
                className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/35 text-rose-200 hover:bg-rose-500/30 text-[10px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap"
                title="إلغاء تثبيت الرسالة"
              >
                <PinOff className="w-3 h-3" /> إلغاء التثبيت
              </button>
            )}
          </div>
        )}

        {/* Room Ad */}
        {roomAds.length > 0 && (
          <div className="px-3 py-1 bg-[#1C1610] border-b border-[#D4AF37]/15 text-[10px] text-[#D9C3A3] flex items-center justify-between">
            <span>{roomAds[0].title} — {roomAds[0].body}</span>
          </div>
        )}

        {/* Compact Messages Feed with Configurable White/Custom Background & Transparent Tent Overlay */}
        {(() => {
          const pubBgEnabled = siteSettings.public_chat_bg_enabled !== 'false';
          const pubBgColor = siteSettings.public_chat_bg_color || DEFAULT_CHAT_BG_COLOR;
          const pubBgImage = siteSettings.public_chat_bg_image ?? DEFAULT_CHAT_BG_IMAGE;
          const pubBgOpacity = Number(siteSettings.public_chat_bg_opacity ?? DEFAULT_CHAT_BG_OPACITY);
          const isLightPublic = isLightBackgroundHex(pubBgColor);

          return (
            <div className={`relative flex-1 min-h-0 flex flex-col overflow-hidden ${isLightPublic ? 'chat-surface-light' : ''}`}>
              <ChatBoxBackdrop
                bgColor={pubBgColor}
                bgImage={pubBgImage}
                opacityPercent={pubBgOpacity}
                enabled={pubBgEnabled}
              />
              {!pubBgEnabled && (
                <RoomBackdrop
                  room={roomInfo}
                  mode="chat"
                  globalEnabled={siteSettings.room_backgrounds_enabled !== 'false'}
                  opacityPercent={Number(siteSettings.room_background_opacity || 28)}
                />
              )}
              <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-2 py-2 sm:p-3 flex flex-col gap-1.5 sm:gap-2 overscroll-contain">
          {messages.map((m) => {
            if (m.message_type === 'gift') {
              let meta: {
                name?: string;
                icon?: string;
                rarity?: string;
                price?: number;
                receiverShare?: number;
                senderName?: string;
                receiverName?: string;
              } | null = null;
              if (m.gift_meta_json) {
                try {
                  meta = JSON.parse(m.gift_meta_json);
                } catch {
                  meta = null;
                }
              }
              return (
                <div
                  key={m.id}
                  className={`mx-auto w-full max-w-md rounded-2xl p-3 border shadow-lg flex items-center gap-3 ${
                    isLightPublic
                      ? 'bg-gradient-to-l from-[#FFF8E6] via-[#FFFDF7] to-[#FAF2DC] border-[#D4AF37]/65 text-[#1E1812]'
                      : 'bg-gradient-to-l from-[#2A1D0E] via-[#1B130B] to-[#120D08] border-[#D4AF37]/60 shadow-[#D4AF37]/10'
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#D4AF37]/30 to-[#B87333]/20 border border-[#D4AF37]/50 flex items-center justify-center text-3xl shrink-0">
                    {meta?.icon || '🎁'}
                  </div>
                  <div className="min-w-0 flex-1">
                    {meta ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs sm:text-sm font-bold truncate ${isLightPublic ? 'text-[#8B5E00]' : 'text-[#FDE047]'}`}>
                            {meta.name}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[10px] font-bold font-mono-nums shrink-0 inline-flex items-center gap-1 ${isLightPublic ? 'text-[#785206]' : 'text-[#D4AF37]'}`}>
                            <KheimtnaCoinIcon className="w-3 h-3" /> {meta.price} عملة
                          </span>
                        </div>
                        <p className={`text-[11px] mt-0.5 truncate ${isLightPublic ? 'text-[#2E2318]' : 'text-[#F5EFE6]'}`}>
                          أهدى <strong>{meta.senderName}</strong> ← إلى <strong>{meta.receiverName}</strong>
                        </p>
                        <p className={`text-[10px] font-mono-nums mt-0.5 ${isLightPublic ? 'text-emerald-700 font-bold' : 'text-emerald-300'}`}>
                          حصة المستقبل: +{meta.receiverShare} عملة · {meta.rarity}
                        </p>
                      </>
                    ) : (
                      <p className={`text-xs ${isLightPublic ? 'text-[#1E1812]' : 'text-[#F5EFE6]'}`}>{m.content}</p>
                    )}
                  </div>
                </div>
              );
            }

            if (m.message_type === 'system') {
              if (m.effect_key === 'owner_grand_entry') {
                return (
                  <div
                    key={m.id}
                    className="mr-0 ml-auto w-fit max-w-xs sm:max-w-sm px-2.5 py-1.5 rounded-xl royal-owner-entry flex items-center gap-2"
                  >
                    <img
                      src="/images/sheikh-owner.jpg"
                      alt="تشريف ملكي"
                      className="w-9 h-9 rounded-lg object-cover border border-[#FDE047] shadow shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-right">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#FDE047]">
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>تشريف ملكي</span>
                      </div>
                      <p className="font-display text-xs font-bold text-white leading-snug">
                        {m.content}
                      </p>
                    </div>
                  </div>
                );
              }
              if (m.effect_key === 'entry_pack_event' || m.effect_key === 'vip_welcome_event') {
                const safeFrame = m.frame_css && /^[a-z0-9-\s]+$/i.test(m.frame_css) ? m.frame_css : 'phrase-frame-gold';
                return (
                  <div
                    key={m.id}
                    className={`mx-auto w-full max-w-xl px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold text-center shadow-lg ${safeFrame}`}
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#FDE047] shrink-0" />
                      <span>{m.content}</span>
                    </div>
                  </div>
                );
              }
              if (m.effect_key === 'mod_action') {
                return (
                  <div
                    key={m.id}
                    className={`mx-auto px-3.5 py-1.5 rounded-xl border text-[11px] font-semibold text-center flex items-center gap-1.5 ${
                      isLightPublic
                        ? 'bg-rose-50/95 border-rose-400/55 text-rose-800'
                        : 'bg-rose-950/40 border-rose-400/40 text-rose-100'
                    }`}
                  >
                    <Shield className={`w-3.5 h-3.5 shrink-0 ${isLightPublic ? 'text-rose-600' : 'text-rose-300'}`} />
                    <span>{m.content}</span>
                  </div>
                );
              }
              if (m.effect_key === 'join_event') {
                return (
                  <div
                    key={m.id}
                    className={`mx-auto px-3 py-1 rounded-lg border text-[11px] text-center ${
                      isLightPublic
                        ? 'bg-emerald-50/95 border-emerald-500/40 text-emerald-800 font-semibold'
                        : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                    }`}
                  >
                    {m.content}
                  </div>
                );
              }
              if (m.effect_key === 'leave_event') {
                return (
                  <div
                    key={m.id}
                    className={`mx-auto px-3 py-1 rounded-lg border text-[11px] text-center ${
                      isLightPublic
                        ? 'bg-stone-100/95 border-stone-300 text-stone-700 font-medium'
                        : 'bg-white/5 border-white/15 text-[#D9C3A3]'
                    }`}
                  >
                    {m.content}
                  </div>
                );
              }
              return (
                <div
                  key={m.id}
                  className={`mx-auto px-3 py-1 rounded-lg border text-[11px] text-center ${
                    isLightPublic
                      ? 'bg-amber-50/95 border-[#D4AF37]/45 text-[#4A3508] font-semibold'
                      : 'bg-[#D4AF37]/10 border-[#D4AF37]/25 text-[#F5EFE6]'
                  }`}
                >
                  {m.content}
                </div>
              );
            }

            const isMine = m.user_id === user.id;
            const isOnlineAuthor = m.user_id ? onlineIdSet.has(m.user_id) : false;
            const canDelete = isMine || myRoomPerms.includes('room.delete_messages') || user.permissions.includes('messages.delete');
            const canPin = myRoomPerms.includes('room.pin_messages') || user.permissions.includes('messages.pin') || user.is_site_owner === 1 || roomInfo?.owner_id === user.id;

            const perks = Array.isArray(m.sender_chat_perks) ? m.sender_chat_perks : [];
            const hasSheen = perks.includes('vip_bubble_sheen');
            const hasGlow = perks.includes('golden_name_glow');
            const hasCrown = perks.includes('crown_chat_emblem');
            const hasFlair = perks.includes('custom_chat_flair');
            const hasWelcomePerk = perks.includes('welcome_highlight');

            const customFrameOrEffect = [m.effect_css || '', m.frame_css || ''].filter(Boolean).join(' ').trim();
            const bubbleLook = customFrameOrEffect
              ? `${customFrameOrEffect} ${hasSheen ? 'perk-bubble-sheen' : ''}`
              : isLightPublic
              ? `${hasSheen ? 'perk-bubble-sheen ' : ''}${
                  m.has_diamond_frame === 1
                    ? 'bg-[#EFF6FF]/95 border border-blue-400/70 shadow-[0_2px_10px_rgba(37,99,235,0.14)] text-[#0F172A]'
                    : m.is_site_owner === 1
                    ? 'bg-[#FFFBEB]/95 border-2 border-[#D4AF37]/75 shadow-sm text-[#1E1812]'
                    : isMine
                    ? 'bg-[#FFF7E6]/95 border border-[#D4AF37]/55 shadow-sm text-[#1E1812]'
                    : 'bg-[#F8F5F0]/95 border border-[#D4AF37]/30 shadow-sm text-[#1E1812]'
                }`
              : `${hasSheen ? 'perk-bubble-sheen ' : ''}${
                  m.has_diamond_frame === 1
                    ? 'bg-[#171B2A]/90 border border-blue-500/60 shadow-[0_0_10px_rgba(37,99,235,0.25)] text-slate-100'
                    : m.is_site_owner === 1
                    ? 'bg-[#1F1A10] border border-[#D4AF37]/50 text-[#F8FAFC]'
                    : isMine
                    ? 'bg-[#1A140F] border border-[#D4AF37]/30'
                    : 'bg-[#14100C] border border-white/10'
                }`;

            const rawCustomColor = getSafeCustomFontColor(m.sender_font_color);
            const senderCustomColor = customFrameOrEffect
              ? rawCustomColor
              : sanitizeReadableColorOnChatSurface(rawCustomColor, isLightPublic);
            const senderCustomSize =
              m.sender_font_size === 'sm' ? '12px' : m.sender_font_size === 'lg' ? '15.5px' : undefined;
            const senderCustomFamily =
              m.sender_font_family && ['Cairo', 'Tajawal', 'Amiri', 'IBM Plex Sans Arabic'].includes(m.sender_font_family)
                ? `'${m.sender_font_family}', system-ui, sans-serif`
                : undefined;

            const safeRoleColorOnBg =
              isLightPublic && (!m.role_color || m.role_color.toUpperCase() === '#D4AF37' || m.role_color.toUpperCase() === '#FDE047')
                ? '#92600A'
                : m.role_color || '#D4AF37';

            return (
              <div key={m.id} className={`flex items-start gap-2 group ${isMine ? 'flex-row-reverse' : ''}`}>
                <SapphireAvatar
                  src={m.avatar_url}
                  name={m.display_name || 'ع'}
                  hasDiamondFrame={m.has_diamond_frame}
                  profileFrame={m.active_profile_frame}
                  size="xs"
                  isOnline={isOnlineAuthor}
                  fallbackFrameClass={m.level_frame || 'border border-[#D4AF37]/30'}
                  onClick={m.username ? () => navigate('profile', { profileUsername: m.username }) : undefined}
                />

                <div className={`max-w-[82%] sm:max-w-[64%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] mb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (m.user_id) {
                          openInRoomStoreForUser(
                            { id: m.user_id, name: m.display_name || 'عضو', username: m.username },
                            'gifts'
                          );
                        }
                      }}
                      className={`font-bold hover:underline flex items-center gap-1 ${hasGlow ? 'perk-name-glow' : ''}`}
                      style={m.is_site_owner === 1 ? undefined : { color: safeRoleColorOnBg }}
                      title="اضغط لعرض قائمة المتجر وإرسال هدية دون الخروج من الغرفة"
                    >
                      {m.is_site_owner === 1 ? (
                        <span className="owner-tent-nameplate text-[11px]">⛺ {m.display_name || 'شيخ الخيمه'}</span>
                      ) : (
                        <>
                          {hasCrown && <span title="تاج السلاطين">👑</span>}
                          <span>{m.display_name || 'عضو'}</span>
                        </>
                      )}
                      {getFlagMeta(m.active_flag_code) && (
                        <span className="text-xs leading-none" title={getFlagMeta(m.active_flag_code)?.name}>
                          {getFlagMeta(m.active_flag_code)?.emoji}
                        </span>
                      )}
                      <ProfileTierBadge tier={m.profile_tier} compact />
                    </button>
                    {m.is_site_owner !== 1 && hasFlair && (
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${isLightPublic ? 'bg-amber-100/90 border-amber-400/60 text-amber-900' : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#FDE047]'}`}>
                        ✨ مميز
                      </span>
                    )}
                    {m.is_site_owner !== 1 && !hasFlair && hasWelcomePerk && (
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${isLightPublic ? 'bg-orange-50 border-orange-300 text-orange-800' : 'bg-amber-500/15 border-amber-400/35 text-amber-300'}`}>
                        ⛺ ضيف الخيمة
                      </span>
                    )}
                    {m.is_site_owner !== 1 && (m.role_badge_label ? (
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${getModFlairClass(m.role_distinct_style) || (isLightPublic ? 'bg-amber-100 text-[#7A5208] border border-amber-400/50' : 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35')}`}>
                        {m.role_badge_label}
                      </span>
                    ) : m.role_name ? (
                      <span className={isLightPublic ? 'text-[#5C4B3B] font-semibold' : 'text-[#D9C3A3]/75'}>{m.role_name}</span>
                    ) : null)}
                    {m.room_mod_rank_name && (
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${isLightPublic ? 'bg-sky-50' : ''}`}
                        style={{
                          color: isLightPublic ? '#0369A1' : m.room_mod_rank_color || '#38BDF8',
                          borderColor: `${m.room_mod_rank_color || '#38BDF8'}55`,
                        }}
                      >
                        {m.room_mod_rank_name}
                      </span>
                    )}
                    <span className={`font-mono-nums ${isLightPublic ? 'text-[#6B5A48]' : 'text-[#D9C3A3]/55'}`}>
                      {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Smaller compact message box & sender typography visible to everyone */}
                  <div className={`rounded-xl px-2.5 py-1.5 leading-snug break-words user-chat-typography ${bubbleLook}`}>
                    {m.reply_content && (
                      <div
                        className={`mb-1 px-2 py-0.5 rounded border-r-2 text-[10px] ${
                          isLightPublic && !customFrameOrEffect
                            ? 'bg-[#EFE7D8]/90 border-[#B8860B] text-[#3A2D20]'
                            : 'bg-black/30 border-[#D4AF37] text-[#D9C3A3]'
                        }`}
                      >
                        <span className={`font-bold ${isLightPublic && !customFrameOrEffect ? 'text-[#855A0E]' : 'text-[#D4AF37]'}`}>
                          {m.reply_author}:{' '}
                        </span>
                        {formatStickerPreview(m.reply_content)}
                      </div>
                    )}
                    {(() => {
                      const customSticker = getKheimtnaSticker(m.content);
                      if (customSticker) {
                        return (
                          <div className="flex flex-col items-center gap-1 py-0.5">
                            <KheimtnaStickerArt sticker={customSticker} size="chat" />
                            <span
                              className="text-[11px] font-bold tracking-tight"
                              style={{ color: customSticker.accent }}
                            >
                              {customSticker.label}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <p
                          className={m.message_type === 'sticker' ? 'text-sm font-bold text-[#B45309]' : ''}
                          data-custom-font-color={senderCustomColor && m.message_type !== 'sticker' ? 'true' : undefined}
                          style={
                            m.message_type === 'sticker'
                              ? undefined
                              : {
                                  color: senderCustomColor || (isLightPublic && !customFrameOrEffect ? '#1E1812' : undefined),
                                  fontFamily: senderCustomFamily,
                                  fontSize: senderCustomSize,
                                }
                          }
                        >
                          {m.content}
                        </p>
                      );
                    })()}
                    {m.is_edited === 1 && (
                      <span className={`text-[9px] mr-1 ${isLightPublic && !customFrameOrEffect ? 'text-[#6B5A48]' : 'text-[#D9C3A3]/60'}`}>
                        (معدّلة)
                      </span>
                    )}
                  </div>

                  {/* Message Quick Actions */}
                  <div className={`flex items-center gap-2 mt-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity text-[10px] ${isLightPublic ? 'text-[#5C4B3B]' : 'text-[#D9C3A3]'}`}>
                    <button onClick={() => setReplyTo(m)} className="hover:text-[#B45309] flex items-center gap-0.5">
                      <CornerUpRight className="w-2.5 h-2.5" /> رد
                    </button>
                    {m.user_id && m.user_id !== user.id && (
                      <button
                        onClick={() => openInRoomStoreForUser({ id: m.user_id!, name: m.display_name || 'عضو', username: m.username }, 'gifts')}
                        className="hover:text-[#B45309] flex items-center gap-0.5"
                      >
                        <Gift className="w-2.5 h-2.5" /> إهداء
                      </button>
                    )}
                    {isMine && !getKheimtnaSticker(m.content) && (
                      <button
                        onClick={() => {
                          setEditingMsg(m);
                          setInputText(m.content);
                        }}
                        className="hover:text-[#B45309]"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                      </button>
                    )}
                    {canPin && (
                      <button onClick={() => togglePin(m)} className="hover:text-[#B45309]">
                        <Pin className="w-2.5 h-2.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => deleteMessage(m.id)} className="hover:text-rose-600">
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                    {!isMine && (
                      <button onClick={() => reportMsg(m)} className="hover:text-amber-600">
                        <Flag className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
              </div>
            </div>
          );
        })()}

        {/* Typing Indicator & Error */}
        {(Object.keys(typingUsers).length > 0 || error) && (
          <div className="px-3 py-1 text-[11px] flex items-center justify-between bg-[#110D0A] border-t border-[#D4AF37]/10">
            <span className="text-[#D4AF37]">
              {Object.values(typingUsers).length > 0 ? `${Object.values(typingUsers).join('، ')} يكتب الآن...` : ''}
            </span>
            {error && <span className="text-rose-300">{error}</span>}
          </div>
        )}

        {/* Reply / Edit Context Bar */}
        {(replyTo || editingMsg) && (
          <div className="px-3 py-1.5 bg-[#1A140F] border-t border-[#D4AF37]/20 flex items-center justify-between text-xs">
            <span className="text-[#D9C3A3] truncate">
              {editingMsg ? `تعديل الرسالة: ${editingMsg.content}` : `رد على ${replyTo?.display_name}: ${replyTo?.content}`}
            </span>
            <button
              onClick={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setInputText('');
              }}
              className="text-[#D4AF37]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Store-Exclusive Ready-Made Phrases Drawer */}
        {showPhrasesDrawer && (
          <div className="p-3 bg-[#110D0A] border-t border-[#D4AF37]/25 max-h-64 overflow-y-auto flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                <MessageSquareText className="w-4 h-4" />
                <span>الرسائل الجاهزة (حزم المتجر المشتراة)</span>
              </div>
              <button onClick={() => setShowPhrasesDrawer(false)} className="text-[#D9C3A3]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {ownedPacks.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#1A140F] border border-[#D4AF37]/20 text-center flex flex-col items-center gap-2">
                <p className="text-xs text-[#D9C3A3]">
                  الرسائل الجاهزة متوفرة حصرياً كحزم شراء داخل المتجر (11 حزمة × 10 عبارات بإطارات وسمايلات).
                </p>
                <button
                  type="button"
                  onClick={() => navigate('store')}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158]"
                >
                  فتح المتجر لشراء حزمة عبارات
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {ownedPacks.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => setActivePackId(pack.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        currentPack?.id === pack.id
                          ? 'bg-[#D4AF37] text-[#0B0907]'
                          : 'bg-[#1A140F] text-[#D9C3A3] border border-[#D4AF37]/20'
                      }`}
                    >
                      <span>{pack.icon}</span>
                      <span>{pack.name}</span>
                    </button>
                  ))}
                </div>
                {currentPack && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {currentPack.phrases.map((ph) => (
                      <div
                        key={ph.id}
                        className={`px-2.5 py-1.5 rounded-xl text-xs text-[#F5EFE6] flex items-center justify-between gap-2 ${currentPack.frame_css}`}
                      >
                        <button
                          type="button"
                          onClick={() => sendMessage(undefined, undefined, ph.id)}
                          className="text-right truncate flex-1 hover:text-[#D4AF37] transition-colors flex items-center justify-between gap-1.5"
                          title="إرسال مباشر بالإطار"
                        >
                          <span className="truncate">{ph.phrase_text}</span>
                          <span className="shrink-0">{ph.smiley}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInputText((prev) => `${prev ? `${prev} ` : ''}${ph.phrase_text} ${ph.smiley}`.trim());
                            setShowPhrasesDrawer(false);
                          }}
                          className="px-2 py-0.5 rounded-md bg-black/45 border border-white/20 text-[10px] font-bold text-[#D4AF37] hover:bg-black/70 shrink-0"
                          title="إدراج العبارة في صندوق الكتابة"
                        >
                          إدراج
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Expanded Categorized Emoji & Exclusive Kheimtna AI Stickers Drawer */}
        {showEmoji && (
          <div className="shrink-0 p-2.5 bg-[#110D0A] border-t border-[#D4AF37]/25 flex flex-col gap-2.5 max-h-72 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSmileyTab(0)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap ${
                    smileyTab === 0
                      ? 'bg-[#D4AF37] text-[#0B0907]'
                      : 'bg-[#1A140F] text-[#D4AF37] border border-[#D4AF37]/30'
                  }`}
                >
                  سمايلات خيمتنا ✨
                </button>
                {SMILEY_GROUPS.map((grp, idx) => (
                  <button
                    key={grp.label}
                    type="button"
                    onClick={() => setSmileyTab(idx + 1)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap ${
                      smileyTab === idx + 1 ? 'bg-[#D4AF37] text-[#0B0907]' : 'bg-[#1A140F] text-[#D9C3A3] border border-white/10'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowEmoji(false)}
                className="text-[#D9C3A3] hover:text-white shrink-0"
                aria-label="إغلاق السمايلات"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {smileyTab === 0 ? (() => {
              const q = stickerSearch.trim();
              const list = q
                ? ALL_KHEIMTNA_STICKERS.filter((s) => s.label.includes(q))
                : getStickersByCategory(customStickerCat);
              return (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5 flex-1">
                      {KHEIMTNA_STICKER_CATEGORIES.map((cat) => {
                        const active = !q && customStickerCat === cat.id;
                        const count = getStickersByCategory(cat.id).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setStickerSearch('');
                              setCustomStickerCat(cat.id);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border transition-colors shrink-0 ${
                              active
                                ? 'text-[#0B0907]'
                                : 'bg-[#18130E] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
                            }`}
                            style={active ? { backgroundColor: cat.accent, borderColor: cat.accent } : undefined}
                          >
                            {cat.label} ({count})
                          </button>
                        );
                      })}
                    </div>
                    <div className="relative sm:w-40 shrink-0">
                      <Search className="w-3 h-3 text-[#D9C3A3]/70 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={stickerSearch}
                        onChange={(e) => setStickerSearch(e.target.value)}
                        placeholder={`بحث (${ALL_KHEIMTNA_STICKERS.length})...`}
                        className="w-full pr-6 pl-2 py-1 rounded-lg bg-[#0B0907] border border-white/12 text-[10px] text-[#F5EFE6] placeholder:text-[#D9C3A3]/45 focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                  {list.length === 0 ? (
                    <p className="text-[11px] text-[#D9C3A3]/70 text-center py-4">لا يوجد سمايل مطابق لبحثك.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-1.5">
                      {list.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            sendMessage(undefined, st.token);
                            setShowEmoji(false);
                          }}
                          className="p-1.5 rounded-xl bg-[#18130E] border border-[#D4AF37]/20 hover:border-[#D4AF37] transition-transform hover:-translate-y-0.5 flex flex-col items-center gap-1"
                          title={`إرسال: ${st.label}`}
                        >
                          <KheimtnaStickerArt sticker={st} size="picker" />
                          <span className="text-[10px] font-semibold text-[#F5EFE6] truncate w-full text-center">
                            {st.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })() : (
              <div className="flex flex-wrap gap-1">
                {(SMILEY_GROUPS[smileyTab - 1]?.items || SMILEY_GROUPS[0].items).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setInputText((prev) => prev + em)}
                    className="w-8 h-8 rounded-lg hover:bg-white/10 text-lg flex items-center justify-center"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
              {STICKERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => sendMessage(undefined, st.icon)}
                  className="px-2.5 py-1 rounded-lg bg-[#1C1610] border border-[#D4AF37]/25 text-[11px] text-[#F5EFE6] hover:border-[#D4AF37]"
                >
                  {st.icon}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Owned Ready-Phrase Category Selector Strip directly inside the Message Box */}
        {ownedPacks.length > 0 && (
          <div className="px-2.5 py-1.5 bg-[#0F0B08] border-t border-[#D4AF37]/15 flex items-center gap-2 overflow-x-auto">
            <span className="text-[10px] font-bold text-[#D4AF37] shrink-0">فئة الرسائل الجاهزة:</span>
            <select
              value={currentPack?.id || ''}
              onChange={(e) => {
                setActivePackId(Number(e.target.value));
                setShowEmoji(false);
                setShowPhrasesDrawer(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#1A140F] border border-[#D4AF37]/30 text-[11px] text-[#F5EFE6] shrink-0"
              aria-label="اختيار فئة الرسائل الجاهزة المشتراة"
            >
              {ownedPacks.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </option>
              ))}
            </select>
            {currentPack && (
              <button
                type="button"
                onClick={() => {
                  setShowEmoji(false);
                  setShowPhrasesDrawer(!showPhrasesDrawer);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[10px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 whitespace-nowrap shrink-0"
              >
                {showPhrasesDrawer ? 'إخفاء العبارات' : `عرض عبارات ${currentPack.name} (${currentPack.phrases.length})`}
              </button>
            )}
          </div>
        )}

        {/* Special Chat Frames (Individually Purchased & Locked by Default) & Message Effects Drawer */}
        {showFramesDrawer && (
          <div className="p-3 bg-[#110D0A] border-t border-[#D4AF37]/30 flex flex-col gap-3 max-h-72 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#FDE047] flex items-center gap-1.5">
                <Frame className="w-3.5 h-3.5 text-[#D4AF37]" />
                إطارات الدردشة ({chatFramesList.filter((f) => f.owned).length} مملوك من {chatFramesList.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowFramesDrawer(false);
                    navigate('store');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[10px] font-bold text-[#D4AF37]"
                >
                  متجر الإطارات
                </button>
                <button type="button" onClick={() => setShowFramesDrawer(false)} className="text-[#D9C3A3] hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedChatFrame('');
                  try {
                    localStorage.setItem(`kheimtna_chat_frame_${user.id}`, '');
                  } catch {
                    // ignore
                  }
                }}
                className={`px-2.5 py-2 rounded-xl text-[11px] font-bold text-center transition-all bg-[#241D15] border border-white/15 ${
                  selectedChatFrame === '' ? 'ring-2 ring-[#FDE047] scale-[1.02]' : 'opacity-85 hover:opacity-100'
                }`}
              >
                {selectedChatFrame === '' ? '✓ بدون إطار' : 'بدون إطار'}
              </button>

              {chatFramesList.map((fr) => {
                const active = selectedChatFrame === fr.frame_css;
                const locked = !fr.owned;
                return (
                  <button
                    key={fr.frame_key}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        setShowFramesDrawer(false);
                        navigate('store');
                        return;
                      }
                      setSelectedChatFrame(fr.frame_css);
                      try {
                        localStorage.setItem(`kheimtna_chat_frame_${user.id}`, fr.frame_css);
                      } catch {
                        // ignore
                      }
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold text-center transition-all flex items-center justify-center gap-1.5 ${
                      fr.frame_css
                    } ${active ? 'ring-2 ring-[#FDE047] scale-[1.02]' : locked ? 'opacity-60 hover:opacity-85' : 'opacity-90 hover:opacity-100'}`}
                    title={locked ? `مقفل — اشترِ هذا الإطار من المتجر (${fr.price_coins} عملة)` : fr.name}
                  >
                    {locked && <Lock className="w-3 h-3 shrink-0 text-amber-300" />}
                    <span className="truncate">{active ? `✓ ${fr.name}` : fr.name}</span>
                    {locked && <span className="text-[9px] font-mono-nums text-amber-200 shrink-0">({fr.price_coins})</span>}
                  </button>
                );
              })}

              {ownedPacks.map((pack) => {
                const active = selectedChatFrame === pack.frame_css;
                return (
                  <button
                    key={`pack-fr-${pack.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedChatFrame(pack.frame_css);
                      try {
                        localStorage.setItem(`kheimtna_chat_frame_${user.id}`, pack.frame_css);
                      } catch {
                        // ignore
                      }
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold text-center transition-all ${pack.frame_css} ${
                      active ? 'ring-2 ring-[#FDE047] scale-[1.02]' : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    {active ? `✓ ${pack.icon} ${pack.name}` : `${pack.icon} ${pack.name}`}
                  </button>
                );
              })}
            </div>

            {user.effects.length > 0 && (
              <div className="pt-2 border-t border-[#D4AF37]/15 flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-[#D4AF37]">مؤثرات الرسائل الخاصة الممنوحة لك:</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedEffect('')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      selectedEffect === '' ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]' : 'bg-[#1A140F] border-white/15 text-[#D9C3A3]'
                    }`}
                  >
                    بدون مؤثر
                  </button>
                  {user.effects.map((fx) => (
                    <button
                      key={fx.effect_key}
                      type="button"
                      onClick={() => setSelectedEffect(fx.effect_key)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${fx.css_class} ${
                        selectedEffect === fx.effect_key ? 'ring-2 ring-[#FDE047]' : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      ✨ {fx.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input Composer */}
        <form
          onSubmit={(e) => sendMessage(e)}
          className="shrink-0 px-1.5 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] sm:p-2.5 bg-[#110D0A] border-t border-[#D4AF37]/20 flex items-center gap-1 sm:gap-1.5"
        >
          <button
            type="button"
            onClick={() => {
              setShowPhrasesDrawer(false);
              setShowFramesDrawer(false);
              setShowEmoji(!showEmoji);
            }}
            className={`h-9 w-9 sm:min-h-[38px] sm:min-w-[38px] shrink-0 flex items-center justify-center rounded-xl border transition-colors ${
              showEmoji
                ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                : 'bg-[#1A140F] border-[#D4AF37]/20 text-[#D4AF37]'
            }`}
            aria-label="الإيموجي والملصقات"
            title="الإيموجي والملصقات"
          >
            <Smile className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowEmoji(false);
              setShowPhrasesDrawer(false);
              setShowFramesDrawer(!showFramesDrawer);
            }}
            className={`h-9 w-9 sm:w-auto sm:min-h-[38px] sm:px-2.5 shrink-0 flex items-center justify-center gap-1 rounded-xl border text-[11px] font-bold whitespace-nowrap transition-colors ${
              showFramesDrawer || selectedChatFrame || selectedEffect
                ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                : 'bg-[#1A140F] border-[#D4AF37]/25 text-[#D4AF37]'
            }`}
            aria-label="إطارات الدردشة"
            title="تفعيل واختيار إطار الرسائل في الدردشة"
          >
            <Frame className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="hidden sm:inline">إطارات الدردشة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowEmoji(false);
              setShowFramesDrawer(false);
              loadPhrasePacks();
              setShowPhrasesDrawer(!showPhrasesDrawer);
            }}
            className={`h-9 w-9 sm:w-auto sm:min-h-[38px] sm:px-2.5 shrink-0 flex items-center justify-center gap-1 rounded-xl border text-[11px] font-bold whitespace-nowrap transition-colors ${
              showPhrasesDrawer
                ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                : 'bg-[#1A140F] border-[#D4AF37]/25 text-[#D4AF37]'
            }`}
            aria-label="عبارات جاهزة"
            title="حزم الرسائل الجاهزة من المتجر"
          >
            <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="hidden sm:inline">عبارات جاهزة</span>
          </button>

          <input
            value={inputText}
            onChange={(e) => handleTyping(e.target.value)}
            placeholder="اكتب رسالتك..."
            className="flex-1 min-w-0 h-9 sm:h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-[13px] sm:text-sm text-[#F5EFE6] placeholder:text-[#D9C3A3]/45 focus:outline-none focus:border-[#D4AF37]"
          />

          <button
            type="submit"
            disabled={!editingMsg && cooldownLeftMs > 0}
            aria-label={editingMsg ? 'حفظ التعديل' : 'إرسال الرسالة'}
            className={`h-9 min-w-[40px] px-2.5 sm:min-h-[38px] sm:px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
              !editingMsg && cooldownLeftMs > 0
                ? 'bg-[#D4AF37]/40 text-[#0B0907]/70 cursor-not-allowed'
                : 'bg-[#D4AF37] text-[#0B0907] hover:bg-[#E5C158]'
            }`}
          >
            <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            {!editingMsg && cooldownLeftMs > 0 && (
              <span className="sm:hidden font-mono-nums tabular-nums text-[10px]">
                {(cooldownLeftMs / 1000).toFixed(1)}
              </span>
            )}
            <span className="hidden sm:inline font-mono-nums tabular-nums">
              {editingMsg ? 'حفظ' : cooldownLeftMs > 0 ? `${(cooldownLeftMs / 1000).toFixed(1)}ث` : 'إرسال'}
            </span>
          </button>
        </form>
      </div>

      {/* Desktop Left-Side (or Right-Side in Editorial Split) Online Users Panel */}
      {showOnlineBox && (
        <aside
          className={`hidden lg:flex shrink-0 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 p-3 flex-col h-full ${
            chatLayoutMode === 'diwaniya-stream' ? 'w-72 xl:w-80' : 'w-64'
          } ${chatLayoutMode === 'floating-dock' ? 'sm:rounded-3xl shadow-2xl' : ''}`}
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#D4AF37]/15">
            <span className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              المتصلون ({onlineUsers.length})
            </span>
            <button onClick={() => setShowOnlineBox(false)} className="text-[#D9C3A3] hover:text-[#F5EFE6]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10px] text-[#D9C3A3]/75 mb-2">اضغط على أي عضو لفتح قائمة التفاعل والإشراف</p>
          <div
            className={`flex-1 overflow-y-auto ${
              chatLayoutMode === 'diwaniya-stream'
                ? 'grid grid-cols-1 xl:grid-cols-2 gap-1.5 content-start'
                : 'flex flex-col gap-1.5'
            }`}
          >
            {onlineUsers.map(renderOnlineMemberCard)}
          </div>
        </aside>
      )}

      {/* Mobile Left-Side Slide-Over Drawer for Online Users */}
      {showOnlineBox && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/70" onClick={() => setShowOnlineBox(false)}>
          <div
            className="w-72 max-w-[85vw] h-full bg-[#14100C] border-r border-[#D4AF37]/25 p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#D4AF37]/15">
              <h3 className="text-sm font-bold text-[#F5EFE6]">المتصلون ({onlineUsers.length})</h3>
              <button onClick={() => setShowOnlineBox(false)} className="text-[#D9C3A3]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[11px] text-[#D9C3A3]/75 mb-2.5">اضغط على اسم المستخدم للإرسال أو الإشراف</p>
            <div className="flex-1 overflow-y-auto flex flex-col gap-2">
              {onlineUsers.map(renderOnlineMemberCard)}
            </div>
          </div>
        </div>
      )}

      {/* Member Interaction, Granted Moderator Permissions & Moderation Modal (from Online Users Box) */}
      {selectedMember && (() => {
        const combinedPerms = Array.from(
          new Set([...(selectedMember.room_permissions || []), ...(selectedMember.role_permissions || [])])
        );
        const daysLeft =
          selectedMember.room_mod_expires_at && selectedMember.room_mod_expires_at > Date.now()
            ? Math.max(1, Math.ceil((selectedMember.room_mod_expires_at - Date.now()) / 86400000))
            : null;
        const canModerateThisMember = !(selectedMember.is_site_owner === 1 && user.is_site_owner !== 1);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={() => setSelectedMember(null)}>
            <div className="w-full max-w-md glass-majlis-strong rounded-2xl p-5 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SapphireAvatar
                    src={selectedMember.avatar_url}
                    name={selectedMember.display_name}
                    hasDiamondFrame={selectedMember.has_diamond_frame}
                    size="md"
                    isOnline={true}
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: selectedMember.role_color || '#F5EFE6' }}>
                      <span className="truncate">{selectedMember.display_name}</span>
                      <ProfileTierBadge tier={selectedMember.profile_tier} compact />
                    </h3>
                    <p className="text-[11px] text-[#D9C3A3] truncate">
                      @{selectedMember.username} · {selectedMember.role_name || 'عضو'} · <span className="font-mono-nums text-[#D4AF37]">ID #{selectedMember.public_id || selectedMember.id}</span>
                    </p>
                  </div>
                </div>
                <button onClick={() => setSelectedMember(null)} className="text-[#D9C3A3]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Granted Moderator Permissions Card */}
              <div className="p-3 rounded-xl bg-[#0B0907]/85 border border-[#D4AF37]/25 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#D4AF37] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    صلاحيات المشرف الممنوحة
                  </span>
                  {selectedMember.room_mod_rank_name && (
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold border"
                      style={{
                        color: selectedMember.room_mod_rank_color || '#38BDF8',
                        borderColor: `${selectedMember.room_mod_rank_color || '#38BDF8'}55`,
                      }}
                    >
                      {selectedMember.room_mod_rank_name}
                      {daysLeft !== null ? ` · ${daysLeft} يوم` : ' · دائمة'}
                    </span>
                  )}
                </div>

                {selectedMember.is_site_owner === 1 ? (
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[10px] font-bold text-[#FDE047]">
                      👑 شيخ الخيمة — كامل صلاحيات المنصة والغرف والراديو والمسابقات
                    </span>
                  </div>
                ) : combinedPerms.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {combinedPerms.map((pk) => (
                      <span
                        key={pk}
                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-semibold text-emerald-300 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        {PERMISSION_LABELS_AR[pk] || pk}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#D9C3A3]/75">عضو مشارك — لا يملك صلاحيات إشرافية خاصة حالياً.</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    const uname = selectedMember.username;
                    setSelectedMember(null);
                    navigate('profile', { profileUsername: uname });
                  }}
                  className="py-2 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[11px] font-bold text-[#F5EFE6] flex items-center justify-center gap-1"
                >
                  <User className="w-3.5 h-3.5 text-[#D4AF37]" /> الملف
                </button>
                <button
                  onClick={() => {
                    handleTyping(`${inputText}@${selectedMember.username} `);
                    setSelectedMember(null);
                  }}
                  className="py-2 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[11px] font-bold text-[#F5EFE6] flex items-center justify-center gap-1"
                >
                  @ إشارة
                </button>
                {selectedMember.id !== user.id && (
                  <button
                    onClick={() => {
                      const tid = selectedMember.id;
                      setSelectedMember(null);
                      openPmBoxWithUser(tid);
                    }}
                    className="py-2 rounded-xl bg-[#1A140F] border border-[#D4AF37]/25 text-[11px] font-bold text-[#F5EFE6] flex items-center justify-center gap-1 hover:border-[#D4AF37]"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D4AF37]" /> خاص
                  </button>
                )}
              </div>

              {selectedMember.id !== user.id && (
                <>
                  {/* Send Gift (In-Room Store) & Send Coins */}
                  <div className="grid grid-cols-1 gap-2.5 p-3 rounded-xl bg-[#0B0907]/80 border border-[#D4AF37]/15">
                    <button
                      onClick={() => {
                        const target = {
                          id: selectedMember.id,
                          name: selectedMember.display_name,
                          username: selectedMember.username,
                        };
                        setSelectedMember(null);
                        openInRoomStoreForUser(target, 'gifts');
                      }}
                      className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <ShoppingBag className="w-4 h-4" /> فتح قائمة المتجر وإرسال هدية
                    </button>

                    <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#D4AF37] flex items-center justify-between">
                        <span>إرسال عملات للعضو</span>
                        <span className="font-mono-nums text-[#D9C3A3]">رصيدك: {user.wallet.balance}</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          value={coinAmount}
                          onChange={(e) => setCoinAmount(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#14100C] border border-[#D4AF37]/25 text-xs font-mono-nums"
                          placeholder="عدد العملات"
                        />
                        <button
                          disabled={memberActionBusy}
                          onClick={sendCoinsToMember}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                        >
                          <KheimtnaCoinIcon className="w-3.5 h-3.5" /> إرسال عملات
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Report & Reason Input */}
                  {canModerateThisMember && (
                    <div className="flex flex-col gap-2 p-3 rounded-xl bg-[#0B0907]/80 border border-white/10">
                      <input
                        value={actionReason}
                        onChange={(e) => setActionReason(e.target.value)}
                        placeholder="السبب / نص التحذير أو التبليغ (اختياري)..."
                        className="px-3 py-2 rounded-lg bg-[#14100C] border border-white/15 text-xs text-[#F5EFE6]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          disabled={memberActionBusy}
                          onClick={reportMemberFromBox}
                          className="py-2 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Flag className="w-3.5 h-3.5" /> تبليغ الإدارة
                        </button>
                        {(canManageRoom || user.permissions.includes('users.mute')) && (
                          <button
                            disabled={memberActionBusy}
                            onClick={() => runMemberModeration('warn')}
                            className="py-2 rounded-lg bg-yellow-500/15 border border-yellow-500/35 text-yellow-200 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" /> توجيه تحذير
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Moderation Controls: Timed Mute/Kick/Ban/SiteBan + Role Caps */}
                  {canModerateThisMember && (canMute || canKick || canBan || canSiteBan) && (
                    <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/25 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5" /> صلاحيات الإشراف
                        </p>
                        {!myModLimits.unlimited && (
                          <span className="text-[9px] text-[#D9C3A3] font-mono-nums">
                            الحد: كتم {myModLimits.maxMuteMinutes || '∞'}د · طرد {myModLimits.maxKickMinutes || '∞'}د · حظر {myModLimits.maxBanMinutes || '∞'}د
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-[#D9C3A3] shrink-0">المدة (دقيقة):</label>
                        <input
                          type="number"
                          min={0}
                          max={525600}
                          value={modDuration}
                          onChange={(e) => setModDuration(Math.max(0, Number(e.target.value) || 0))}
                          className="w-24 px-2.5 py-1 rounded-lg bg-[#14100C] border border-[#D4AF37]/25 text-xs font-mono-nums text-[#F5EFE6]"
                        />
                        <select
                          value={[5, 15, 30, 60, 1440, 0].includes(modDuration) ? modDuration : ''}
                          onChange={(e) => {
                            if (e.target.value !== '') setModDuration(Number(e.target.value));
                          }}
                          className="flex-1 px-2 py-1 rounded-lg bg-[#14100C] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
                        >
                          <option value="">مخصص</option>
                          <option value={5}>5 دقائق</option>
                          <option value={15}>15 دقيقة</option>
                          <option value={30}>30 دقيقة</option>
                          <option value={60}>ساعة</option>
                          <option value={1440}>24 ساعة</option>
                          {myModLimits.unlimited && <option value={0}>دائم (0)</option>}
                        </select>
                      </div>

                      {canMute && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            disabled={memberActionBusy}
                            onClick={() => runMemberModeration('mute')}
                            className="py-2 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <VolumeX className="w-3.5 h-3.5" /> كتم
                          </button>
                          <button
                            disabled={memberActionBusy}
                            onClick={() => runMemberModeration('unmute')}
                            className="py-2 rounded-lg bg-emerald-500/20 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <Volume2 className="w-3.5 h-3.5" /> فك الكتم
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {canKick && (
                          <button
                            disabled={memberActionBusy}
                            onClick={() => runMemberModeration('kick')}
                            className="py-2 rounded-lg bg-orange-500/20 text-orange-200 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <UserMinus className="w-3.5 h-3.5" /> طرد
                          </button>
                        )}
                        {canBan && (
                          <>
                            <button
                              disabled={memberActionBusy}
                              onClick={() => runMemberModeration('ban')}
                              className="py-2 rounded-lg bg-rose-500/25 text-rose-200 text-xs font-bold flex items-center justify-center gap-1"
                            >
                              <Ban className="w-3.5 h-3.5" /> حظر غرفة
                            </button>
                            <button
                              disabled={memberActionBusy}
                              onClick={() => runMemberModeration('unban')}
                              className="py-2 rounded-lg bg-sky-500/20 text-sky-200 text-xs font-bold"
                            >
                              فك حظر
                            </button>
                          </>
                        )}
                        {canSiteBan && (
                          <button
                            disabled={memberActionBusy}
                            onClick={() => runMemberModeration('site_ban')}
                            className="py-2 rounded-lg bg-red-600/30 border border-red-400/40 text-red-100 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <Ban className="w-3.5 h-3.5" /> حظر موقع
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full In-Room Store Gift & Action Modal (stays inside room without navigating away) */}
      {giftTarget && (() => {
        const otherOnline = onlineUsers.filter((o) => o.id !== user.id);
        const filteredGifts = giftsList
          .filter((g) => (inRoomGiftCat === 'الكل' ? true : g.category === inRoomGiftCat))
          .filter((g) => (!inRoomGiftSearch.trim() ? true : g.name.includes(inRoomGiftSearch.trim())));
        const isSelfTarget = giftTarget.id === user.id;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm" onClick={() => setGiftTarget(null)}>
            <div
              className="w-full max-w-3xl max-h-[88vh] glass-majlis-strong rounded-2xl p-4 sm:p-6 flex flex-col gap-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/20 pb-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span className="truncate">
                      {isSelfTarget ? 'متجر خيمتنا السريع (داخل الغرفة)' : `متجر خيمتنا — إهداء ${giftTarget.name}`}
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#D9C3A3] mt-0.5 font-mono-nums">
                    رصيدك: <strong className="text-[#D4AF37]">{user.wallet.balance} عملة</strong> · يحصل المستقبل على 5% من قيمة الهدية فوراً
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {giftTarget.username && !isSelfTarget && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const uname = giftTarget.username!;
                          setGiftTarget(null);
                          navigate('profile', { profileUsername: uname });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-[10px] font-bold text-[#F5EFE6]"
                      >
                        الملف الشخصي
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const tid = giftTarget.id;
                          setGiftTarget(null);
                          openPmBoxWithUser(tid);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#1A140F] border border-[#D4AF37]/25 text-[10px] font-bold text-[#D4AF37]"
                      >
                        رسالة خاصة
                      </button>
                    </>
                  )}
                  <button onClick={() => setGiftTarget(null)} className="text-[#D9C3A3] p-1">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Recipient Picker when opened from header or if user wants to switch target */}
              {otherOnline.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-bold text-[#D4AF37] shrink-0">المستلم داخل الغرفة:</span>
                  <select
                    value={isSelfTarget ? '' : giftTarget.id}
                    onChange={(e) => {
                      const picked = otherOnline.find((o) => o.id === Number(e.target.value));
                      if (picked) {
                        setGiftTarget({ id: picked.id, name: picked.display_name, username: picked.username });
                      }
                    }}
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/30 text-xs text-[#F5EFE6]"
                  >
                    <option value="">-- اختر عضواً متصلاً لإهدائه --</option>
                    {otherOnline.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.display_name} (@{o.username})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Store Sub-Tabs */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0B0907] border border-[#D4AF37]/15">
                <button
                  type="button"
                  onClick={() => setInRoomStoreTab('gifts')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                    inRoomStoreTab === 'gifts' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" /> هدايا المتجر ({giftsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInRoomStoreTab('coins')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                    inRoomStoreTab === 'coins' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'
                  }`}
                >
                  <KheimtnaCoinIcon className="w-3.5 h-3.5" /> إرسال عملات
                </button>
                <button
                  type="button"
                  onClick={() => setInRoomStoreTab('packages')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                    inRoomStoreTab === 'packages' ? 'bg-[#D4AF37] text-[#0B0907]' : 'text-[#D9C3A3]'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" /> تطوير الملف ({profilePackages.length})
                </button>
              </div>

              {inRoomStoreTab === 'gifts' && (
                <>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={inRoomGiftSearch}
                        onChange={(e) => setInRoomGiftSearch(e.target.value)}
                        placeholder="ابحث عن هدية..."
                        className="w-full pr-8 pl-3 py-1.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs text-[#F5EFE6]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
                      {ROOM_GIFT_CATEGORIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setInRoomGiftCat(c)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            inRoomGiftCat === c
                              ? 'bg-[#D4AF37] text-[#0B0907]'
                              : 'bg-[#0B0907] border border-white/10 text-[#D9C3A3]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0907] border border-[#D4AF37]/20 text-xs">
                    <span className="font-bold text-[#D4AF37]">الكمية (1 – 99):</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[1, 5, 10, 25, 50].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setInRoomGiftQty(preset)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold font-mono-nums ${
                            inRoomGiftQty === preset
                              ? 'bg-[#D4AF37] text-[#0B0907]'
                              : 'bg-[#14100C] border border-white/10 text-[#D9C3A3]'
                          }`}
                        >
                          ×{preset}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={inRoomGiftQty}
                        onChange={(e) => setInRoomGiftQty(Math.max(1, Math.min(99, Math.floor(Number(e.target.value) || 1))))}
                        className="w-16 px-2 py-1 rounded-lg bg-[#14100C] border border-[#D4AF37]/30 text-xs font-mono-nums text-center text-[#F5EFE6]"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-1">
                    {filteredGifts.map((g) => {
                      const totalPrice = g.price * inRoomGiftQty;
                      const receiverShare = Math.floor(totalPrice * 0.05);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          disabled={giftSending || isSelfTarget || user.wallet.balance < totalPrice}
                          onClick={() => sendGift(g.id)}
                          className="p-3 rounded-xl bg-[#0B0907] border border-[#D4AF37]/20 hover:border-[#D4AF37] disabled:opacity-40 flex flex-col items-center gap-1 text-center transition-all"
                        >
                          <span className="text-3xl">{g.icon}</span>
                          <span className="text-xs font-bold text-[#F5EFE6] truncate w-full">
                            {g.name}{inRoomGiftQty > 1 ? ` ×${inRoomGiftQty}` : ''}
                          </span>
                          <span className="text-[10px] text-[#D9C3A3]/75">{g.category} · {g.rarity}</span>
                          <span className="text-[11px] text-[#D4AF37] font-bold font-mono-nums">{totalPrice} عملة</span>
                          <span className="text-[9px] text-emerald-300 font-mono-nums">+{receiverShare} للمستقبل (5%)</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {inRoomStoreTab === 'coins' && (
                <div className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col gap-3">
                  {isSelfTarget ? (
                    <p className="text-xs text-amber-300">اختر عضواً متصلاً من القائمة أعلاه لإرسال العملات له مباشرة داخل الغرفة.</p>
                  ) : (
                    <>
                      <p className="text-xs text-[#D9C3A3]">
                        تحويل فوري من محفظتك إلى <strong className="text-[#F5EFE6]">{giftTarget.name}</strong> مع إشعار داخل الغرفة:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {[25, 50, 100, 250, 500].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setInRoomCoinsAmt(String(preset))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono-nums border ${
                              inRoomCoinsAmt === String(preset)
                                ? 'bg-[#D4AF37] text-[#0B0907] border-[#D4AF37]'
                                : 'bg-[#14100C] border-white/15 text-[#D9C3A3]'
                            }`}
                          >
                            {preset} عملة
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          value={inRoomCoinsAmt}
                          onChange={(e) => setInRoomCoinsAmt(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/30 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          disabled={giftSending}
                          onClick={async () => {
                            const amt = Math.floor(Number(inRoomCoinsAmt) || 0);
                            if (amt < 1) {
                              setError('أدخل مبلغاً صحيحاً');
                              return;
                            }
                            setGiftSending(true);
                            try {
                              await apiFetch('/api/wallet/transfer', {
                                method: 'POST',
                                body: JSON.stringify({ receiverId: giftTarget.id, amount: amt, roomId: activeRoomId }),
                              });
                              await refreshAuth();
                              pushCelebration({
                                kind: 'gift',
                                title: `تم إرسال ${amt} عملة`,
                                subtitle: `وصلت إلى محفظة ${giftTarget.name}`,
                              });
                              setGiftTarget(null);
                            } catch (err) {
                              setError((err as Error).message);
                            } finally {
                              setGiftSending(false);
                            }
                          }}
                          className="px-5 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
                        >
                          تحويل العملات الآن
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {inRoomStoreTab === 'packages' && (
                <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
                  {profilePackages.map((pkg) => {
                    const alreadyTier = Boolean(pkg.tier_grant && ownedTiers.includes(pkg.tier_grant));
                    return (
                      <div key={pkg.id} className="p-4 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-2xl">{pkg.badge_icon}</span>
                            <span className="text-xs font-bold font-mono-nums" style={{ color: pkg.accent_color }}>
                              {pkg.price_coins} عملة
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[#F5EFE6] mt-1">{pkg.name}</h4>
                          <p className="text-[11px] text-[#D9C3A3] mt-1">{pkg.description}</p>
                        </div>
                        {alreadyTier ? (
                          <span className="py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-bold text-center">
                            ✓ مفعّلة في حسابك
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={giftSending || user.wallet.balance < pkg.price_coins}
                            onClick={async () => {
                              setGiftSending(true);
                              try {
                                await apiFetch(`/api/store/profile-packages/${pkg.id}/buy`, { method: 'POST' });
                                await refreshAuth();
                                const updated = await apiFetch<{ packages: ProfilePackageItem[]; ownedTiers: string[] }>(
                                  '/api/store/profile-packages'
                                );
                                setOwnedTiers(updated.ownedTiers || []);
                                pushCelebration({
                                  kind: 'badge',
                                  title: `تم تفعيل ${pkg.badge_icon} ${pkg.name}`,
                                  subtitle: 'أصبحت ميزة التطوير ظاهرة في ملفك الشخصي والدردشة!',
                                });
                              } catch (err) {
                                setError((err as Error).message);
                              } finally {
                                setGiftSending(false);
                              }
                            }}
                            className="py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold disabled:opacity-45"
                          >
                            شراء وتفعيل الآن
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setGiftTarget(null);
                      navigate('store');
                    }}
                    className="sm:col-span-2 py-2.5 rounded-xl border border-[#D4AF37]/35 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37]/10"
                  >
                    الانتقال لصفحة المتجر الكاملة (الاشتراكات والحزم الجاهزة)
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Quick In-Room Song Request Modal */}
      {showSongReqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={() => setShowSongReqModal(false)}>
          <div className="w-full max-w-md glass-majlis-strong rounded-2xl p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <Music className="w-4 h-4 text-[#D4AF37]" />
                طلب أغنية أو شيلة للإذاعة
              </h3>
              <button onClick={() => setShowSongReqModal(false)} className="text-[#D9C3A3]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={songReqTitle}
              onChange={(e) => setSongReqTitle(e.target.value)}
              placeholder="اسم الأغنية أو الشيلة المطلوبة *"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <input
              value={songReqArtist}
              onChange={(e) => setSongReqArtist(e.target.value)}
              placeholder="اسم الفنان أو المنشد (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <textarea
              rows={2}
              value={songReqDedication}
              onChange={(e) => setSongReqDedication(e.target.value)}
              placeholder="إهداء أو رسالة مع الطلب (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={songReqBusy || !songReqTitle.trim()}
                onClick={async () => {
                  setSongReqBusy(true);
                  try {
                    await apiFetch('/api/radio/requests', {
                      method: 'POST',
                      body: JSON.stringify({
                        song_title: songReqTitle.trim(),
                        artist_name: songReqArtist.trim(),
                        dedication: songReqDedication.trim(),
                      }),
                    });
                    setSongReqTitle('');
                    setSongReqArtist('');
                    setSongReqDedication('');
                    setShowSongReqModal(false);
                    pushCelebration({
                      kind: 'info',
                      title: 'تم إرسال طلب الأغنية 🎵',
                      subtitle: 'سيظهر طلبك لمشرفي الإذاعة للموافقة والتشغيل.',
                    });
                  } catch (err) {
                    setError((err as Error).message);
                  } finally {
                    setSongReqBusy(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold disabled:opacity-50"
              >
                {songReqBusy ? 'جاري الإرسال...' : 'إرسال الطلب للإذاعة'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSongReqModal(false);
                  navigate('radio');
                }}
                className="px-3 py-2.5 rounded-xl border border-[#D4AF37]/30 text-xs font-bold text-[#D4AF37]"
              >
                فتح الراديو
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room Management Modal (Announcement, Invites, Moderators with Rank & Validity Days) */}
      {showRoomTools && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-majlis-strong rounded-2xl p-6 flex flex-col gap-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F5EFE6]">أدوات إدارة الغرفة</h3>
              <button onClick={() => setShowRoomTools(false)} className="text-[#D9C3A3]"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-[#D4AF37]">إعلان الغرفة</label>
              <div className="flex gap-2">
                <input
                  value={announcementInput}
                  onChange={(e) => setAnnouncementInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                />
                <button
                  onClick={async () => {
                    await apiFetch(`/api/rooms/${activeRoomId}/moderation`, {
                      method: 'POST',
                      body: JSON.stringify({ action: 'announcement', announcement: announcementInput }),
                    });
                    setShowRoomTools(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
                >
                  نشر
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-[#D4AF37]">دعوة عضو للغرفة (أو السماح له بالدخول)</label>
              <div className="flex gap-2">
                <input
                  value={inviteUserId}
                  onChange={(e) => setInviteUserId(e.target.value)}
                  placeholder="رقم المعرف ID للعضو"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                />
                <button
                  onClick={async () => {
                    await apiFetch(`/api/rooms/${activeRoomId}/invites`, {
                      method: 'POST',
                      body: JSON.stringify({ userId: Number(inviteUserId), allow: true }),
                    });
                    setInviteUserId('');
                    pushCelebration({ kind: 'info', title: 'تمت الدعوة', subtitle: 'تم السماح للعضو بدخول الغرفة.' });
                  }}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> دعوة
                </button>
              </div>
            </div>

            {(user.is_site_owner === 1 || roomInfo?.owner_id === user.id) && (
              <div className="flex flex-col gap-2.5 pt-3 border-t border-[#D4AF37]/15">
                <label className="text-xs font-bold text-[#D4AF37]">تعيين مشرف غرفة (الرتبة + مدة الصلاحية)</label>
                {rolesPresets.length > 0 && (
                  <select
                    value={modRoleId}
                    onChange={(e) => {
                      const rid = e.target.value;
                      setModRoleId(rid);
                      const preset = rolesPresets.find((r) => String(r.id) === rid);
                      if (preset) {
                        setModRankName(preset.name);
                        setModRankColor(preset.color || '#38BDF8');
                        setModPerms(preset.room_permissions || []);
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/35 text-xs text-[#F5EFE6]"
                  >
                    <option value="">اختيار رتبة من الرتب الأساسية (اختياري)...</option>
                    {rolesPresets.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={modUserId}
                    onChange={(e) => setModUserId(e.target.value)}
                    placeholder="رقم المعرف ID للعضو"
                    className="px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                  />
                  <input
                    value={modRankName}
                    onChange={(e) => setModRankName(e.target.value)}
                    placeholder="نوع الرتبة (مثال: مشرف مجلس)"
                    className="px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25">
                    <span className="text-[11px] text-[#D9C3A3]">لون الرتبة:</span>
                    <input
                      type="color"
                      value={modRankColor}
                      onChange={(e) => setModRankColor(e.target.value)}
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                  <select
                    value={modDurationDays}
                    onChange={(e) => setModDurationDays(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#0B0907] border border-[#D4AF37]/25 text-xs"
                  >
                    <option value={7}>صلاحية 7 أيام</option>
                    <option value={15}>صلاحية 15 يوماً</option>
                    <option value={30}>صلاحية 30 يوماً</option>
                    <option value={90}>صلاحية 90 يوماً</option>
                    <option value={0}>صلاحية دائمة</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-[#D9C3A3]">
                  {[
                    ['room.delete_messages', 'حذف الرسائل'],
                    ['room.mute_members', 'كتم الأعضاء'],
                    ['room.kick_members', 'طرد الأعضاء'],
                    ['room.ban_members', 'حظر الأعضاء'],
                    ['room.pin_messages', 'تثبيت الرسائل'],
                    ['room.post_announcements', 'نشر الإعلانات'],
                    ['room.manage_members', 'إدارة الأعضاء'],
                    ['room.view_reports', 'عرض البلاغات'],
                  ].map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={modPerms.includes(k)}
                        onChange={(e) =>
                          setModPerms((prev) => (e.target.checked ? [...prev, k] : prev.filter((x) => x !== k)))
                        }
                      />
                      {lbl}
                    </label>
                  ))}
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/rooms/${activeRoomId}/moderators`, {
                      method: 'POST',
                      body: JSON.stringify({
                        userId: Number(modUserId),
                        roleId: modRoleId ? Number(modRoleId) : undefined,
                        permissions: modPerms,
                        rankName: modRankName.trim() || 'مشرف غرفة',
                        rankColor: modRankColor,
                        durationDays: modDurationDays,
                      }),
                    });
                    setModUserId('');
                    setModRoleId('');
                    pushCelebration({
                      kind: 'info',
                      title: 'تم تعيين المشرف',
                      subtitle: `رتبة "${modRankName || 'مشرف غرفة'}" (${modDurationDays > 0 ? `${modDurationDays} يوم` : 'دائمة'}).`,
                    });
                  }}
                  className="mt-1 py-2 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-bold"
                >
                  حفظ رتبة وصلاحيات المشرف
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* In-Room Scheduled Contest Participation Modal */}
      {contestQuizOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={() => setContestQuizOpen(null)}>
          <div
            className="w-full max-w-lg rounded-2xl bg-[#14100C] border border-[#D4AF37]/45 p-5 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#FDE047] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D4AF37]" />
                  {contestQuizOpen.title}
                </h3>
                <p className="text-[11px] text-[#D9C3A3] mt-0.5 font-mono-nums">
                  الجائزة: {contestQuizOpen.reward_coins} عملة · تُحوّل مباشرة عند اعتماد الفائز
                </p>
              </div>
              <button onClick={() => setContestQuizOpen(null)} className="text-[#D9C3A3] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {contestQuizError && (
              <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                {contestQuizError}
              </div>
            )}

            <div className="flex flex-col gap-3">
              {contestQuizOpen.questions.map((q, idx) => (
                <div key={q.id} className="p-3.5 rounded-xl bg-[#0B0907] border border-white/10 flex flex-col gap-2.5">
                  <p className="text-xs sm:text-sm font-bold text-[#F5EFE6]">
                    {idx + 1}. {q.q}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => setContestAnswers((prev) => ({ ...prev, [String(q.id)]: oi }))}
                        className={`p-2.5 rounded-xl border text-right text-xs font-semibold transition-colors ${
                          contestAnswers[String(q.id)] === oi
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
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={contestQuizBusy}
                onClick={submitRoomContest}
                className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-60"
              >
                {contestQuizBusy ? 'جاري اعتماد الإجابة...' : 'اعتماد الإجابة وإرسال النتيجة'}
              </button>
              <button
                type="button"
                onClick={() => setContestQuizOpen(null)}
                className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-[#D9C3A3]"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
