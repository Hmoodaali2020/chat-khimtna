import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CalendarHeart,
  Check,
  CreditCard,
  Crown,
  DoorOpen,
  Eye,
  EyeOff,
  Flame,
  Frame,
  Gem,
  Gift,
  Hash,
  Lock,
  MessageSquareText,
  Percent,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import { CHAT_PERKS_CATALOG } from '../constants/chatPerks';
import {
  SEASON_CATEGORY_META,
  SEASON_ICON_OPTIONS,
  SeasonIcon,
  type SeasonCategoryKey,
} from './SeasonIcon';
import type {
  FirstTenPackageItem,
  JodCoinPackageItem,
  JodPurchaseOrderItem,
  ProfilePackageItem,
  SpecialIdItem,
} from '../types/kheimtna';

type NotifyFn = (item: { kind: 'badge' | 'level' | 'gift' | 'info' | 'owner'; title: string; subtitle: string }) => void;

type AdminStoreSubTab =
  | 'jod-orders'
  | 'jod-packages'
  | 'seasonal'
  | 'packages'
  | 'gifts'
  | 'profile-frames'
  | 'luxury-avatars'
  | 'chat-frames'
  | 'entry-packs'
  | 'special-ids'
  | 'offers'
  | 'phrase-packs'
  | 'subs';

interface AdminGiftRow {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  rarity: string;
  icon: string;
  is_active: number;
}
interface AdminSubRow {
  id: number;
  name: string;
  price_coins: number;
  duration_days: number;
  features_json: string;
  color: string;
  is_active: number;
}
interface AdminProfileFrameRow {
  id: number;
  frame_key: string;
  name: string;
  description: string;
  price_coins: number;
  accent_color: string;
  icon: string;
  is_active: number;
}
interface AdminLuxuryAvatarRow {
  id: number;
  avatar_key: string;
  name: string;
  description: string;
  url: string;
  price_coins: number;
  accent_color: string;
  is_active: number;
}
interface AdminChatFrameRow {
  id: number;
  frame_key: string;
  name: string;
  description: string;
  css_class: string;
  price_coins: number;
  preview_color: string;
  is_active: number;
}
interface AdminEntryPackRow {
  id: number;
  pack_key: string;
  name: string;
  description: string;
  template_text: string;
  icon: string;
  accent_color: string;
  price_coins: number;
  is_active: number;
}
interface AdminOfferRow {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  tag: string;
  price_coins: number;
  original_price: number;
  bonus_coins: number;
  bonus_xp: number;
  accent_color: string;
  is_active: number;
}
interface AdminPhrasePackRow {
  id: number;
  name: string;
  description: string;
  price_coins: number;
  badge_color: string;
  icon: string;
}

interface CatalogResponse {
  gifts: AdminGiftRow[];
  subscriptions: AdminSubRow[];
  profilePackages: ProfilePackageItem[];
  profileFrames: AdminProfileFrameRow[];
  luxuryAvatars: AdminLuxuryAvatarRow[];
  chatFrames: AdminChatFrameRow[];
  entryPacks: AdminEntryPackRow[];
  offers: AdminOfferRow[];
  phrasePacks: AdminPhrasePackRow[];
  specialIds: SpecialIdItem[];
  jodPackages: JodCoinPackageItem[];
  firstTenPackages: FirstTenPackageItem[];
  jodOrders: JodPurchaseOrderItem[];
}

const GIFT_CATS = ['بسيطة', 'فاخرة', 'رومانسية', 'بدوية', 'ملكية', 'أسطورية', 'نادرة'];
const GIFT_RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];

const inputCls =
  'px-2.5 py-2 rounded-lg bg-[#0B0907] border border-white/12 text-xs text-[#F5EFE6] placeholder:text-[#D9C3A3]/45 focus:outline-none focus:border-[#D4AF37]/60';

export function AdminStoreManager({ notify, isOwner }: { notify: NotifyFn; isOwner: boolean }) {
  const [subTab, setSubTab] = useState<AdminStoreSubTab>('jod-orders');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [catalog, setCatalog] = useState<CatalogResponse>({
    gifts: [],
    subscriptions: [],
    profilePackages: [],
    profileFrames: [],
    luxuryAvatars: [],
    chatFrames: [],
    entryPacks: [],
    offers: [],
    phrasePacks: [],
    specialIds: [],
    jodPackages: [],
    firstTenPackages: [],
    jodOrders: [],
  });

  const [seasonFilter, setSeasonFilter] = useState<'all' | SeasonCategoryKey>('all');
  const [giftSearch, setGiftSearch] = useState('');
  const [frameSearch, setFrameSearch] = useState('');
  const [busyId, setBusyId] = useState('');

  // Draft forms for creating items
  const [newPkg, setNewPkg] = useState({
    name: '',
    season_label: '',
    season_category: 'seasons' as SeasonCategoryKey,
    icon_name: 'sparkles',
    price_coins: '650',
    free_cover_grant: '2',
    accent_color: '#10B981',
    accent_secondary: '#D4AF37',
    included_frame_key: '',
    description: '',
  });
  const [newGift, setNewGift] = useState({ name: '', icon: '🎁', price: '100', category: 'فاخرة' });
  const [newSpecialId, setNewSpecialId] = useState({
    code_id: '',
    label: 'معرّف مميز',
    category: 'ملكي',
    price_coins: '1000',
    original_price: '',
    offer_label: '',
    is_featured_offer: false,
  });
  const [newOffer, setNewOffer] = useState({
    title: '',
    subtitle: '',
    description: '',
    price_coins: '500',
    original_price: '750',
    bonus_coins: '150',
    bonus_xp: '200',
    tag: 'عرض خاص',
    accent_color: '#E11D48',
  });
  const [newJodPkg, setNewJodPkg] = useState({
    title: '',
    subtitle: '',
    description: '',
    tag: 'باقة شحن',
    coins_amount: '1000',
    bonus_coins: '150',
    price_jod: '5',
    accent_color: '#D4AF37',
    chat_perks: ['welcome_highlight'] as string[],
  });
  const [orderNotes, setOrderNotes] = useState<Record<number, string>>({});

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const data = await apiFetch<CatalogResponse>('/api/admin/store/catalog');
      setCatalog(data);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const seasonalPkgs = useMemo(
    () => catalog.profilePackages.filter((p) => p.package_type === 'seasonal'),
    [catalog.profilePackages]
  );
  const standardPkgs = useMemo(
    () => catalog.profilePackages.filter((p) => p.package_type !== 'seasonal'),
    [catalog.profilePackages]
  );
  const approvedSeasonalCount = useMemo(
    () => seasonalPkgs.filter((p) => p.is_owner_approved === 1).length,
    [seasonalPkgs]
  );
  const pendingSeasonalCount = seasonalPkgs.length - approvedSeasonalCount;

  const visibleSeasonal = useMemo(
    () => (seasonFilter === 'all' ? seasonalPkgs : seasonalPkgs.filter((p) => p.season_category === seasonFilter)),
    [seasonalPkgs, seasonFilter]
  );

  const run = async (key: string, fn: () => Promise<void>, okTitle?: string, okSub?: string) => {
    setErr('');
    setBusyId(key);
    try {
      await fn();
      await load();
      if (okTitle) notify({ kind: 'badge', title: okTitle, subtitle: okSub || 'تم حفظ التغييرات بنجاح' });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusyId('');
    }
  };

  const pendingOrdersCount = useMemo(
    () => (catalog.jodOrders || []).filter((o) => o.status === 'pending').length,
    [catalog.jodOrders]
  );

  const subTabs: Array<{
    id: AdminStoreSubTab;
    label: string;
    count: number;
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'jod-orders', label: 'طلبات الشحن (د.أ)', count: pendingOrdersCount, accent: '#D4AF37', icon: CreditCard },
    { id: 'jod-packages', label: 'باقات الدينار وأول 10', count: (catalog.jodPackages || []).length + (catalog.firstTenPackages || []).length, accent: '#F59E0B', icon: Banknote },
    { id: 'seasonal', label: 'باقات المواسم', count: seasonalPkgs.length, accent: '#10B981', icon: CalendarHeart },
    { id: 'packages', label: 'باقات الترقية', count: standardPkgs.length, accent: '#8B5CF6', icon: Crown },
    { id: 'gifts', label: 'الهدايا', count: catalog.gifts.length, accent: '#F59E0B', icon: Gift },
    { id: 'profile-frames', label: 'إطارات الملف', count: catalog.profileFrames.length, accent: '#3B82F6', icon: Gem },
    { id: 'luxury-avatars', label: 'الأفتارات', count: catalog.luxuryAvatars.length, accent: '#F43F5E', icon: UserRound },
    { id: 'chat-frames', label: 'إطارات الدردشة', count: catalog.chatFrames.length, accent: '#06B6D4', icon: Frame },
    { id: 'entry-packs', label: 'رسائل الدخول', count: catalog.entryPacks.length, accent: '#F97316', icon: DoorOpen },
    { id: 'special-ids', label: 'المعرّفات ID', count: catalog.specialIds.length, accent: '#6366F1', icon: Hash },
    { id: 'offers', label: 'العروض الخاصة', count: catalog.offers.length, accent: '#E11D48', icon: Percent },
    { id: 'phrase-packs', label: 'العبارات الجاهزة', count: catalog.phrasePacks.length, accent: '#0EA5E9', icon: MessageSquareText },
    { id: 'subs', label: 'الاشتراكات VIP', count: catalog.subscriptions.length, accent: '#D4AF37', icon: ShieldCheck },
  ];

  const handleCreatePackage = (type: 'seasonal' | 'standard') => {
    if (!newPkg.name.trim()) {
      setErr('أدخل اسم الباقة أولاً');
      return;
    }
    run(
      `create-pkg-${type}`,
      async () => {
        await apiFetch('/api/admin/profile-packages', {
          method: 'POST',
          body: JSON.stringify({
            name: newPkg.name.trim(),
            season_label: type === 'seasonal' ? newPkg.season_label.trim() : '',
            season_category: type === 'seasonal' ? newPkg.season_category : '',
            icon_name: newPkg.icon_name,
            price_coins: Math.max(1, Number(newPkg.price_coins) || 400),
            free_cover_grant: Math.max(0, Number(newPkg.free_cover_grant) || 0),
            accent_color: newPkg.accent_color,
            accent_secondary: newPkg.accent_secondary,
            included_frame_key: newPkg.included_frame_key || null,
            description: newPkg.description.trim(),
            package_type: type,
          }),
        });
        setNewPkg({
          ...newPkg,
          name: '',
          season_label: '',
          description: '',
        });
      },
      type === 'seasonal' ? 'تمت إضافة الباقة الموسمية (مخفية)' : 'تمت إضافة باقة الترقية',
      type === 'seasonal'
        ? 'تبقى مخفية عن المتجر حتى تضغط على زر موافقة ونشر.'
        : 'أصبحت الباقة متاحة الآن في قسم باقات الترقية.'
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#F5EFE6]">إدارة أقسام المتجر والباقات</h2>
          <p className="text-xs text-[#D9C3A3] mt-0.5">
            تعديل شامل لجميع فئات المتجر · المواسم المعتمدة:{' '}
            <strong className="text-emerald-400 font-mono-nums tabular-nums">{approvedSeasonalCount}</strong> · بانتظار الموافقة:{' '}
            <strong className="text-amber-300 font-mono-nums tabular-nums">{pendingSeasonalCount}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-[#14100C] border border-white/15 text-xs font-bold text-[#F5EFE6] hover:border-[#D4AF37]/40 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث الكتالوج</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition ${
                active ? 'text-[#0B0907]' : 'bg-[#14100C] border-white/10 text-[#D9C3A3] hover:text-[#F5EFE6]'
              }`}
              style={active ? { backgroundColor: t.accent, borderColor: t.accent } : undefined}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </span>
              <span className="font-mono-nums tabular-nums text-[11px] opacity-85">{t.count}</span>
            </button>
          );
        })}
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{err}</div>
      )}

      {/* 1 & 2. SEASONAL OR STANDARD PACKAGES */}
      {(subTab === 'seasonal' || subTab === 'packages') && (
        <div className="flex flex-col gap-4">
          {subTab === 'seasonal' && (
            <div className="p-4 rounded-2xl bg-[#14100C] border border-emerald-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSeasonFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    seasonFilter === 'all'
                      ? 'bg-emerald-500 text-[#0B0907] border-emerald-500'
                      : 'bg-[#0B0907] text-[#D9C3A3] border-white/10'
                  }`}
                >
                  الكل ({seasonalPkgs.length})
                </button>
                {(Object.keys(SEASON_CATEGORY_META) as SeasonCategoryKey[]).map((key) => {
                  const m = SEASON_CATEGORY_META[key];
                  const cnt = seasonalPkgs.filter((p) => p.season_category === key).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSeasonFilter(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                        seasonFilter === key
                          ? 'text-[#0B0907]'
                          : 'bg-[#0B0907] text-[#D9C3A3] border-white/10'
                      }`}
                      style={
                        seasonFilter === key ? { backgroundColor: m.accent, borderColor: m.accent } : undefined
                      }
                    >
                      <SeasonIcon name={m.iconName} className="w-3.5 h-3.5" />
                      <span>{m.shortLabel} ({cnt})</span>
                    </button>
                  );
                })}
              </div>

              {isOwner ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === 'bulk-approve'}
                    onClick={() =>
                      run(
                        'bulk-approve',
                        async () => {
                          await apiFetch('/api/admin/profile-packages/bulk-approval', {
                            method: 'POST',
                            body: JSON.stringify({ season_category: seasonFilter, approved: true }),
                          });
                        },
                        'تم اعتماد ونشر الباقات المحددة'
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 text-[#0B0907] text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>الموافقة على الكل</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === 'bulk-hide'}
                    onClick={() =>
                      run(
                        'bulk-hide',
                        async () => {
                          await apiFetch('/api/admin/profile-packages/bulk-approval', {
                            method: 'POST',
                            body: JSON.stringify({ season_category: seasonFilter, approved: false }),
                          });
                        },
                        'تم إخفاء الباقات المحددة عن المتجر'
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-white/10 text-[#F5EFE6] text-xs font-bold flex items-center gap-1.5 hover:bg-white/15"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>إخفاء الكل</span>
                  </button>
                </div>
              ) : (
                <span className="text-xs text-amber-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> الموافقة والإخفاء حصريان لمالك الموقع
                </span>
              )}
            </div>
          )}

          {/* Create Package Form */}
          <div className="p-4 rounded-2xl bg-[#14100C] border border-white/10 flex flex-col gap-3">
            <h3 className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              <span>{subTab === 'seasonal' ? 'إضافة باقة موسمية جديدة (تبدأ مخفية حتى موافقة المالك)' : 'إضافة باقة ترقية جديدة'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                className={inputCls}
                placeholder="اسم الباقة"
                value={newPkg.name}
                onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value })}
              />
              {subTab === 'seasonal' && (
                <>
                  <input
                    className={inputCls}
                    placeholder="وسم الموسم (مثال: موسم الشتاء)"
                    value={newPkg.season_label}
                    onChange={(e) => setNewPkg({ ...newPkg, season_label: e.target.value })}
                  />
                  <select
                    className={inputCls}
                    value={newPkg.season_category}
                    onChange={(e) => setNewPkg({ ...newPkg, season_category: e.target.value as SeasonCategoryKey })}
                  >
                    {(Object.keys(SEASON_CATEGORY_META) as SeasonCategoryKey[]).map((k) => (
                      <option key={k} value={k}>
                        {SEASON_CATEGORY_META[k].label}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <select
                className={inputCls}
                value={newPkg.icon_name}
                onChange={(e) => setNewPkg({ ...newPkg, icon_name: e.target.value })}
              >
                {SEASON_ICON_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                className={`${inputCls} font-mono-nums`}
                placeholder="السعر بالعملات"
                value={newPkg.price_coins}
                onChange={(e) => setNewPkg({ ...newPkg, price_coins: e.target.value })}
              />
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono-nums`}
                placeholder="تغييرات الغلاف المجانية"
                value={newPkg.free_cover_grant}
                onChange={(e) => setNewPkg({ ...newPkg, free_cover_grant: e.target.value })}
              />
              <select
                className={inputCls}
                value={newPkg.included_frame_key}
                onChange={(e) => setNewPkg({ ...newPkg, included_frame_key: e.target.value })}
              >
                <option value="">بدون إطار مضمّن</option>
                {catalog.profileFrames.map((f) => (
                  <option key={f.frame_key} value={f.frame_key}>
                    {f.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newPkg.accent_color}
                  onChange={(e) => setNewPkg({ ...newPkg, accent_color: e.target.value })}
                  className="h-9 w-11 rounded bg-transparent cursor-pointer"
                  title="اللون الأساسي"
                />
                <input
                  type="color"
                  value={newPkg.accent_secondary}
                  onChange={(e) => setNewPkg({ ...newPkg, accent_secondary: e.target.value })}
                  className="h-9 w-11 rounded bg-transparent cursor-pointer"
                  title="اللون الثانوي"
                />
                <button
                  type="button"
                  onClick={() => handleCreatePackage(subTab === 'seasonal' ? 'seasonal' : 'standard')}
                  className="flex-1 h-9 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:bg-[#E5C158]"
                >
                  إضافة
                </button>
              </div>
              <input
                className={`${inputCls} sm:col-span-2 lg:col-span-4`}
                placeholder="وصف مختصر للباقة"
                value={newPkg.description}
                onChange={(e) => setNewPkg({ ...newPkg, description: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(subTab === 'seasonal' ? visibleSeasonal : standardPkgs).map((pkg) => (
              <PackageEditorCard
                key={pkg.id}
                pkg={pkg}
                frames={catalog.profileFrames}
                isOwner={isOwner}
                busy={busyId === `pkg-${pkg.id}`}
                onSave={(patch) =>
                  run(
                    `pkg-${pkg.id}`,
                    () => apiFetch(`/api/admin/profile-packages/${pkg.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                    `تم حفظ ${patch.name}`
                  )
                }
                onToggleApproval={(approved) =>
                  run(
                    `pkg-${pkg.id}`,
                    () =>
                      apiFetch(`/api/admin/profile-packages/${pkg.id}/approval`, {
                        method: 'PATCH',
                        body: JSON.stringify({ approved }),
                      }),
                    approved ? `تم اعتماد ونشر ${pkg.name}` : `تم إخفاء ${pkg.name}`
                  )
                }
                onDelete={() =>
                  run(
                    `pkg-${pkg.id}`,
                    () => apiFetch(`/api/admin/profile-packages/${pkg.id}`, { method: 'DELETE' }),
                    `تم حذف ${pkg.name}`
                  )
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* 3. GIFTS */}
      {subTab === 'gifts' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-2xl bg-[#14100C] border border-amber-500/20 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <input
              className={inputCls}
              placeholder="اسم الهدية"
              value={newGift.name}
              onChange={(e) => setNewGift({ ...newGift, name: e.target.value })}
            />
            <input
              className={inputCls}
              placeholder="الرمز (إيموجي)"
              value={newGift.icon}
              onChange={(e) => setNewGift({ ...newGift, icon: e.target.value })}
            />
            <input
              type="number"
              min={1}
              className={`${inputCls} font-mono-nums`}
              placeholder="السعر"
              value={newGift.price}
              onChange={(e) => setNewGift({ ...newGift, price: e.target.value })}
            />
            <select
              className={inputCls}
              value={newGift.category}
              onChange={(e) => setNewGift({ ...newGift, category: e.target.value })}
            >
              {GIFT_CATS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newGift.name.trim()) return;
                run(
                  'new-gift',
                  async () => {
                    await apiFetch('/api/admin/gifts', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: newGift.name.trim(),
                        icon: newGift.icon.trim() || '🎁',
                        price: Math.max(1, Number(newGift.price) || 100),
                        category: newGift.category,
                      }),
                    });
                    setNewGift({ name: '', icon: '🎁', price: '100', category: 'فاخرة' });
                  },
                  'تمت إضافة الهدية'
                );
              }}
              className="rounded-lg bg-amber-500 text-[#0B0907] text-xs font-extrabold py-2"
            >
              إضافة هدية
            </button>
          </div>

          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} w-full pr-8`}
              placeholder="ابحث في الهدايا..."
              value={giftSearch}
              onChange={(e) => setGiftSearch(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {catalog.gifts
              .filter((g) => !giftSearch.trim() || g.name.includes(giftSearch.trim()) || g.category.includes(giftSearch.trim()))
              .map((g) => (
                <GiftEditorRow
                  key={g.id}
                  gift={g}
                  onSave={(patch) =>
                    run(
                      `gift-${g.id}`,
                      () => apiFetch(`/api/admin/gifts/${g.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                      `تم تحديث ${patch.name}`
                    )
                  }
                  onDelete={() =>
                    run(
                      `gift-${g.id}`,
                      () => apiFetch(`/api/admin/gifts/${g.id}`, { method: 'DELETE' }),
                      `تم حذف ${g.name}`
                    )
                  }
                />
              ))}
          </div>
        </div>
      )}

      {/* 4. PROFILE FRAMES */}
      {subTab === 'profile-frames' && (
        <div className="flex flex-col gap-4">
          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} w-full pr-8`}
              placeholder="ابحث في إطارات الملف..."
              value={frameSearch}
              onChange={(e) => setFrameSearch(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {catalog.profileFrames
              .filter((f) => !frameSearch.trim() || f.name.includes(frameSearch.trim()))
              .map((f) => (
                <SimpleItemEditor
                  key={f.id}
                  name={f.name}
                  icon={f.icon}
                  price={f.price_coins}
                  color={f.accent_color}
                  description={f.description}
                  isActive={f.is_active !== 0}
                  onSave={(d) =>
                    run(
                      `pf-${f.id}`,
                      () =>
                        apiFetch(`/api/admin/profile-frames/${f.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            name: d.name,
                            icon: d.icon,
                            price_coins: d.price,
                            accent_color: d.color,
                            description: d.description,
                            is_active: d.isActive,
                          }),
                        }),
                      `تم تحديث ${d.name}`
                    )
                  }
                />
              ))}
          </div>
        </div>
      )}

      {/* 5. LUXURY AVATARS */}
      {subTab === 'luxury-avatars' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {catalog.luxuryAvatars.map((av) => (
            <SimpleItemEditor
              key={av.id}
              thumbUrl={av.url}
              name={av.name}
              price={av.price_coins}
              color={av.accent_color}
              description={av.description}
              isActive={av.is_active !== 0}
              onSave={(d) =>
                run(
                  `av-${av.id}`,
                  () =>
                    apiFetch(`/api/admin/luxury-avatars/${av.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: d.name,
                        price_coins: d.price,
                        accent_color: d.color,
                        description: d.description,
                        is_active: d.isActive,
                      }),
                    }),
                  `تم تحديث ${d.name}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* 6. CHAT FRAMES */}
      {subTab === 'chat-frames' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {catalog.chatFrames.map((cf) => (
            <SimpleItemEditor
              key={cf.id}
              previewClass={cf.css_class}
              name={cf.name}
              price={cf.price_coins}
              color={cf.preview_color || '#06B6D4'}
              description={cf.description}
              isActive={cf.is_active !== 0}
              onSave={(d) =>
                run(
                  `cf-${cf.id}`,
                  () =>
                    apiFetch(`/api/admin/chat-frames/${cf.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: d.name,
                        price_coins: d.price,
                        preview_color: d.color,
                        description: d.description,
                        is_active: d.isActive,
                      }),
                    }),
                  `تم تحديث ${d.name}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* 7. ENTRY PACKS */}
      {subTab === 'entry-packs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {catalog.entryPacks.map((ep) => (
            <SimpleItemEditor
              key={ep.id}
              name={ep.name}
              icon={ep.icon}
              price={ep.price_coins}
              color={ep.accent_color || '#F97316'}
              description={ep.description}
              extraLabel="نص الدخول ({name})"
              extraValue={ep.template_text}
              isActive={ep.is_active !== 0}
              onSave={(d) =>
                run(
                  `ep-${ep.id}`,
                  () =>
                    apiFetch(`/api/admin/entry-packs/${ep.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: d.name,
                        icon: d.icon,
                        price_coins: d.price,
                        accent_color: d.color,
                        description: d.description,
                        template_text: d.extraValue,
                        is_active: d.isActive,
                      }),
                    }),
                  `تم تحديث ${d.name}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* 8. SPECIAL IDS */}
      {subTab === 'special-ids' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-2xl bg-[#14100C] border border-indigo-500/25 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 items-center">
            <input
              type="number"
              min={2}
              className={`${inputCls} font-mono-nums`}
              placeholder="الرقم (أكبر من 1)"
              value={newSpecialId.code_id}
              onChange={(e) => setNewSpecialId({ ...newSpecialId, code_id: e.target.value })}
            />
            <input
              className={inputCls}
              placeholder="الوصف"
              value={newSpecialId.label}
              onChange={(e) => setNewSpecialId({ ...newSpecialId, label: e.target.value })}
            />
            <input
              type="number"
              min={1}
              className={`${inputCls} font-mono-nums`}
              placeholder="السعر"
              value={newSpecialId.price_coins}
              onChange={(e) => setNewSpecialId({ ...newSpecialId, price_coins: e.target.value })}
            />
            <input
              type="number"
              min={0}
              className={`${inputCls} font-mono-nums`}
              placeholder="قبل الخصم (اختياري)"
              value={newSpecialId.original_price}
              onChange={(e) => setNewSpecialId({ ...newSpecialId, original_price: e.target.value })}
            />
            <input
              className={inputCls}
              placeholder="عنوان العرض"
              value={newSpecialId.offer_label}
              onChange={(e) => setNewSpecialId({ ...newSpecialId, offer_label: e.target.value })}
            />
            <label className="flex items-center gap-1.5 text-xs text-[#D9C3A3] cursor-pointer">
              <input
                type="checkbox"
                checked={newSpecialId.is_featured_offer}
                onChange={(e) => setNewSpecialId({ ...newSpecialId, is_featured_offer: e.target.checked })}
              />
              <span>عرض مميز</span>
            </label>
            <button
              type="button"
              onClick={() => {
                if (!newSpecialId.code_id) return;
                run(
                  'new-sid',
                  async () => {
                    await apiFetch('/api/admin/special-ids', {
                      method: 'POST',
                      body: JSON.stringify({
                        code_id: Number(newSpecialId.code_id),
                        label: newSpecialId.label,
                        category: newSpecialId.category,
                        price_coins: Number(newSpecialId.price_coins) || 1000,
                        original_price: newSpecialId.original_price ? Number(newSpecialId.original_price) : 0,
                        offer_label: newSpecialId.offer_label,
                        is_featured_offer: newSpecialId.is_featured_offer,
                      }),
                    });
                    setNewSpecialId({ ...newSpecialId, code_id: '', offer_label: '', original_price: '' });
                  },
                  `تمت إضافة المعرّف #${newSpecialId.code_id}`
                );
              }}
              className="py-2 rounded-lg bg-indigo-500 text-white text-xs font-extrabold"
            >
              إضافة ID
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {catalog.specialIds.map((sid) => (
              <SpecialIdEditorRow
                key={sid.id}
                sid={sid}
                onSave={(patch) =>
                  run(
                    `sid-${sid.id}`,
                    () => apiFetch(`/api/admin/special-ids/${sid.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                    `تم تحديث #${sid.code_id}`
                  )
                }
                onDelete={() =>
                  run(
                    `sid-${sid.id}`,
                    () => apiFetch(`/api/admin/special-ids/${sid.id}`, { method: 'DELETE' }),
                    `تم حذف #${sid.code_id}`
                  )
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* 9. OFFERS */}
      {subTab === 'offers' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-2xl bg-[#14100C] border border-rose-500/25 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              className={inputCls}
              placeholder="عنوان العرض"
              value={newOffer.title}
              onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })}
            />
            <input
              className={inputCls}
              placeholder="عنوان فرعي"
              value={newOffer.subtitle}
              onChange={(e) => setNewOffer({ ...newOffer, subtitle: e.target.value })}
            />
            <input
              className={inputCls}
              placeholder="الوسم (مثال: عرض محدود)"
              value={newOffer.tag}
              onChange={(e) => setNewOffer({ ...newOffer, tag: e.target.value })}
            />
            <input
              type="number"
              className={`${inputCls} font-mono-nums`}
              placeholder="السعر"
              value={newOffer.price_coins}
              onChange={(e) => setNewOffer({ ...newOffer, price_coins: e.target.value })}
            />
            <input
              type="number"
              className={`${inputCls} font-mono-nums`}
              placeholder="السعر الأصلي"
              value={newOffer.original_price}
              onChange={(e) => setNewOffer({ ...newOffer, original_price: e.target.value })}
            />
            <input
              type="number"
              className={`${inputCls} font-mono-nums`}
              placeholder="عملات إضافية"
              value={newOffer.bonus_coins}
              onChange={(e) => setNewOffer({ ...newOffer, bonus_coins: e.target.value })}
            />
            <input
              type="number"
              className={`${inputCls} font-mono-nums`}
              placeholder="خبرة XP إضافية"
              value={newOffer.bonus_xp}
              onChange={(e) => setNewOffer({ ...newOffer, bonus_xp: e.target.value })}
            />
            <button
              type="button"
              onClick={() => {
                if (!newOffer.title.trim()) return;
                run(
                  'new-offer',
                  async () => {
                    await apiFetch('/api/admin/offers', {
                      method: 'POST',
                      body: JSON.stringify({
                        ...newOffer,
                        price_coins: Number(newOffer.price_coins) || 500,
                        original_price: Number(newOffer.original_price) || 750,
                        bonus_coins: Number(newOffer.bonus_coins) || 0,
                        bonus_xp: Number(newOffer.bonus_xp) || 0,
                      }),
                    });
                    setNewOffer({ ...newOffer, title: '', subtitle: '', description: '' });
                  },
                  'تمت إضافة العرض الخاص'
                );
              }}
              className="py-2 rounded-lg bg-rose-600 text-white text-xs font-extrabold"
            >
              إضافة عرض
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {catalog.offers.map((o) => (
              <OfferEditorRow
                key={o.id}
                offer={o}
                onSave={(patch) =>
                  run(
                    `off-${o.id}`,
                    () => apiFetch(`/api/admin/offers/${o.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                    `تم تحديث ${patch.title}`
                  )
                }
                onDelete={() =>
                  run(
                    `off-${o.id}`,
                    () => apiFetch(`/api/admin/offers/${o.id}`, { method: 'DELETE' }),
                    `تم حذف ${o.title}`
                  )
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* 10. PHRASE PACKS */}
      {subTab === 'phrase-packs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {catalog.phrasePacks.map((pp) => (
            <SimpleItemEditor
              key={pp.id}
              name={pp.name}
              icon={pp.icon}
              price={pp.price_coins}
              color={pp.badge_color || '#0EA5E9'}
              description={pp.description}
              onSave={(d) =>
                run(
                  `pp-${pp.id}`,
                  () =>
                    apiFetch(`/api/admin/phrase-packs/${pp.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: d.name,
                        icon: d.icon,
                        price_coins: d.price,
                        badge_color: d.color,
                        description: d.description,
                      }),
                    }),
                  `تم تحديث ${d.name}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* 11. VIP SUBSCRIPTIONS */}
      {subTab === 'subs' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {catalog.subscriptions.map((s) => (
            <SubEditorCard
              key={s.id}
              sub={s}
              onSave={(patch) =>
                run(
                  `sub-${s.id}`,
                  () => apiFetch(`/api/admin/subscriptions/${s.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                  `تم تحديث ${patch.name}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* 12. JOD PURCHASE ORDERS */}
      {subTab === 'jod-orders' && (
        <div className="flex flex-col gap-4">
          {(catalog.jodOrders || []).length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#14100C] border border-white/10 text-center text-xs text-[#D9C3A3]">
              لا توجد طلبات شحن بالدينار الأردني حتى الآن.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {(catalog.jodOrders || []).map((ord) => {
                const pending = ord.status === 'pending';
                const busy = busyId === `ord-${ord.id}`;
                return (
                  <div
                    key={ord.id}
                    className={`p-4 rounded-2xl bg-[#14100C] border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      pending ? 'border-[#D4AF37]/45' : 'border-white/10 opacity-85'
                    }`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                            ord.order_type === 'first_ten'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-[#D4AF37]/20 text-[#D4AF37]'
                          }`}
                        >
                          {ord.order_type === 'first_ten' ? 'باقة أول 10 مشتركين' : 'شحن عملات د.أ'}
                        </span>
                        <h4 className="text-sm font-bold text-[#F5EFE6]">{ord.title}</h4>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            ord.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : ord.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {ord.status === 'approved' ? 'معتمد' : ord.status === 'rejected' ? 'مرفوض' : 'بانتظار الاعتماد'}
                        </span>
                      </div>
                      <p className="text-xs text-[#D9C3A3]">
                        العضو: <strong className="text-[#F5EFE6]">{ord.display_name || ord.username}</strong> (@{ord.username} · ID{' '}
                        {ord.public_id || ord.user_id}) · المبلغ:{' '}
                        <strong className="text-[#D4AF37] font-mono-nums">{Number(ord.amount_jod).toFixed(2)} د.أ</strong> · الرصيد:{' '}
                        <strong className="text-emerald-300 font-mono-nums">{ord.coins_to_grant.toLocaleString()} عملة</strong>
                      </p>
                      <p className="text-[11px] text-[#C8B294]">
                        الوسيلة: {ord.payment_method}
                        {ord.payment_reference ? ` · مرجع التحويل: ${ord.payment_reference}` : ''} ·{' '}
                        {new Date(ord.created_at).toLocaleString('ar-SA')}
                      </p>
                      {ord.user_note && <p className="text-[11px] text-[#F5EFE6]/85">ملاحظة العضو: {ord.user_note}</p>}
                      {ord.admin_note && !pending && <p className="text-[11px] text-amber-300">ملاحظة الإدارة: {ord.admin_note}</p>}
                    </div>

                    {pending && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <input
                          className={`${inputCls} sm:w-48`}
                          placeholder="ملاحظة للعضو (اختياري)"
                          value={orderNotes[ord.id] || ''}
                          onChange={(e) => setOrderNotes({ ...orderNotes, [ord.id]: e.target.value })}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            run(
                              `ord-${ord.id}`,
                              () =>
                                apiFetch(`/api/admin/jod-orders/${ord.id}/approve`, {
                                  method: 'POST',
                                  body: JSON.stringify({ admin_note: orderNotes[ord.id] || '' }),
                                }),
                              'تم اعتماد الطلب وتفعيل الباقة للعضو'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-[#0B0907] text-xs font-extrabold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>اعتماد وتفعيل فوري</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            run(
                              `ord-${ord.id}`,
                              () =>
                                apiFetch(`/api/admin/jod-orders/${ord.id}/reject`, {
                                  method: 'POST',
                                  body: JSON.stringify({ admin_note: orderNotes[ord.id] || '' }),
                                }),
                              'تم رفض الطلب'
                            )
                          }
                          className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 13. JOD PACKAGES & FIRST 10 BUYERS */}
      {subTab === 'jod-packages' && (
        <div className="flex flex-col gap-6">
          {/* First-10 Package Editor */}
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>إدارة باقة أول 10 مشتركين بالشراء</span>
            </h3>
            <div className="flex flex-col gap-3">
              {(catalog.firstTenPackages || []).map((ftp) => (
                <FirstTenEditorCard
                  key={ftp.id}
                  pkg={ftp}
                  entryPacks={catalog.entryPacks}
                  chatFrames={catalog.chatFrames}
                  busy={busyId === `ftp-${ftp.id}`}
                  onSave={(patch) =>
                    run(
                      `ftp-${ftp.id}`,
                      () => apiFetch(`/api/admin/first-ten-packages/${ftp.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                      `تم حفظ إعدادات "${patch.title || ftp.title}"`
                    )
                  }
                />
              ))}
            </div>
          </div>

          {/* Add New JOD Package */}
          <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/30 flex flex-col gap-3">
            <h3 className="text-xs font-bold text-[#F5EFE6] flex items-center gap-2">
              <KheimtnaCoinIcon className="w-4 h-4" />
              <span>إضافة باقة عملات جديدة بالدينار الأردني</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                className={inputCls}
                placeholder="اسم الباقة (مثال: باقة الترحيب)"
                value={newJodPkg.title}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, title: e.target.value })}
              />
              <input
                className={inputCls}
                placeholder="وصف فرعي"
                value={newJodPkg.subtitle}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, subtitle: e.target.value })}
              />
              <input
                className={inputCls}
                placeholder="الوسم (مثال: الأكثر طلباً)"
                value={newJodPkg.tag}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, tag: e.target.value })}
              />
              <input
                type="number"
                step="0.25"
                min={0.5}
                className={`${inputCls} font-mono-nums`}
                placeholder="السعر بالدينار الأردني"
                value={newJodPkg.price_jod}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, price_jod: e.target.value })}
              />
              <input
                type="number"
                min={10}
                className={`${inputCls} font-mono-nums`}
                placeholder="عدد العملات الأساسية"
                value={newJodPkg.coins_amount}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, coins_amount: e.target.value })}
              />
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono-nums`}
                placeholder="عملات إضافية مجانية"
                value={newJodPkg.bonus_coins}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, bonus_coins: e.target.value })}
              />
              <input
                className={`${inputCls} sm:col-span-2`}
                placeholder="وصف الباقة"
                value={newJodPkg.description}
                onChange={(e) => setNewJodPkg({ ...newJodPkg, description: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-[#D9C3A3]">امتيازات الدردشة المرفقة:</span>
              {CHAT_PERKS_CATALOG.map((pk) => {
                const selected = newJodPkg.chat_perks.includes(pk.key);
                return (
                  <label
                    key={pk.key}
                    className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer inline-flex items-center gap-1 ${
                      selected ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5EFE6]' : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={selected}
                      onChange={() =>
                        setNewJodPkg({
                          ...newJodPkg,
                          chat_perks: selected
                            ? newJodPkg.chat_perks.filter((k) => k !== pk.key)
                            : [...newJodPkg.chat_perks, pk.key],
                        })
                      }
                    />
                    <span>{pk.icon}</span>
                    <span>{pk.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#D9C3A3]">لون الباقة:</span>
                <input
                  type="color"
                  value={newJodPkg.accent_color}
                  onChange={(e) => setNewJodPkg({ ...newJodPkg, accent_color: e.target.value })}
                  className="w-7 h-7 bg-transparent cursor-pointer"
                />
              </div>
              <button
                type="button"
                disabled={busyId === 'create-jod-pkg'}
                onClick={() => {
                  if (!newJodPkg.title.trim()) {
                    setErr('يرجى إدخال اسم الباقة');
                    return;
                  }
                  run(
                    'create-jod-pkg',
                    async () => {
                      await apiFetch('/api/admin/jod-packages', {
                        method: 'POST',
                        body: JSON.stringify({
                          title: newJodPkg.title.trim(),
                          subtitle: newJodPkg.subtitle.trim(),
                          description: newJodPkg.description.trim(),
                          tag: newJodPkg.tag.trim(),
                          coins_amount: Number(newJodPkg.coins_amount) || 500,
                          bonus_coins: Number(newJodPkg.bonus_coins) || 0,
                          price_jod: Number(newJodPkg.price_jod) || 3,
                          accent_color: newJodPkg.accent_color,
                          chat_perks: newJodPkg.chat_perks,
                        }),
                      });
                      setNewJodPkg({
                        ...newJodPkg,
                        title: '',
                        subtitle: '',
                        description: '',
                      });
                    },
                    'تمت إضافة باقة الدينار الأردني'
                  );
                }}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة باقة دينار</span>
              </button>
            </div>
          </div>

          {/* Existing JOD Packages */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(catalog.jodPackages || []).map((jp) => (
              <JodPackageEditorCard
                key={jp.id}
                pkg={jp}
                busy={busyId === `jp-${jp.id}`}
                onSave={(patch) =>
                  run(
                    `jp-${jp.id}`,
                    () => apiFetch(`/api/admin/jod-packages/${jp.id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
                    `تم تحديث ${patch.title || jp.title}`
                  )
                }
                onDelete={() =>
                  run(
                    `jp-${jp.id}`,
                    () => apiFetch(`/api/admin/jod-packages/${jp.id}`, { method: 'DELETE' }),
                    `تم حذف ${jp.title}`
                  )
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PackageEditorCard({
  pkg,
  frames,
  isOwner,
  busy,
  onSave,
  onToggleApproval,
  onDelete,
}: {
  pkg: ProfilePackageItem;
  frames: AdminProfileFrameRow[];
  isOwner: boolean;
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
  onToggleApproval: (approved: boolean) => void;
  onDelete: () => void;
}) {
  const isSeasonal = pkg.package_type === 'seasonal';
  const approved = pkg.is_owner_approved === 1;
  const [name, setName] = useState(pkg.name);
  const [seasonLabel, setSeasonLabel] = useState(pkg.season_label || '');
  const [seasonCategory, setSeasonCategory] = useState<string>(pkg.season_category || 'seasons');
  const [iconName, setIconName] = useState(pkg.icon_name || 'sparkles');
  const [price, setPrice] = useState(String(pkg.price_coins));
  const [covers, setCovers] = useState(String(pkg.free_cover_grant || 0));
  const [accent, setAccent] = useState(pkg.accent_color || '#10B981');
  const [accent2, setAccent2] = useState(pkg.accent_secondary || pkg.accent_color || '#D4AF37');
  const [frameKey, setFrameKey] = useState(pkg.included_frame_key || '');
  const [description, setDescription] = useState(pkg.description || '');
  const [isActive, setIsActive] = useState(pkg.is_active !== 0);

  return (
    <div
      className="rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col gap-3"
      style={{ borderColor: approved ? `${accent}70` : 'rgba(255,255,255,0.12)' }}
    >
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})` }} />
      <div className="px-4 pb-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accent}22`, color: accent }}
            >
              <SeasonIcon name={iconName} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F5EFE6] truncate">{pkg.name}</p>
              <p className="text-[11px] font-semibold" style={{ color: approved ? '#34D399' : '#FBBF24' }}>
                {isSeasonal
                  ? approved
                    ? 'معتمدة ومنشورة بالمتجر'
                    : 'مخفية · بانتظار موافقة المالك'
                  : isActive
                    ? 'نشطة بالمتجر'
                    : 'معطّلة'}
              </p>
            </div>
          </div>

          {isSeasonal && (
            <button
              type="button"
              disabled={!isOwner || busy}
              onClick={() => onToggleApproval(!approved)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 shrink-0 transition disabled:opacity-45 ${
                approved
                  ? 'bg-white/10 text-[#F5EFE6] hover:bg-rose-500/20 hover:text-rose-200'
                  : 'bg-emerald-500 text-[#0B0907] hover:bg-emerald-400'
              }`}
            >
              {approved ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> إخفاء
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" /> موافقة ونشر
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" />
          <input
            type="number"
            min={1}
            className={`${inputCls} font-mono-nums`}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="السعر"
          />
          {isSeasonal && (
            <>
              <input
                className={inputCls}
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                placeholder="وسم الموسم"
              />
              <select
                className={inputCls}
                value={seasonCategory}
                onChange={(e) => setSeasonCategory(e.target.value)}
              >
                {(Object.keys(SEASON_CATEGORY_META) as SeasonCategoryKey[]).map((k) => (
                  <option key={k} value={k}>{SEASON_CATEGORY_META[k].shortLabel}</option>
                ))}
              </select>
            </>
          )}
          <select className={inputCls} value={iconName} onChange={(e) => setIconName(e.target.value)}>
            {SEASON_ICON_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            className={`${inputCls} font-mono-nums`}
            value={covers}
            onChange={(e) => setCovers(e.target.value)}
            placeholder="أغلفة مجانية"
          />
          <select
            className={`${inputCls} col-span-2`}
            value={frameKey}
            onChange={(e) => setFrameKey(e.target.value)}
          >
            <option value="">بدون إطار مضمّن</option>
            {frames.map((f) => (
              <option key={f.frame_key} value={f.frame_key}>{f.name}</option>
            ))}
          </select>
          <input
            className={`${inputCls} col-span-2`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="الوصف"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" />
            <input type="color" value={accent2} onChange={(e) => setAccent2(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" />
            <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3] cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              <span>مفعّلة</span>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            {isOwner && (
              <button
                type="button"
                disabled={busy}
                onClick={onDelete}
                className="p-2 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                title="حذف الباقة"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onSave({
                  name: name.trim(),
                  season_label: seasonLabel.trim(),
                  season_category: isSeasonal ? seasonCategory : '',
                  icon_name: iconName,
                  price_coins: Math.max(1, Number(price) || 1),
                  free_cover_grant: Math.max(0, Number(covers) || 0),
                  accent_color: accent,
                  accent_secondary: accent2,
                  included_frame_key: frameKey || null,
                  description: description.trim(),
                  is_active: isActive,
                })
              }
              className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" /> حفظ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GiftEditorRow({
  gift,
  onSave,
  onDelete,
}: {
  gift: AdminGiftRow;
  onSave: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(gift.name);
  const [icon, setIcon] = useState(gift.icon);
  const [price, setPrice] = useState(String(gift.price));
  const [category, setCategory] = useState(gift.category);
  const [rarity, setRarity] = useState(gift.rarity || 'common');
  const [isActive, setIsActive] = useState(gift.is_active !== 0);

  return (
    <div className="p-3.5 rounded-xl bg-[#14100C] border border-white/10 flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2">
        <input className={`${inputCls} text-center`} value={icon} onChange={(e) => setIcon(e.target.value)} />
        <input className={`${inputCls} col-span-2`} value={name} onChange={(e) => setName(e.target.value)} />
        <input
          type="number"
          min={1}
          className={`${inputCls} font-mono-nums`}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
          {GIFT_CATS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select className={inputCls} value={rarity} onChange={(e) => setRarity(e.target.value)}>
          {GIFT_RARITIES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-between pt-1">
        <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          <span>نشطة</span>
        </label>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onDelete} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({ name: name.trim(), icon: icon.trim(), price: Math.max(1, Number(price) || 1), category, rarity, is_active: isActive })
            }
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#0B0907] text-[11px] font-extrabold"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}

function SimpleItemEditor({
  name: initName,
  icon: initIcon,
  price: initPrice,
  color: initColor,
  description: initDesc,
  isActive: initActive,
  thumbUrl,
  previewClass,
  extraLabel,
  extraValue: initExtra,
  onSave,
}: {
  name: string;
  icon?: string;
  price: number;
  color: string;
  description: string;
  isActive?: boolean;
  thumbUrl?: string;
  previewClass?: string;
  extraLabel?: string;
  extraValue?: string;
  onSave: (d: {
    name: string;
    icon?: string;
    price: number;
    color: string;
    description: string;
    isActive?: boolean;
    extraValue?: string;
  }) => void;
}) {
  const [name, setName] = useState(initName);
  const [icon, setIcon] = useState(initIcon || '');
  const [price, setPrice] = useState(String(initPrice));
  const [color, setColor] = useState(initColor || '#D4AF37');
  const [description, setDescription] = useState(initDesc || '');
  const [extraValue, setExtraValue] = useState(initExtra || '');
  const [isActive, setIsActive] = useState(initActive !== false);

  return (
    <div className="p-3.5 rounded-xl bg-[#14100C] border border-white/10 flex flex-col gap-2">
      {thumbUrl && <img src={thumbUrl} alt={name} className="w-14 h-14 rounded-xl object-cover border border-white/10" />}
      {previewClass && (
        <div className={`px-3 py-1.5 rounded-lg text-[11px] text-[#F5EFE6] ${previewClass}`}>معاينة إطار الدردشة</div>
      )}
      <div className="flex items-center gap-2">
        {initIcon !== undefined && (
          <input className={`${inputCls} w-12 text-center`} value={icon} onChange={(e) => setIcon(e.target.value)} />
        )}
        <input className={`${inputCls} flex-1 min-w-0`} value={name} onChange={(e) => setName(e.target.value)} />
        <input
          type="number"
          min={1}
          className={`${inputCls} w-20 font-mono-nums`}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      {extraLabel && (
        <input
          className={inputCls}
          placeholder={extraLabel}
          value={extraValue}
          onChange={(e) => setExtraValue(e.target.value)}
        />
      )}
      <input
        className={inputCls}
        placeholder="الوصف"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" />
          {initActive !== undefined && (
            <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              <span>نشط</span>
            </label>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            onSave({
              name: name.trim(),
              icon: initIcon !== undefined ? icon.trim() : undefined,
              price: Math.max(1, Number(price) || 1),
              color,
              description: description.trim(),
              isActive: initActive !== undefined ? isActive : undefined,
              extraValue: extraLabel ? extraValue.trim() : undefined,
            })
          }
          className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-[11px] font-extrabold"
        >
          حفظ
        </button>
      </div>
    </div>
  );
}

function SpecialIdEditorRow({
  sid,
  onSave,
  onDelete,
}: {
  sid: SpecialIdItem;
  onSave: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const [price, setPrice] = useState(String(sid.price_coins));
  const [orig, setOrig] = useState(String(sid.original_price || 0));
  const [offerLabel, setOfferLabel] = useState(sid.offer_label || '');
  const [featured, setFeatured] = useState(sid.is_featured_offer === 1);
  const sold = sid.is_sold === 1;

  return (
    <div className="p-3.5 rounded-xl bg-[#14100C] border border-indigo-500/20 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-mono-nums font-black text-base text-[#F5EFE6]">#{sid.code_id}</span>
        <span className={`text-[11px] font-bold ${sold ? 'text-rose-300' : 'text-emerald-400'}`}>
          {sold ? `مُباع (${sid.buyer_name || ''})` : 'متاح'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          min={1}
          disabled={sold}
          className={`${inputCls} font-mono-nums`}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="السعر"
        />
        <input
          type="number"
          min={0}
          disabled={sold}
          className={`${inputCls} font-mono-nums`}
          value={orig}
          onChange={(e) => setOrig(e.target.value)}
          placeholder="قبل الخصم"
        />
      </div>
      <input
        disabled={sold}
        className={inputCls}
        value={offerLabel}
        onChange={(e) => setOfferLabel(e.target.value)}
        placeholder="عنوان العرض"
      />
      {!sold && (
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
            <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
            <span>عرض مميز</span>
          </label>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onDelete} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onSave({
                  price_coins: Math.max(1, Number(price) || 1),
                  original_price: Math.max(0, Number(orig) || 0),
                  offer_label: offerLabel.trim(),
                  is_featured_offer: featured,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-indigo-500 text-white text-[11px] font-extrabold"
            >
              حفظ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OfferEditorRow({
  offer,
  onSave,
  onDelete,
}: {
  offer: AdminOfferRow;
  onSave: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(offer.title);
  const [subtitle, setSubtitle] = useState(offer.subtitle || '');
  const [tag, setTag] = useState(offer.tag || '');
  const [price, setPrice] = useState(String(offer.price_coins));
  const [orig, setOrig] = useState(String(offer.original_price || 0));
  const [bonusCoins, setBonusCoins] = useState(String(offer.bonus_coins || 0));
  const [bonusXp, setBonusXp] = useState(String(offer.bonus_xp || 0));
  const [isActive, setIsActive] = useState(offer.is_active !== 0);

  return (
    <div className="p-4 rounded-xl bg-[#14100C] border border-rose-500/20 flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="العنوان" />
        <input className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="الوسم" />
        <input className={`${inputCls} col-span-2`} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="الوصف المختصر" />
        <input type="number" className={`${inputCls} font-mono-nums`} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="السعر" />
        <input type="number" className={`${inputCls} font-mono-nums`} value={orig} onChange={(e) => setOrig(e.target.value)} placeholder="السعر الأصلي" />
        <input type="number" className={`${inputCls} font-mono-nums`} value={bonusCoins} onChange={(e) => setBonusCoins(e.target.value)} placeholder="عملات هدية" />
        <input type="number" className={`${inputCls} font-mono-nums`} value={bonusXp} onChange={(e) => setBonusXp(e.target.value)} placeholder="خبرة XP" />
      </div>
      <div className="flex items-center justify-between pt-1">
        <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          <span>نشط</span>
        </label>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onDelete} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                title: title.trim(),
                subtitle: subtitle.trim(),
                tag: tag.trim(),
                price_coins: Math.max(1, Number(price) || 1),
                original_price: Math.max(1, Number(orig) || 1),
                bonus_coins: Math.max(0, Number(bonusCoins) || 0),
                bonus_xp: Math.max(0, Number(bonusXp) || 0),
                is_active: isActive,
              })
            }
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}

function SubEditorCard({
  sub,
  onSave,
}: {
  sub: AdminSubRow;
  onSave: (patch: Record<string, unknown>) => void;
}) {
  const initialFeatures = (() => {
    try {
      const arr = JSON.parse(sub.features_json || '[]');
      return Array.isArray(arr) ? arr.join('\n') : '';
    } catch {
      return '';
    }
  })();
  const [name, setName] = useState(sub.name);
  const [price, setPrice] = useState(String(sub.price_coins));
  const [days, setDays] = useState(String(sub.duration_days));
  const [color, setColor] = useState(sub.color || '#D4AF37');
  const [featuresText, setFeaturesText] = useState(initialFeatures);
  const [isActive, setIsActive] = useState(sub.is_active !== 0);

  return (
    <div className="p-4 rounded-xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-2.5">
      <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم العضوية" />
      <div className="grid grid-cols-2 gap-2">
        <input type="number" className={`${inputCls} font-mono-nums`} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="السعر" />
        <input type="number" className={`${inputCls} font-mono-nums`} value={days} onChange={(e) => setDays(e.target.value)} placeholder="المدة (أيام)" />
      </div>
      <textarea
        rows={4}
        className={inputCls}
        value={featuresText}
        onChange={(e) => setFeaturesText(e.target.value)}
        placeholder="ميزة في كل سطر"
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" />
          <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>نشطة</span>
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            onSave({
              name: name.trim(),
              price_coins: Math.max(1, Number(price) || 1),
              duration_days: Math.max(1, Number(days) || 30),
              color,
              features: featuresText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean),
              is_active: isActive ? 1 : 0,
            })
          }
          className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold"
        >
          حفظ
        </button>
      </div>
    </div>
  );
}

function JodPackageEditorCard({
  pkg,
  busy,
  onSave,
  onDelete,
}: {
  pkg: JodCoinPackageItem;
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(pkg.title);
  const [subtitle, setSubtitle] = useState(pkg.subtitle || '');
  const [tag, setTag] = useState(pkg.tag || '');
  const [coins, setCoins] = useState(String(pkg.coins_amount));
  const [bonus, setBonus] = useState(String(pkg.bonus_coins || 0));
  const [priceJod, setPriceJod] = useState(String(pkg.price_jod));
  const [description, setDescription] = useState(pkg.description || '');
  const [accent, setAccent] = useState(pkg.accent_color || '#D4AF37');
  const [perks, setPerks] = useState<string[]>(pkg.chat_perks || []);
  const [isActive, setIsActive] = useState(pkg.is_active !== 0);

  return (
    <div className="p-4 rounded-2xl bg-[#14100C] border border-[#D4AF37]/25 flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="اسم الباقة" />
        <input className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="الوسم" />
        <input className={`${inputCls} col-span-2`} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="الوصف الفرعي" />
        <input
          type="number"
          step="0.25"
          min={0.25}
          className={`${inputCls} font-mono-nums`}
          value={priceJod}
          onChange={(e) => setPriceJod(e.target.value)}
          placeholder="السعر (د.أ)"
        />
        <input
          type="number"
          min={10}
          className={`${inputCls} font-mono-nums`}
          value={coins}
          onChange={(e) => setCoins(e.target.value)}
          placeholder="العملات"
        />
        <input
          type="number"
          min={0}
          className={`${inputCls} font-mono-nums`}
          value={bonus}
          onChange={(e) => setBonus(e.target.value)}
          placeholder="عملات إضافية"
        />
        <input
          className={inputCls}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="الوصف"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHAT_PERKS_CATALOG.map((pk) => {
          const sel = perks.includes(pk.key);
          return (
            <label
              key={pk.key}
              className={`px-2 py-1 rounded-md text-[10px] border cursor-pointer inline-flex items-center gap-1 ${
                sel ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5EFE6]' : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
              }`}
            >
              <input
                type="checkbox"
                className="hidden"
                checked={sel}
                onChange={() => setPerks(sel ? perks.filter((k) => k !== pk.key) : [...perks, pk.key])}
              />
              <span>{pk.icon}</span>
              <span>{pk.name}</span>
            </label>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" />
          <label className="flex items-center gap-1 text-[11px] text-[#D9C3A3]">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>نشطة</span>
          </label>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={onDelete} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onSave({
                title: title.trim(),
                subtitle: subtitle.trim(),
                tag: tag.trim(),
                description: description.trim(),
                price_jod: Math.max(0.25, Number(priceJod) || 3),
                coins_amount: Math.max(10, Number(coins) || 500),
                bonus_coins: Math.max(0, Number(bonus) || 0),
                accent_color: accent,
                chat_perks: perks,
                is_active: isActive,
              })
            }
            className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ التعديل</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function FirstTenEditorCard({
  pkg,
  entryPacks,
  chatFrames,
  busy,
  onSave,
}: {
  pkg: FirstTenPackageItem;
  entryPacks: AdminEntryPackRow[];
  chatFrames: AdminChatFrameRow[];
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
}) {
  const [title, setTitle] = useState(pkg.title);
  const [subtitle, setSubtitle] = useState(pkg.subtitle || '');
  const [description, setDescription] = useState(pkg.description || '');
  const [priceJod, setPriceJod] = useState(String(pkg.price_jod));
  const [priceCoins, setPriceCoins] = useState(String(pkg.price_coins));
  const [coinsReward, setCoinsReward] = useState(String(pkg.coins_reward));
  const [covers, setCovers] = useState(String(pkg.free_cover_grant));
  const [maxPurchases, setMaxPurchases] = useState(String(pkg.max_purchases));
  const [entryPackKey, setEntryPackKey] = useState(pkg.included_entry_pack_key || '');
  const [chatFrameKey, setChatFrameKey] = useState(pkg.included_chat_frame_key || '');
  const [perks, setPerks] = useState<string[]>(pkg.chat_perks || []);
  const [isActive, setIsActive] = useState(pkg.is_active !== 0);

  return (
    <div className="p-4 rounded-2xl bg-[#14100C] border border-amber-500/35 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-amber-300">
          المباع حتى الآن: <strong className="font-mono-nums">{pkg.purchases_count}</strong> / {pkg.max_purchases} (المتبقي:{' '}
          {Math.max(0, pkg.max_purchases - pkg.purchases_count)})
        </span>
        <label className="flex items-center gap-1 text-[#D9C3A3]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          <span>مفعّلة بالمتجر</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان الباقة" />
        <input className={inputCls} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="وصف فرعي" />
        <input
          type="number"
          step="0.25"
          min={0}
          className={`${inputCls} font-mono-nums`}
          value={priceJod}
          onChange={(e) => setPriceJod(e.target.value)}
          placeholder="السعر بالدينار (د.أ)"
        />
        <input
          type="number"
          min={0}
          className={`${inputCls} font-mono-nums`}
          value={priceCoins}
          onChange={(e) => setPriceCoins(e.target.value)}
          placeholder="السعر بالعملات"
        />
        <input
          type="number"
          min={0}
          className={`${inputCls} font-mono-nums`}
          value={coinsReward}
          onChange={(e) => setCoinsReward(e.target.value)}
          placeholder="عملات الهدية (1500)"
        />
        <input
          type="number"
          min={0}
          className={`${inputCls} font-mono-nums`}
          value={covers}
          onChange={(e) => setCovers(e.target.value)}
          placeholder="أغلفة تعديل الملف"
        />
        <input
          type="number"
          min={1}
          className={`${inputCls} font-mono-nums`}
          value={maxPurchases}
          onChange={(e) => setMaxPurchases(e.target.value)}
          placeholder="الحد الأقصى للمشتركين (10)"
        />
        <select className={inputCls} value={entryPackKey} onChange={(e) => setEntryPackKey(e.target.value)}>
          <option value="">صندوق رسائل الترحيب المضمّن</option>
          {entryPacks.map((ep) => (
            <option key={ep.pack_key} value={ep.pack_key}>
              {ep.name}
            </option>
          ))}
        </select>
        <select className={inputCls} value={chatFrameKey} onChange={(e) => setChatFrameKey(e.target.value)}>
          <option value="">إطار الرسائل المضمّن</option>
          {chatFrames.map((cf) => (
            <option key={cf.frame_key} value={cf.frame_key}>
              {cf.name}
            </option>
          ))}
        </select>
        <input
          className={`${inputCls} sm:col-span-3`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="الوصف التفصيلي"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHAT_PERKS_CATALOG.map((pk) => {
          const sel = perks.includes(pk.key);
          return (
            <label
              key={pk.key}
              className={`px-2 py-1 rounded-md text-[10px] border cursor-pointer inline-flex items-center gap-1 ${
                sel ? 'bg-amber-500/20 border-amber-500 text-[#F5EFE6]' : 'bg-[#0B0907] border-white/10 text-[#D9C3A3]'
              }`}
            >
              <input
                type="checkbox"
                className="hidden"
                checked={sel}
                onChange={() => setPerks(sel ? perks.filter((k) => k !== pk.key) : [...perks, pk.key])}
              />
              <span>{pk.icon}</span>
              <span>{pk.name}</span>
            </label>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onSave({
              title: title.trim(),
              subtitle: subtitle.trim(),
              description: description.trim(),
              price_jod: Math.max(0, Number(priceJod) || 0),
              price_coins: Math.max(0, Number(priceCoins) || 0),
              coins_reward: Math.max(0, Number(coinsReward) || 0),
              free_cover_grant: Math.max(0, Number(covers) || 0),
              max_purchases: Math.max(1, Number(maxPurchases) || 10),
              included_entry_pack_key: entryPackKey,
              included_chat_frame_key: chatFrameKey,
              chat_perks: perks,
              is_active: isActive,
            })
          }
          className="px-4 py-2 rounded-xl bg-amber-500 text-[#0B0907] text-xs font-extrabold flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>حفظ باقة أول {maxPurchases} مشتركين</span>
        </button>
      </div>
    </div>
  );
}
