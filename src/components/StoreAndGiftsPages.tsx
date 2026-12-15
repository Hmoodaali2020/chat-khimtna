import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Banknote,
  CalendarHeart,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Crown,
  DoorOpen,
  Flag,
  Flame,
  Frame,
  Gem,
  Gift,
  Hash,
  History,
  Lock,
  MessageSquareText,
  Percent,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { KheimtnaCoinIcon } from './KheimtnaCoinIcon';
import { SapphireAvatar } from './SapphireAvatar';
import { SEASON_CATEGORY_META, SeasonIcon, type SeasonCategoryKey } from './SeasonIcon';
import { CHAT_PERKS_CATALOG, getChatPerkMeta } from '../constants/chatPerks';
import type {
  ChatFrameItem,
  CountryFlagStoreItem,
  EntryMessagePackItem,
  FirstTenPackageItem,
  GiftItem,
  JodCoinPackageItem,
  JodPurchaseOrderItem,
  LuxuryAvatarItem,
  PhrasePackItem,
  ProfileFrameItem,
  ProfilePackageItem,
  SeasonalOccasionStoreItem,
  SpecialIdItem,
  StoreOfferItem,
} from '../types/kheimtna';

const GIFT_CATEGORIES = ['الكل', 'بسيطة', 'فاخرة', 'رومانسية', 'بدوية', 'ملكية', 'أسطورية', 'نادرة'];
const GIFT_QTY_PRESETS = [1, 5, 10, 25, 50];

export type StoreTabId =
  | 'gifts'
  | 'jod-coins'
  | 'first-ten'
  | 'packages'
  | 'seasonal-packages'
  | 'profile-frames'
  | 'luxury-avatars'
  | 'chat-frames'
  | 'entry-packs'
  | 'special-ids'
  | 'offers'
  | 'phrases'
  | 'subs'
  | 'seasonal-flags'
  | 'history';

interface TabConfig {
  id: StoreTabId;
  label: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  count: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return `rgba(212, 175, 55, ${alpha})`;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(212, 175, 55, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function StorePage({ initialTab = 'gifts' }: { initialTab?: StoreTabId }) {
  const { user, navigate, refreshAuth, pushCelebration, openQuickOwnerContact } = useApp();
  const isOwner = user?.is_site_owner === 1;

  const [tab, setTab] = useState<StoreTabId>(initialTab);
  const [packagesSubTab, setPackagesSubTab] = useState<'standard' | 'seasonal'>('standard');
  const [seasonCatFilter, setSeasonCatFilter] = useState<'all' | SeasonCategoryKey>('all');

  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [giftCat, setGiftCat] = useState('الكل');
  const [giftSearch, setGiftSearch] = useState('');
  const [giftQty, setGiftQty] = useState(1);

  const [profileFrames, setProfileFrames] = useState<ProfileFrameItem[]>([]);
  const [frameFilter, setFrameFilter] = useState<'all' | 'gem' | 'classic'>('all');
  const [frameSearch, setFrameSearch] = useState('');

  const [luxuryAvatars, setLuxuryAvatars] = useState<LuxuryAvatarItem[]>([]);
  const [activeOccasions, setActiveOccasions] = useState<SeasonalOccasionStoreItem[]>([]);
  const [countryFlags, setCountryFlags] = useState<CountryFlagStoreItem[]>([]);
  const [flagSearch, setFlagSearch] = useState('');

  const [offers, setOffers] = useState<StoreOfferItem[]>([]);
  const [profilePackages, setProfilePackages] = useState<ProfilePackageItem[]>([]);
  const [pendingSeasonalCount, setPendingSeasonalCount] = useState(0);
  const [ownedTiers, setOwnedTiers] = useState<string[]>([]);
  const [freeCoverChanges, setFreeCoverChanges] = useState(0);
  const [avatarCost, setAvatarCost] = useState(250);
  const [coverCost, setCoverCost] = useState(150);

  const [phrasePacks, setPhrasePacks] = useState<PhrasePackItem[]>([]);
  const [phraseFilter, setPhraseFilter] = useState<'all' | 'owned' | 'unowned'>('all');
  const [selectedOwnedCatId, setSelectedOwnedCatId] = useState<number | null>(null);
  const [expandedPackId, setExpandedPackId] = useState<number | null>(null);

  const [chatFrames, setChatFrames] = useState<ChatFrameItem[]>([]);
  const [entryPacks, setEntryPacks] = useState<EntryMessagePackItem[]>([]);

  const [specialIds, setSpecialIds] = useState<SpecialIdItem[]>([]);
  const [idFilter, setIdFilter] = useState<'all' | 'available' | 'featured'>('available');

  const [subs, setSubs] = useState<
    Array<{ id: number; name: string; price_coins: number; duration_days: number; features_json: string; color: string }>
  >([]);
  const [usersList, setUsersList] = useState<Array<{ id: number; username: string; display_name: string }>>([]);
  const [receiverId, setReceiverId] = useState<string>('');
  const [giftHistory, setGiftHistory] = useState<
    Array<{
      id: number;
      gift_name: string;
      gift_icon: string;
      quantity?: number;
      sender_name: string;
      receiver_name: string;
      total_price: number;
      receiver_share: number;
      created_at: number;
    }>
  >([]);
  const [walletTx, setWalletTx] = useState<
    Array<{ id: number; amount: number; type: string; description: string; created_at: number }>
  >([]);
  const [storeAds, setStoreAds] = useState<Array<{ id: number; title: string; body: string }>>([]);
  const [jodPackages, setJodPackages] = useState<JodCoinPackageItem[]>([]);
  const [myJodOrders, setMyJodOrders] = useState<JodPurchaseOrderItem[]>([]);
  const [ownedChatPerks, setOwnedChatPerks] = useState<string[]>([]);
  const [firstTenPackages, setFirstTenPackages] = useState<FirstTenPackageItem[]>([]);

  const [orderModal, setOrderModal] = useState<{
    type: 'jod_coin' | 'first_ten';
    id: number;
    title: string;
    priceJod: number;
    coinsText: string;
  } | null>(null);
  const [payMethod, setPayMethod] = useState('CliQ (كليك الأردن)');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [orderFeedback, setOrderFeedback] = useState('');

  const [busyKey, setBusyKey] = useState<string>('');
  const [msg, setMsg] = useState('');

  const loadAll = async () => {
    apiFetch<{ gifts: GiftItem[] }>('/api/gifts').then((d) => setGifts(d.gifts || [])).catch(() => {});
    apiFetch<{ frames: ProfileFrameItem[] }>('/api/store/profile-frames')
      .then((d) => setProfileFrames(d.frames || []))
      .catch(() => {});
    apiFetch<{ avatars: LuxuryAvatarItem[] }>('/api/store/luxury-avatars')
      .then((d) => setLuxuryAvatars(d.avatars || []))
      .catch(() => {});
    apiFetch<{ activeOccasions: SeasonalOccasionStoreItem[]; flags: CountryFlagStoreItem[] }>('/api/store/seasonal')
      .then((d) => {
        setActiveOccasions(d.activeOccasions || []);
        setCountryFlags(d.flags || []);
      })
      .catch(() => {});
    apiFetch<{ packs: EntryMessagePackItem[] }>('/api/store/entry-packs')
      .then((d) => setEntryPacks(d.packs || []))
      .catch(() => {});
    apiFetch<{ frames: ChatFrameItem[] }>('/api/store/chat-frames')
      .then((d) => setChatFrames(d.frames || []))
      .catch(() => {});
    apiFetch<{ specialIds: SpecialIdItem[] }>('/api/store/special-ids')
      .then((d) => setSpecialIds(d.specialIds || []))
      .catch(() => {});
    apiFetch<{ offers: StoreOfferItem[] }>('/api/store/offers')
      .then((d) => setOffers(d.offers || []))
      .catch(() => {});
    apiFetch<{
      packages: JodCoinPackageItem[];
      ownedChatPerks?: string[];
      myOrders?: JodPurchaseOrderItem[];
    }>('/api/store/jod-packages')
      .then((d) => {
        setJodPackages(d.packages || []);
        setOwnedChatPerks(d.ownedChatPerks || []);
        setMyJodOrders(d.myOrders || []);
      })
      .catch(() => {});
    apiFetch<{ packages: FirstTenPackageItem[] }>('/api/store/first-ten')
      .then((d) => setFirstTenPackages(d.packages || []))
      .catch(() => {});
    apiFetch<{
      packages: ProfilePackageItem[];
      ownedTiers: string[];
      freeCoverChanges: number;
      avatarChangeCost: number;
      coverChangeCost: number;
      pendingSeasonalCount?: number;
    }>('/api/store/profile-packages')
      .then((d) => {
        setProfilePackages(d.packages || []);
        setOwnedTiers(d.ownedTiers || []);
        setFreeCoverChanges(d.freeCoverChanges || 0);
        setAvatarCost(d.avatarChangeCost ?? 250);
        setCoverCost(d.coverChangeCost ?? 150);
        setPendingSeasonalCount(typeof d.pendingSeasonalCount === 'number' ? d.pendingSeasonalCount : 0);
      })
      .catch(() => {});
    apiFetch<{ packs: PhrasePackItem[] }>('/api/phrase-packs')
      .then((d) => setPhrasePacks(d.packs || []))
      .catch(() => {});
    apiFetch<{ subscriptions: typeof subs }>('/api/subscriptions')
      .then((d) => setSubs(d.subscriptions || []))
      .catch(() => {});
    apiFetch<{ users: typeof usersList }>('/api/users/directory')
      .then((d) => setUsersList(d.users || []))
      .catch(() => {});
    apiFetch<{ ads: typeof storeAds }>('/api/ads/active?placement=store')
      .then((d) => setStoreAds(d.ads || []))
      .catch(() => {});
    if (user) {
      apiFetch<{ transactions: typeof giftHistory }>('/api/gifts/history')
        .then((d) => setGiftHistory(d.transactions || []))
        .catch(() => {});
      apiFetch<{ transactions: typeof walletTx }>('/api/wallet')
        .then((d) => setWalletTx(d.transactions || []))
        .catch(() => {});
    }
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const standardPackages = useMemo(
    () => profilePackages.filter((p) => p.package_type !== 'seasonal'),
    [profilePackages]
  );
  const seasonalPackages = useMemo(
    () => profilePackages.filter((p) => p.package_type === 'seasonal'),
    [profilePackages]
  );
  const frameByKey = useMemo(() => {
    const map = new Map<string, ProfileFrameItem>();
    for (const f of profileFrames) map.set(f.frame_key, f);
    return map;
  }, [profileFrames]);

  const availableIdsCount = useMemo(() => specialIds.filter((s) => s.is_sold === 0).length, [specialIds]);

  const totalFirstTenRemaining = useMemo(
    () => firstTenPackages.reduce((acc, p) => acc + Math.max(0, p.remaining_slots ?? (p.max_purchases - p.purchases_count)), 0),
    [firstTenPackages]
  );

  const tabs: TabConfig[] = useMemo(
    () => [
      {
        id: 'jod-coins',
        label: 'شحن العملات (د.أ)',
        title: 'باقات شراء العملات بالدينار الأردني وامتيازات الدردشة',
        subtitle: 'باقات الترحيب 500 عملة وباقة 1500 عملة وباقات النخبة بالدينار الأردني مع امتيازات دردشة حصرية فورية عند الاعتماد',
        accent: '#D4AF37',
        icon: Banknote,
        count: jodPackages.length,
      },
      {
        id: 'first-ten',
        label: 'باقة أول 10 مشتركين',
        title: 'العرض المؤسّس الحصري — لأول 10 مشتركين بالشراء فقط',
        subtitle: 'تشمل هدايا تعديل الملف الشخصي، 1500 عملة ذهبية، 1 صندوق رسائل ترحيب، و1 إطار رسائل فاخر مع مقاعد محدودة',
        accent: '#F59E0B',
        icon: Flame,
        count: totalFirstTenRemaining,
      },
      {
        id: 'gifts',
        label: 'متجر الهدايا',
        title: 'متجر الهدايا التفاعلية',
        subtitle: 'أرسل الهدايا للأعضاء داخل المجالس بكمية مخصصة مع نصيب فوري للمستقبل بنسبة 5%',
        accent: '#F59E0B',
        icon: Gift,
        count: gifts.length,
      },
      {
        id: 'packages',
        label: 'باقات الترقية',
        title: 'باقات الترقية والإطارات',
        subtitle: 'باقات دائمة تمنحك شارات مميزة، تغييرات غلاف مجانية، وإطارات جواهر مضمّنة',
        accent: '#8B5CF6',
        icon: Crown,
        count: standardPackages.length,
      },
      {
        id: 'seasonal-packages',
        label: 'باقات المواسم',
        title: 'باقات المواسم والمناسبات',
        subtitle: 'إصدارات حصرية للفصول الأربعة والمناسبات الإسلامية والعالمية والوطنية المعتمدة من المالك',
        accent: '#10B981',
        icon: CalendarHeart,
        count: seasonalPackages.length,
      },
      {
        id: 'profile-frames',
        label: 'إطارات الملف',
        title: 'إطارات الصورة الشخصية',
        subtitle: 'إطارات جواهر فاخرة وتصاميم كلاسيكية تبرز حضورك في الغرف والمتصلين',
        accent: '#3B82F6',
        icon: Gem,
        count: profileFrames.length,
      },
      {
        id: 'luxury-avatars',
        label: 'أفتارات فخمة',
        title: 'معرض الأفتارات الفخمة',
        subtitle: 'صور رمزية منتقاة بجودة عالية تُفعّل مباشرة على ملفك الشخصي',
        accent: '#F43F5E',
        icon: UserRound,
        count: luxuryAvatars.length,
      },
      {
        id: 'chat-frames',
        label: 'إطارات الدردشة',
        title: 'إطارات فقاعات الدردشة',
        subtitle: 'زيّن رسائلك العامة والخاصة بإطارات متوهجة تظهر لجميع المتواجدين',
        accent: '#06B6D4',
        icon: Frame,
        count: chatFrames.length,
      },
      {
        id: 'entry-packs',
        label: 'رسائل الدخول',
        title: 'حزم تشريف الدخول للغرف',
        subtitle: 'اختر عبارة ترحيب مخصصة تُعلن لحظة انضمامك لأي مجلس',
        accent: '#F97316',
        icon: DoorOpen,
        count: entryPacks.length,
      },
      {
        id: 'special-ids',
        label: 'معرّفات ID',
        title: 'المعرّفات المميزة (ID) وعروضها',
        subtitle: 'احجز رقماً فريداً وسهل الحفظ لحسابك بأسعار وتخفيضات مخصصة',
        accent: '#6366F1',
        icon: Hash,
        count: availableIdsCount,
      },
      {
        id: 'offers',
        label: 'العروض الخاصة',
        title: 'العروض والصفقات الحصرية',
        subtitle: 'تخفيضات مجمّعة على العملات الإضافية ونقاط الخبرة والحزم الخاصة',
        accent: '#E11D48',
        icon: Percent,
        count: offers.length,
      },
      {
        id: 'phrases',
        label: 'الرسائل الجاهزة',
        title: 'حزم العبارات والرسائل الجاهزة',
        subtitle: 'عبارات ترحيب ومديح ومناسبات جاهزة للإرسال السريع داخل الدردشة',
        accent: '#0EA5E9',
        icon: MessageSquareText,
        count: phrasePacks.length,
      },
      {
        id: 'subs',
        label: 'العضويات VIP',
        title: 'باقات العضوية والاشتراكات',
        subtitle: 'امتيازات متجددة وشارات فاخرة تمنحك تجربة متكاملة طوال مدة الاشتراك',
        accent: '#D4AF37',
        icon: ShieldCheck,
        count: subs.length,
      },
      {
        id: 'seasonal-flags',
        label: 'أعلام الدول',
        title: 'أعلام الدول والمناسبات النشطة',
        subtitle: 'أضف علم بلدك بجانب اسمك في الغرف — مجاناً تلقائياً في اليوم الوطني',
        accent: '#22C55E',
        icon: Flag,
        count: countryFlags.length,
      },
      {
        id: 'history',
        label: 'السجل المالي',
        title: 'سجل الهدايا والمعاملات',
        subtitle: 'متابعة دقيقة لجميع الهدايا المرسلة والمستلمة وحركات رصيد العملات',
        accent: '#94A3B8',
        icon: History,
        count: giftHistory.length + walletTx.length,
      },
    ],
    [
      jodPackages.length,
      totalFirstTenRemaining,
      gifts.length,
      standardPackages.length,
      seasonalPackages.length,
      profileFrames.length,
      luxuryAvatars.length,
      chatFrames.length,
      entryPacks.length,
      availableIdsCount,
      offers.length,
      phrasePacks.length,
      subs.length,
      countryFlags.length,
      giftHistory.length,
      walletTx.length,
    ]
  );

  const activeTab = tabs.find((t) => t.id === tab) || tabs[0];
  const ActiveTabIcon = activeTab.icon;

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setMsg('');
    setBusyKey(key);
    try {
      await fn();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusyKey('');
    }
  };

  const requireLogin = () => {
    if (!user) {
      navigate('login');
      return false;
    }
    return true;
  };

  const sendGift = (gift: GiftItem) => {
    if (!requireLogin()) return;
    if (!receiverId) {
      setMsg('يرجى اختيار العضو المستقبل للهدية أولاً');
      return;
    }
    const qty = Math.max(1, Math.min(99, Math.floor(giftQty) || 1));
    runAction(`gift-${gift.id}`, async () => {
      const res = await apiFetch<{ receiverShare: number }>('/api/gifts/send', {
        method: 'POST',
        body: JSON.stringify({
          receiverId: Number(receiverId),
          giftId: gift.id,
          quantity: qty,
          idempotencyKey: `${user!.id}-${receiverId}-${gift.id}-${qty}-${Date.now()}`,
        }),
      });
      await refreshAuth();
      await loadAll();
      pushCelebration({
        kind: 'gift',
        title: `تم إرسال ${gift.icon} ${gift.name}${qty > 1 ? ` × ${qty}` : ''}`,
        subtitle: `الإجمالي ${gift.price * qty} عملة · نصيب المستقبل (5%): +${res.receiverShare} عملة`,
      });
    });
  };

  const buyPackage = (pkg: ProfilePackageItem) => {
    if (!requireLogin()) return;
    runAction(`pkg-${pkg.id}`, async () => {
      await apiFetch(`/api/store/profile-packages/${pkg.id}/buy`, { method: 'POST' });
      await refreshAuth();
      await loadAll();
      pushCelebration({
        kind: 'level',
        title: `تم تفعيل ${pkg.name}`,
        subtitle: pkg.included_frame_key
          ? `تم فتح الباقة وتجهيز الإطار المضمّن + ${pkg.free_cover_grant} تغيير غلاف مجاني`
          : `أضيفت مزايا الباقة ورصيد تغيير الغلاف (+${pkg.free_cover_grant}) لحسابك`,
      });
    });
  };

  const filteredGifts = useMemo(() => {
    const q = giftSearch.trim().toLowerCase();
    return gifts.filter((g) => {
      if (giftCat !== 'الكل' && g.category !== giftCat) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [gifts, giftCat, giftSearch]);

  const filteredFrames = useMemo(() => {
    const q = frameSearch.trim().toLowerCase();
    return profileFrames.filter((pf) => {
      const isGem = pf.frame_key.startsWith('pframe-gem-');
      if (frameFilter === 'gem' && !isGem) return false;
      if (frameFilter === 'classic' && isGem) return false;
      if (q && !pf.name.toLowerCase().includes(q) && !pf.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [profileFrames, frameFilter, frameSearch]);

  const filteredSeasonal = useMemo(() => {
    if (seasonCatFilter === 'all') return seasonalPackages;
    return seasonalPackages.filter((p) => p.season_category === seasonCatFilter);
  }, [seasonalPackages, seasonCatFilter]);

  const filteredSpecialIds = useMemo(() => {
    if (idFilter === 'available') return specialIds.filter((s) => s.is_sold === 0);
    if (idFilter === 'featured') return specialIds.filter((s) => s.is_sold === 0 && s.is_featured_offer === 1);
    return specialIds;
  }, [specialIds, idFilter]);

  const filteredFlags = useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    if (!q) return countryFlags;
    return countryFlags.filter((f) => f.name_ar.toLowerCase().includes(q) || f.national_title.toLowerCase().includes(q));
  }, [countryFlags, flagSearch]);

  const ownedPhrasePacks = useMemo(() => phrasePacks.filter((p) => p.owned), [phrasePacks]);
  const filteredPhrasePacks = useMemo(() => {
    if (phraseFilter === 'owned') return phrasePacks.filter((p) => p.owned);
    if (phraseFilter === 'unowned') return phrasePacks.filter((p) => !p.owned);
    return phrasePacks;
  }, [phrasePacks, phraseFilter]);

  const activeOwnedPack =
    ownedPhrasePacks.find((p) => p.id === selectedOwnedCatId) || ownedPhrasePacks[0] || null;

  const renderPackageCard = (pkg: ProfilePackageItem) => {
    const accent = pkg.accent_color || '#8B5CF6';
    const accent2 = pkg.accent_secondary || accent;
    const isOwned = Boolean(pkg.tier_grant && ownedTiers.includes(pkg.tier_grant));
    const includedFrame = pkg.included_frame_key ? frameByKey.get(pkg.included_frame_key) : undefined;
    const isSeasonal = pkg.package_type === 'seasonal';
    const catMeta =
      isSeasonal && pkg.season_category && pkg.season_category in SEASON_CATEGORY_META
        ? SEASON_CATEGORY_META[pkg.season_category as SeasonCategoryKey]
        : null;
    const metaParts: string[] = [];
    if (pkg.season_label) metaParts.push(pkg.season_label);
    else if (catMeta) metaParts.push(catMeta.shortLabel);
    if (pkg.free_cover_grant > 0) metaParts.push(`${pkg.free_cover_grant} غلاف مجاني`);
    if (includedFrame) metaParts.push(`يشمل ${includedFrame.name}`);

    return (
      <div
        key={pkg.id}
        className="group relative rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
        style={{ borderColor: hexToRgba(accent, isOwned ? 0.55 : 0.25) }}
      >
        <div
          className="h-1.5 w-full"
          style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
        />

        <div className="p-5 flex flex-col gap-4 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: hexToRgba(accent, 0.14),
                  borderColor: hexToRgba(accent, 0.35),
                  color: accent,
                }}
              >
                <SeasonIcon name={pkg.icon_name || (isSeasonal ? catMeta?.iconName : 'crown')} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#F5EFE6] truncate">{pkg.name}</h3>
                {catMeta && (
                  <p className="text-[11px] font-medium mt-0.5" style={{ color: accent }}>
                    {catMeta.shortLabel}
                  </p>
                )}
              </div>
            </div>
            {isOwned && (
              <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                <Check className="w-3.5 h-3.5" /> مفعّلة
              </span>
            )}
          </div>

          {includedFrame && (
            <div className="flex items-center gap-3.5 py-2.5 px-3 rounded-xl bg-[#0B0907]/80 border border-white/5">
              <SapphireAvatar
                src={user?.profile.avatar_url}
                name={user?.profile.display_name || 'خيمتنا'}
                profileFrame={includedFrame.frame_key}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-[11px] text-[#D9C3A3]">الإطار المضمّن بالباقة</p>
                <p className="text-xs font-bold text-[#F5EFE6] truncate mt-0.5">{includedFrame.name}</p>
              </div>
            </div>
          )}

          {pkg.description && (
            <p className="text-xs text-[#D9C3A3]/90 leading-relaxed line-clamp-2">{pkg.description}</p>
          )}

          {metaParts.length > 0 && (
            <p className="text-[11px] text-[#C8B294] mt-auto pt-1">{metaParts.join(' · ')}</p>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/5 bg-[#0F0C09] flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 font-mono-nums tabular-nums">
            <KheimtnaCoinIcon className="w-4 h-4" />
            <span className="text-base font-extrabold text-[#F5EFE6]">{pkg.price_coins.toLocaleString()}</span>
            <span className="text-[11px] text-[#D9C3A3]">عملة</span>
          </div>
          <button
            type="button"
            disabled={isOwned || busyKey === `pkg-${pkg.id}`}
            onClick={() => buyPackage(pkg)}
            className="px-4 py-2 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
            style={
              isOwned
                ? { backgroundColor: 'rgba(16, 185, 129, 0.14)', color: '#6EE7B7' }
                : { backgroundColor: accent, color: '#0B0907' }
            }
          >
            {isOwned ? 'مملوكة' : busyKey === `pkg-${pkg.id}` ? 'جاري التفعيل...' : 'شراء وتفعيل'}
          </button>
        </div>
      </div>
    );
  };

  const renderSeasonalSection = () => (
    <div className="flex flex-col gap-5">
      {isOwner && pendingSeasonalCount > 0 && (
        <div className="p-4 rounded-2xl bg-[#14100C] border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#F5EFE6]">
                توجد <span className="font-mono-nums tabular-nums text-emerald-400">{pendingSeasonalCount}</span> باقة موسمية مخفية بانتظار موافقتك
              </p>
              <p className="text-xs text-[#D9C3A3] mt-0.5">
                لا تظهر هذه الباقات للأعضاء ولا يمكن شراؤها حتى تعتمدها من إدارة المتجر والباقات.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('admin-gifts')}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 text-[#0B0907] text-xs font-extrabold hover:bg-emerald-400 transition flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            <span>إدارة واعتماد الباقات</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {seasonalPackages.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSeasonCatFilter('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
              seasonCatFilter === 'all'
                ? 'bg-emerald-500 text-[#0B0907] border-emerald-500'
                : 'bg-[#14100C] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
            }`}
          >
            الكل ({seasonalPackages.length})
          </button>
          {(Object.keys(SEASON_CATEGORY_META) as SeasonCategoryKey[]).map((key) => {
            const meta = SEASON_CATEGORY_META[key];
            const count = seasonalPackages.filter((p) => p.season_category === key).length;
            if (count === 0) return null;
            const active = seasonCatFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSeasonCatFilter(key)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition flex items-center gap-1.5"
                style={
                  active
                    ? { backgroundColor: meta.accent, color: '#0B0907', borderColor: meta.accent }
                    : {
                        backgroundColor: '#14100C',
                        color: '#D9C3A3',
                        borderColor: hexToRgba(meta.accent, 0.25),
                      }
                }
              >
                <SeasonIcon name={meta.iconName} className="w-3.5 h-3.5" />
                <span>{meta.shortLabel}</span>
                <span className="font-mono-nums tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {filteredSeasonal.length === 0 ? (
        <div className="py-14 px-6 rounded-2xl bg-[#14100C] border border-white/10 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
            <CalendarHeart className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#F5EFE6]">لا توجد باقات موسمية مفتوحة حالياً</h3>
          <p className="text-xs text-[#D9C3A3] max-w-md leading-relaxed">
            تُفتح باقات الشتاء والصيف والربيع والخريف ورمضان والأعياد والمناسبات الخاصة فور اعتمادها من مالك الموقع.
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={() => navigate('admin-gifts')}
              className="mt-1 px-4 py-2.5 rounded-xl bg-emerald-500 text-[#0B0907] text-xs font-extrabold hover:bg-emerald-400 transition"
            >
              فتح لوحة اعتماد الباقات الموسمية
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSeasonal.map(renderPackageCard)}
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#D4AF37]/15">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6] tracking-tight">
            متجر خيمتنا الفاخر
          </h1>
          <p className="text-sm text-[#D9C3A3] mt-1.5">
            {gifts.length} هدية تفاعلية · {profileFrames.length} إطاراً · {standardPackages.length} باقة ترقية · {luxuryAvatars.length} أفتار فخم
            {seasonalPackages.length > 0 ? ` · ${seasonalPackages.length} باقة موسمية متاحة` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user && (
            <div className="px-4 py-2 rounded-xl bg-[#14100C] border border-[#D4AF37]/30 flex items-center gap-2">
              <KheimtnaCoinIcon className="w-5 h-5" />
              <span className="text-sm font-extrabold text-[#F5EFE6] font-mono-nums tabular-nums">
                {user.wallet.balance.toLocaleString()}
              </span>
              <span className="text-xs text-[#D9C3A3]">عملة</span>
            </div>
          )}
          {isOwner && pendingSeasonalCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('admin-gifts')}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 transition flex items-center gap-1.5"
            >
              <CalendarHeart className="w-4 h-4" />
              <span className="font-mono-nums tabular-nums">{pendingSeasonalCount} موسمية بانتظار الموافقة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setTab('first-ten');
              setMsg('');
            }}
            className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-extrabold hover:bg-amber-500/25 transition flex items-center gap-1.5"
          >
            <Flame className="w-4 h-4" />
            <span>باقة أول 10 مشتركين ({totalFirstTenRemaining})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('jod-coins');
              setMsg('');
            }}
            className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0907] text-xs font-extrabold hover:bg-[#E5C158] transition flex items-center gap-1.5"
          >
            <KheimtnaCoinIcon className="w-4 h-4" />
            <span>شحن العملات (د.أ)</span>
          </button>
        </div>
      </div>

      {storeAds.length > 0 && (
        <div className="px-4 py-3 rounded-xl bg-[#14100C] border border-[#D4AF37]/30 flex items-center gap-2.5 text-xs text-[#F5EFE6]">
          <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <p>
            <strong className="text-[#D4AF37]">{storeAds[0].title}:</strong> {storeAds[0].body}
          </p>
        </div>
      )}

      {/* Color-Coded Category Tabs Grid (scrollable row on xs phones, crisp multi-row grid on md+) */}
      <nav aria-label="أقسام المتجر" className="flex md:grid md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2 overflow-x-auto md:overflow-visible pb-1.5 md:pb-0">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setMsg('');
              }}
              className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-right whitespace-nowrap shrink-0 md:shrink transition-all duration-150"
              style={{
                backgroundColor: active ? hexToRgba(t.accent, 0.16) : '#14100C',
                borderColor: active ? hexToRgba(t.accent, 0.7) : 'rgba(255,255,255,0.08)',
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    backgroundColor: active ? t.accent : hexToRgba(t.accent, 0.13),
                    color: active ? '#0B0907' : t.accent,
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span
                  className={`text-xs font-bold truncate ${
                    active ? 'text-[#F5EFE6]' : 'text-[#D9C3A3] group-hover:text-[#F5EFE6]'
                  }`}
                >
                  {t.label}
                </span>
              </span>
              <span
                className="text-[11px] font-mono-nums tabular-nums font-bold shrink-0"
                style={{ color: active ? t.accent : 'rgba(217, 195, 163, 0.65)' }}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Themed Section Header Strip */}
      <div
        className="rounded-2xl bg-[#14100C] border px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          borderColor: hexToRgba(activeTab.accent, 0.3),
          borderRightWidth: '4px',
          borderRightColor: activeTab.accent,
        }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: hexToRgba(activeTab.accent, 0.14),
              borderColor: hexToRgba(activeTab.accent, 0.35),
              color: activeTab.accent,
            }}
          >
            <ActiveTabIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#F5EFE6]">{activeTab.title}</h2>
            <p className="text-xs text-[#D9C3A3] mt-0.5">{activeTab.subtitle}</p>
          </div>
        </div>

        {/* Inline contextual metadata/controls */}
        {tab === 'packages' && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0907] border border-white/10 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setPackagesSubTab('standard')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                packagesSubTab === 'standard' ? 'bg-violet-500 text-[#0B0907]' : 'text-[#D9C3A3] hover:text-[#F5EFE6]'
              }`}
            >
              الباقات الأساسية ({standardPackages.length})
            </button>
            <button
              type="button"
              onClick={() => setPackagesSubTab('seasonal')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                packagesSubTab === 'seasonal' ? 'bg-emerald-500 text-[#0B0907]' : 'text-[#D9C3A3] hover:text-[#F5EFE6]'
              }`}
            >
              <CalendarHeart className="w-3.5 h-3.5" />
              <span>المواسم والمناسبات ({seasonalPackages.length})</span>
            </button>
          </div>
        )}

        {tab === 'profile-frames' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={frameSearch}
                onChange={(e) => setFrameSearch(e.target.value)}
                placeholder="ابحث عن إطار..."
                className="pr-8 pl-3 py-2 rounded-xl bg-[#0B0907] border border-white/10 text-xs text-[#F5EFE6] placeholder:text-[#D9C3A3]/50 w-44 focus:outline-none focus:border-blue-500/60"
              />
            </div>
            {(
              [
                ['all', 'الكل'],
                ['gem', 'الجواهر'],
                ['classic', 'كلاسيك'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFrameFilter(k)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  frameFilter === k
                    ? 'bg-blue-500 text-[#0B0907] border-blue-500'
                    : 'bg-[#0B0907] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'special-ids' && (
          <div className="flex items-center gap-1.5 self-start lg:self-auto">
            {(
              [
                ['available', 'المتاحة'],
                ['featured', 'عروض مميزة'],
                ['all', 'الكل'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setIdFilter(k)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  idFilter === k
                    ? 'bg-indigo-500 text-[#F5EFE6] border-indigo-500'
                    : 'bg-[#0B0907] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'phrases' && (
          <div className="flex items-center gap-1.5 self-start lg:self-auto">
            {(
              [
                ['all', 'الكل'],
                ['owned', `المملوكة (${ownedPhrasePacks.length})`],
                ['unowned', 'غير المملوكة'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPhraseFilter(k)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  phraseFilter === k
                    ? 'bg-sky-500 text-[#0B0907] border-sky-500'
                    : 'bg-[#0B0907] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'seasonal-flags' && (
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={flagSearch}
                onChange={(e) => setFlagSearch(e.target.value)}
                placeholder="ابحث عن دولة..."
                className="pr-8 pl-3 py-2 rounded-xl bg-[#0B0907] border border-white/10 text-xs text-[#F5EFE6] placeholder:text-[#D9C3A3]/50 w-44 focus:outline-none focus:border-green-500/60"
              />
            </div>
            {user && countryFlags.some((f) => f.equipped) && (
              <button
                type="button"
                onClick={() =>
                  runAction('clear-flag', async () => {
                    await apiFetch('/api/profile/flag', { method: 'POST', body: JSON.stringify({ flagCode: '' }) });
                    await refreshAuth();
                    await loadAll();
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-xs text-[#D9C3A3] hover:text-[#F5EFE6]"
              >
                إزالة العلم
              </button>
            )}
          </div>
        )}
      </div>

      {msg && (
        <div className="px-4 py-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} className="text-rose-200/70 hover:text-rose-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {orderFeedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{orderFeedback}</span>
          <button type="button" onClick={() => setOrderFeedback('')} className="text-emerald-200/70 hover:text-emerald-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* JOD COIN PACKAGES TAB */}
      {tab === 'jod-coins' && (
        <div className="flex flex-col gap-6">
          <div className="p-5 rounded-2xl bg-gradient-to-l from-[#D4AF37]/12 via-[#14100C] to-[#14100C] border border-[#D4AF37]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center shrink-0">
                <KheimtnaCoinIcon className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#F5EFE6]">شحن عملات خيمتنا بالدينار الأردني (د.أ)</h3>
                <p className="text-xs text-[#D9C3A3] mt-1 leading-relaxed">
                  تشمل باقة الترحيب (500 عملة) وباقة الكرم (1500 عملة) وباقات النخبة — تُرسل الطلبات مباشرة لإدارة الموقع وتُضاف العملات وامتيازات الدردشة المرفقة لحسابك فور الاعتماد.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openQuickOwnerContact(
                  'استفسار حول شحن العملات بالدينار الأردني',
                  'مرحباً شيخ الخيمه، أرغب في الاستفسار عن تفاصيل الدفع لشحن عملات خيمتنا بالدينار الأردني.'
                )
              }
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-[#F5EFE6] whitespace-nowrap self-start lg:self-auto"
            >
              تواصل مباشر مع المالك
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {jodPackages.map((pkg) => {
              const accent = pkg.accent_color || '#D4AF37';
              const perks = pkg.chat_perks || [];
              const totalCoins = Number(pkg.coins_amount || 0) + Number(pkg.bonus_coins || 0);
              return (
                <div
                  key={pkg.id}
                  className="rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                  style={{ borderColor: hexToRgba(accent, 0.35) }}
                >
                  <div className="h-1.5" style={{ backgroundColor: accent }} />
                  <div className="p-5 flex flex-col gap-3.5 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {pkg.tag && (
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-extrabold mb-1.5"
                            style={{ backgroundColor: hexToRgba(accent, 0.16), color: accent }}
                          >
                            {pkg.tag}
                          </span>
                        )}
                        <h3 className="text-base font-extrabold text-[#F5EFE6]">{pkg.title}</h3>
                        {pkg.subtitle && <p className="text-xs text-[#D9C3A3] mt-0.5">{pkg.subtitle}</p>}
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-[#0B0907] border border-white/10 text-center shrink-0">
                        <p className="text-lg font-black font-mono-nums tabular-nums" style={{ color: accent }}>
                          {Number(pkg.price_jod).toFixed(2)}
                        </p>
                        <p className="text-[10px] font-bold text-[#D9C3A3]">دينار أردني</p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#0B0907] border border-white/8 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <KheimtnaCoinIcon className="w-7 h-7" />
                        <div>
                          <p className="text-base font-black text-[#F5EFE6] font-mono-nums tabular-nums">
                            {pkg.coins_amount.toLocaleString()} عملة
                          </p>
                          {pkg.bonus_coins > 0 && (
                            <p className="text-[11px] font-bold text-emerald-400 font-mono-nums tabular-nums">
                              + {pkg.bonus_coins.toLocaleString()} عملة هدية (الإجمالي {totalCoins.toLocaleString()})
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {pkg.description && <p className="text-xs text-[#D9C3A3]/90 leading-relaxed">{pkg.description}</p>}

                    {perks.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-1">
                        <p className="text-[11px] font-bold text-[#D4AF37]">امتيازات الدردشة المرفقة مجاناً:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {perks.map((pk) => {
                            const meta = getChatPerkMeta(pk);
                            const already = ownedChatPerks.includes(pk);
                            return (
                              <span
                                key={pk}
                                title={meta?.description || pk}
                                className="px-2 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1"
                                style={{
                                  backgroundColor: hexToRgba(meta?.color || accent, 0.14),
                                  borderColor: hexToRgba(meta?.color || accent, 0.35),
                                  color: '#F5EFE6',
                                }}
                              >
                                <span>{meta?.icon || '✨'}</span>
                                <span>{meta?.name || pk}</span>
                                {already && <Check className="w-3 h-3 text-emerald-400" />}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3.5 border-t border-white/5 bg-[#0F0C09]">
                    <button
                      type="button"
                      onClick={() => {
                        if (!requireLogin()) return;
                        setOrderFeedback('');
                        setOrderModal({
                          type: 'jod_coin',
                          id: pkg.id,
                          title: pkg.title,
                          priceJod: pkg.price_jod,
                          coinsText: `${totalCoins.toLocaleString()} عملة`,
                        });
                      }}
                      className="w-full py-2.5 rounded-xl text-xs font-extrabold text-[#0B0907] transition hover:brightness-110 flex items-center justify-center gap-2"
                      style={{ backgroundColor: accent }}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>اطلب الباقة الآن ({Number(pkg.price_jod).toFixed(2)} د.أ)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chat Perks Showcase */}
          <div className="p-5 rounded-2xl bg-[#14100C] border border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#F5EFE6]">امتيازات الدردشة في خيمتنا</h3>
                <p className="text-xs text-[#D9C3A3] mt-0.5">
                  تُمنح هذه الامتيازات تلقائياً مع باقات الدينار الأردني وباقة أول 10 مشتركين وتظهر فوراً في الدردشة العامة والخاصة
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-400 font-mono-nums tabular-nums">
                مفعّل لديك: {ownedChatPerks.length} / {CHAT_PERKS_CATALOG.length}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CHAT_PERKS_CATALOG.map((perk) => {
                const owned = ownedChatPerks.includes(perk.key);
                return (
                  <div
                    key={perk.key}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                      owned ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-[#0B0907] border-white/8'
                    }`}
                  >
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: hexToRgba(perk.color, 0.18) }}
                    >
                      {perk.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-bold text-[#F5EFE6] truncate">{perk.name}</p>
                        {owned && <span className="text-[10px] font-bold text-emerald-400 shrink-0">مفعّل</span>}
                      </div>
                      <p className="text-[11px] text-[#D9C3A3]/85 mt-0.5 leading-relaxed">{perk.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* My JOD Purchase Orders */}
          {user && myJodOrders.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#14100C] border border-white/10 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-[#F5EFE6]">سجل طلبات الشحن بالدينار الأردني</h3>
              <div className="flex flex-col divide-y divide-white/8">
                {myJodOrders.map((ord) => (
                  <div key={ord.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#F5EFE6]">
                        {ord.title}{' '}
                        <span className="text-[#D4AF37] font-mono-nums tabular-nums">
                          ({Number(ord.amount_jod).toFixed(2)} د.أ → {ord.coins_to_grant.toLocaleString()} عملة)
                        </span>
                      </p>
                      <p className="text-[11px] text-[#C8B294] mt-0.5">
                        الوسيلة: {ord.payment_method}
                        {ord.payment_reference ? ` · مرجع: ${ord.payment_reference}` : ''} ·{' '}
                        {new Date(ord.created_at).toLocaleString('ar-SA')}
                      </p>
                      {ord.admin_note && <p className="text-[11px] text-amber-300 mt-0.5">ملاحظة الإدارة: {ord.admin_note}</p>}
                    </div>
                    <span
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold self-start sm:self-auto ${
                        ord.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                          : ord.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {ord.status === 'approved' ? 'معتمد ومُضاف' : ord.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* EXCLUSIVE FIRST 10 BUYERS BUNDLE TAB */}
      {tab === 'first-ten' && (
        <div className="flex flex-col gap-5">
          {firstTenPackages.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#14100C] border border-white/10 text-center text-xs text-[#D9C3A3]">
              لا توجد باقة نشطة لأول 10 مشتركين حالياً.
            </div>
          ) : (
            firstTenPackages.map((ftp) => {
              const maxP = Math.max(1, Number(ftp.max_purchases || 10));
              const soldCount = Math.min(maxP, Number(ftp.purchases_count || 0));
              const remaining = Math.max(0, maxP - soldCount);
              const pct = Math.min(100, Math.round((soldCount / maxP) * 100));
              const accent = ftp.accent_color || '#D4AF37';
              const perks = ftp.chat_perks || [];
              const isSoldOut = remaining <= 0;
              const isBusy = busyKey === `ft-${ftp.id}`;

              return (
                <div
                  key={ftp.id}
                  className="rounded-3xl bg-gradient-to-br from-[#1C140B] via-[#14100C] to-[#0D0A07] border-2 overflow-hidden shadow-2xl"
                  style={{ borderColor: hexToRgba(accent, 0.55) }}
                >
                  <div className="h-2" style={{ background: `linear-gradient(90deg, ${accent}, #F59E0B, ${accent})` }} />
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-extrabold mb-2">
                          <Flame className="w-4 h-4" />
                          <span>فقط لأول {maxP} مشتركين بالشراء — عرض محدود لا يتكرر</span>
                        </div>
                        <h3 className="font-display text-2xl sm:text-3xl font-black text-[#F5EFE6]">{ftp.title}</h3>
                        {ftp.subtitle && <p className="text-sm text-[#D9C3A3] mt-1">{ftp.subtitle}</p>}
                      </div>

                      <div className="p-4 rounded-2xl bg-[#0B0907] border border-[#D4AF37]/35 flex items-center gap-4 shrink-0">
                        <div>
                          <p className="text-[11px] text-[#D9C3A3]">المقاعد المتبقية</p>
                          <p className="text-2xl font-black font-mono-nums tabular-nums" style={{ color: isSoldOut ? '#FB7185' : '#34D399' }}>
                            {remaining} <span className="text-xs font-bold text-[#D9C3A3]">/ {maxP}</span>
                          </p>
                        </div>
                        <div className="w-px h-10 bg-white/10" />
                        <div>
                          <p className="text-[11px] text-[#D9C3A3]">السعر بالدينار</p>
                          <p className="text-2xl font-black text-[#D4AF37] font-mono-nums tabular-nums">
                            {Number(ftp.price_jod).toFixed(2)} <span className="text-xs">د.أ</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#D9C3A3]">نسبة الحجز ({soldCount} تم شراؤها)</span>
                        <span className="font-mono-nums tabular-nums font-bold text-amber-300">{pct}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${accent}, #F59E0B)` }}
                        />
                      </div>
                    </div>

                    {ftp.description && <p className="text-xs sm:text-sm text-[#F5EFE6]/90 leading-relaxed">{ftp.description}</p>}

                    {/* Explicit 4-part Included Rewards Checklist */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-4 rounded-2xl bg-[#0B0907] border border-violet-500/30 flex items-start gap-3">
                        <Award className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-extrabold text-[#F5EFE6]">هدايا تعديل الملف الشخصي</p>
                          <p className="text-[11px] text-[#D9C3A3] mt-0.5">
                            {ftp.free_cover_grant} تغييرات غلاف مجانية + إطار الماس وفتح رفع الصورة المخصصة ورتبة {ftp.profile_tier_grant}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#0B0907] border border-[#D4AF37]/35 flex items-start gap-3">
                        <KheimtnaCoinIcon className="w-6 h-6 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-extrabold text-[#F5EFE6]">
                            {ftp.coins_reward.toLocaleString()} عملة ذهبية
                          </p>
                          <p className="text-[11px] text-[#D9C3A3] mt-0.5">تُضاف فوراً لمحفظتك في خيمتنا</p>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#0B0907] border border-orange-500/30 flex items-start gap-3">
                        <DoorOpen className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-extrabold text-[#F5EFE6]">
                            {ftp.entry_pack_count} صندوق رسائل ترحيب
                          </p>
                          <p className="text-[11px] text-[#D9C3A3] mt-0.5">تشريف دخول ملكي وتفعيل فوري عند دخول الغرف</p>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#0B0907] border border-cyan-500/30 flex items-start gap-3">
                        <Frame className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-extrabold text-[#F5EFE6]">
                            {ftp.chat_frame_count} إطار رسائل فاخر
                          </p>
                          <p className="text-[11px] text-[#D9C3A3] mt-0.5">إطار مميز لرسائلك في الدردشة العامة والخاصة</p>
                        </div>
                      </div>
                    </div>

                    {perks.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#D4AF37]">امتيازات إضافية مشمولة:</span>
                        {perks.map((pk) => {
                          const meta = getChatPerkMeta(pk);
                          return (
                            <span
                              key={pk}
                              className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-[#F5EFE6] inline-flex items-center gap-1"
                            >
                              <span>{meta?.icon || '✨'}</span>
                              <span>{meta?.name || pk}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Purchase Actions */}
                    <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      {ftp.purchased_by_me ? (
                        <div className="px-5 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold flex items-center gap-2">
                          <Check className="w-4 h-4" />
                          <span>أنت من أوائل المشتركين! تم تفعيل الباقة بنجاح (مقعدك #{ftp.my_slot_number})</span>
                        </div>
                      ) : isSoldOut ? (
                        <div className="px-5 py-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-extrabold flex items-center gap-2">
                          <Lock className="w-4 h-4" />
                          <span>نفدت المقاعد الـ {maxP} المخصصة لهذه الباقة الحصرية</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (!requireLogin()) return;
                              setOrderFeedback('');
                              setOrderModal({
                                type: 'first_ten',
                                id: ftp.id,
                                title: ftp.title,
                                priceJod: ftp.price_jod,
                                coinsText: `${ftp.coins_reward.toLocaleString()} عملة + هدايا الملف + صندوق ترحيب + إطار`,
                              });
                            }}
                            className="px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0907] text-xs font-black transition flex items-center gap-2"
                          >
                            <CreditCard className="w-4 h-4" />
                            <span>حجز وشراء بالدينار ({Number(ftp.price_jod).toFixed(2)} د.أ)</span>
                          </button>

                          {ftp.price_coins > 0 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                if (!requireLogin()) return;
                                runAction(`ft-${ftp.id}`, async () => {
                                  const res = await apiFetch<{ slotNumber: number }>(`/api/store/first-ten/${ftp.id}/buy`, {
                                    method: 'POST',
                                  });
                                  await refreshAuth();
                                  await loadAll();
                                  pushCelebration({
                                    kind: 'level',
                                    title: `مبارك! حصلت على المقعد #${res.slotNumber}`,
                                    subtitle: 'تم تفعيل هدايا الملف، 1500 عملة، صندوق الترحيب وإطار الدردشة.',
                                  });
                                });
                              }}
                              className="px-5 py-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-extrabold transition flex items-center gap-2 disabled:opacity-50"
                            >
                              <KheimtnaCoinIcon className="w-4 h-4" />
                              <span>
                                {isBusy ? 'جاري التفعيل...' : `شراء مباشر بالعملات (${ftp.price_coins.toLocaleString()} عملة)`}
                              </span>
                            </button>
                          )}
                        </div>
                      )}

                      <span className="text-[11px] text-[#D9C3A3] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                        تُغلق الباقة تلقائياً فور اكتمال {maxP} مشترين
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* JOD PURCHASE ORDER MODAL */}
      {orderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOrderModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#14100C] border border-[#D4AF37]/40 p-5 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h3 className="text-base font-extrabold text-[#F5EFE6]">تأكيد طلب الشراء بالدينار الأردني</h3>
                <p className="text-xs text-[#D9C3A3] mt-0.5">{orderModal.title}</p>
              </div>
              <button type="button" onClick={() => setOrderModal(null)} className="text-[#D9C3A3] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B0907] border border-[#D4AF37]/25 flex items-center justify-between text-xs">
              <span className="text-[#D9C3A3]">القيمة المطلوبة:</span>
              <span className="text-base font-black text-[#D4AF37] font-mono-nums tabular-nums">
                {Number(orderModal.priceJod).toFixed(2)} دينار أردني
              </span>
            </div>

            <div className="flex flex-col gap-2.5 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-bold text-[#D9C3A3]">طريقة التحويل / الدفع</span>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6]"
                >
                  <option value="CliQ (كليك الأردن)">CliQ (كليك الأردن)</option>
                  <option value="Zain Cash (زين كاش)">Zain Cash (زين كاش)</option>
                  <option value="Orange Money">Orange Money</option>
                  <option value="تحويل بنكي أردني">تحويل بنكي أردني</option>
                  <option value="تواصل مباشر مع المالك">تواصل مباشر مع المالك</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold text-[#D9C3A3]">رقم المرجع / اسم المحوّل (اختياري)</span>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="مثال: اسم حساب CliQ أو رقم الحوالة"
                  className="px-3 py-2.5 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] placeholder:text-[#D9C3A3]/45"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold text-[#D9C3A3]">ملاحظة للإدارة (اختياري)</span>
                <textarea
                  rows={2}
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="أي تفاصيل إضافية..."
                  className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/15 text-[#F5EFE6] placeholder:text-[#D9C3A3]/45"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOrderModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-[#D9C3A3] hover:text-white"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busyKey === 'jod-order'}
                onClick={() => {
                  const target = orderModal;
                  runAction('jod-order', async () => {
                    const url =
                      target.type === 'first_ten'
                        ? `/api/store/first-ten/${target.id}/order`
                        : `/api/store/jod-packages/${target.id}/order`;
                    await apiFetch(url, {
                      method: 'POST',
                      body: JSON.stringify({
                        payment_method: payMethod,
                        payment_reference: payRef.trim(),
                        user_note: payNote.trim(),
                      }),
                    });
                    setOrderModal(null);
                    setPayRef('');
                    setPayNote('');
                    await loadAll();
                    setOrderFeedback(`تم إرسال طلب شراء "${target.title}" بنجاح! سيصلك إشعار وتُفعّل العملات والامتيازات فور اعتماد الإدارة.`);
                    pushCelebration({
                      kind: 'badge',
                      title: 'تم استلام طلب الشحن بالدينار',
                      subtitle: `تم رفع طلب "${target.title}" لمراجعة الإدارة.`,
                    });
                  });
                }}
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0907] text-xs font-black disabled:opacity-50"
              >
                {busyKey === 'jod-order' ? 'جاري الإرسال...' : 'إرسال الطلب للإدارة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. GIFTS TAB */}
      {tab === 'gifts' && (
        <div className="flex flex-col gap-5">
          <div className="p-4 rounded-2xl bg-[#14100C] border border-amber-500/20 flex flex-col gap-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
                <select
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                  className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl bg-[#0B0907] border border-amber-500/30 text-xs text-[#F5EFE6] focus:outline-none focus:border-amber-400"
                >
                  <option value="">اختر العضو المستقبل للهدية...</option>
                  {usersList
                    .filter((u) => u.id !== user?.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.display_name} (@{u.username})
                      </option>
                    ))}
                </select>
                <div className="relative sm:w-52">
                  <Search className="w-3.5 h-3.5 text-[#D9C3A3] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={giftSearch}
                    onChange={(e) => setGiftSearch(e.target.value)}
                    placeholder="ابحث عن هدية..."
                    className="w-full pr-8 pl-3 py-2.5 rounded-xl bg-[#0B0907] border border-white/10 text-xs text-[#F5EFE6] placeholder:text-[#D9C3A3]/50 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="text-[#D9C3A3] font-semibold ml-1">الكمية:</span>
                {GIFT_QTY_PRESETS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setGiftQty(q)}
                    className={`px-2.5 py-1.5 rounded-lg font-mono-nums tabular-nums font-bold border transition ${
                      giftQty === q
                        ? 'bg-amber-500 text-[#0B0907] border-amber-500'
                        : 'bg-[#0B0907] text-[#D9C3A3] border-white/10 hover:text-[#F5EFE6]'
                    }`}
                  >
                    ×{q}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={giftQty}
                  onChange={(e) => setGiftQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                  className="w-14 px-2 py-1.5 rounded-lg bg-[#0B0907] border border-amber-500/35 text-center font-mono-nums tabular-nums font-bold text-[#F5EFE6]"
                  aria-label="عدد الهدايا"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {GIFT_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setGiftCat(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
                    giftCat === c
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-[#0B0907] text-[#D9C3A3] border-white/8 hover:text-[#F5EFE6]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredGifts.map((gift) => {
              const total = gift.price * Math.max(1, giftQty);
              const isBusy = busyKey === `gift-${gift.id}`;
              return (
                <div
                  key={gift.id}
                  className="rounded-2xl bg-[#14100C] border border-white/8 hover:border-amber-500/40 p-4 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-3xl">
                      {gift.icon}
                    </div>
                    <h3 className="text-sm font-bold text-[#F5EFE6] line-clamp-1">{gift.name}</h3>
                    <p className="text-[11px] text-[#C8B294]">
                      {gift.category} · {gift.rarity}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/5 flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-1 font-mono-nums tabular-nums text-xs">
                      <KheimtnaCoinIcon className="w-4 h-4" />
                      <span className="font-extrabold text-[#F5EFE6]">{total.toLocaleString()}</span>
                      <span className="text-[#D9C3A3]">عملة</span>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => sendGift(gift)}
                      className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0907] text-xs font-extrabold transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isBusy ? 'جاري...' : giftQty > 1 ? `إرسال ×${giftQty}` : 'إرسال'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. PACKAGES TAB (Standard + Seasonal Sub-toggle) */}
      {tab === 'packages' && (
        <div className="flex flex-col gap-5">
          {user && (
            <div className="px-4 py-3 rounded-xl bg-[#14100C] border border-violet-500/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[#D9C3A3]">
              <span>
                رصيد تغيير الغلاف المجاني:{' '}
                <strong className="text-violet-300 font-mono-nums tabular-nums">{freeCoverChanges}</strong>
              </span>
              <span className="font-mono-nums tabular-nums">
                تكلفة تغيير الصورة: {avatarCost} عملة · الغلاف: {coverCost} عملة
              </span>
            </div>
          )}
          {packagesSubTab === 'standard' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {standardPackages.map(renderPackageCard)}
            </div>
          ) : (
            renderSeasonalSection()
          )}
        </div>
      )}

      {/* 3. DEDICATED SEASONAL PACKAGES TAB */}
      {tab === 'seasonal-packages' && renderSeasonalSection()}

      {/* 4. PROFILE FRAMES TAB */}
      {tab === 'profile-frames' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredFrames.map((pf) => {
            const accent = pf.accent_color || '#3B82F6';
            const isEquipped = Boolean(pf.equipped);
            const isGem = pf.frame_key.startsWith('pframe-gem-');
            const isBusy = busyKey === `pf-${pf.frame_key}`;
            return (
              <div
                key={pf.id}
                className="rounded-2xl bg-[#14100C] border p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, isEquipped ? 0.7 : 0.25) }}
              >
                <div className="flex flex-col items-center text-center gap-3">
                  <SapphireAvatar
                    src={user?.profile.avatar_url}
                    name={user?.profile.display_name || 'عضو'}
                    profileFrame={pf.frame_key}
                    size="lg"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[#F5EFE6]">
                      {pf.icon ? `${pf.icon} ` : ''}
                      {pf.name}
                    </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: accent }}>
                      {isGem ? 'إطار جواهر فاخر' : 'إطار كلاسيك'}
                      {isEquipped ? ' · مُجهّز حالياً' : pf.owned ? ' · مملوك' : ''}
                    </p>
                  </div>
                  {pf.description && (
                    <p className="text-xs text-[#D9C3A3]/85 line-clamp-2">{pf.description}</p>
                  )}
                </div>

                <div className="pt-3.5 border-t border-white/5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 font-mono-nums tabular-nums text-xs">
                    <KheimtnaCoinIcon className="w-4 h-4" />
                    <span className="font-extrabold text-[#F5EFE6]">{pf.price_coins.toLocaleString()}</span>
                  </div>
                  {pf.owned ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`pf-${pf.frame_key}`, async () => {
                          await apiFetch('/api/profile/frame', {
                            method: 'POST',
                            body: JSON.stringify({ frameKey: isEquipped ? '' : pf.frame_key }),
                          });
                          await refreshAuth();
                          await loadAll();
                        });
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                        isEquipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-white/10 text-[#F5EFE6] hover:bg-white/15'
                      }`}
                    >
                      {isEquipped ? 'إزالة التجهيز' : 'تجهيز الآن'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`pf-${pf.frame_key}`, async () => {
                          await apiFetch(`/api/store/profile-frames/${encodeURIComponent(pf.frame_key)}/buy`, {
                            method: 'POST',
                          });
                          await refreshAuth();
                          await loadAll();
                          pushCelebration({
                            kind: 'badge',
                            title: `تم شراء ${pf.name}`,
                            subtitle: 'يمكنك تجهيز الإطار على صورتك الشخصية الآن.',
                          });
                        });
                      }}
                      className="px-4 py-1.5 rounded-xl text-xs font-extrabold text-[#0B0907] transition disabled:opacity-50"
                      style={{ backgroundColor: accent }}
                    >
                      {isBusy ? 'جاري...' : 'شراء'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. LUXURY AVATARS TAB */}
      {tab === 'luxury-avatars' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {luxuryAvatars.map((av) => {
            const accent = av.accent_color || '#F43F5E';
            const imgSrc = av.image_url || av.url;
            const isEquipped = Boolean(av.equipped);
            const isBusy = busyKey === `av-${av.avatar_key}`;
            return (
              <div
                key={av.id}
                className="rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, isEquipped ? 0.7 : 0.22) }}
              >
                <div className="aspect-square bg-[#0B0907] overflow-hidden">
                  <img src={imgSrc} alt={av.name} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="p-3.5 flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-xs font-bold text-[#F5EFE6] truncate">{av.name}</h3>
                    {av.description && (
                      <p className="text-[11px] text-[#C8B294] line-clamp-1 mt-0.5">{av.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                    <span className="text-xs font-mono-nums tabular-nums font-extrabold text-[#F5EFE6] flex items-center gap-1">
                      <KheimtnaCoinIcon className="w-4 h-4" />
                      {av.price_coins.toLocaleString()}
                    </span>
                    {av.owned ? (
                      <button
                        type="button"
                        disabled={isBusy || isEquipped}
                        onClick={() => {
                          if (!requireLogin()) return;
                          runAction(`av-${av.avatar_key}`, async () => {
                            await apiFetch('/api/profile/luxury-avatar', {
                              method: 'POST',
                              body: JSON.stringify({ avatarKey: av.avatar_key }),
                            });
                            await refreshAuth();
                            await loadAll();
                          });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                          isEquipped ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#F5EFE6] hover:bg-white/15'
                        }`}
                      >
                        {isEquipped ? 'مُفعل' : 'استخدام'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (!requireLogin()) return;
                          runAction(`av-${av.avatar_key}`, async () => {
                            await apiFetch(`/api/store/luxury-avatars/${encodeURIComponent(av.avatar_key)}/buy`, {
                              method: 'POST',
                            });
                            await refreshAuth();
                            await loadAll();
                            pushCelebration({
                              kind: 'badge',
                              title: `تم اقتناء ${av.name}`,
                              subtitle: 'أصبح الأفتار الفخم متاحاً لحسابك.',
                            });
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#0B0907]"
                        style={{ backgroundColor: accent }}
                      >
                        {isBusy ? '...' : 'شراء'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. CHAT FRAMES TAB */}
      {tab === 'chat-frames' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {chatFrames.map((fr) => {
            const accent = fr.accent_color || '#06B6D4';
            const isBusy = busyKey === `cf-${fr.frame_key}`;
            return (
              <div
                key={fr.id}
                className="rounded-2xl bg-[#14100C] border p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, fr.owned ? 0.55 : 0.25) }}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#F5EFE6]">{fr.name}</h3>
                    {fr.owned && (
                      <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> مملوك
                      </span>
                    )}
                  </div>
                  <div className={`px-4 py-3 rounded-xl text-xs text-[#F5EFE6] ${fr.frame_css || 'border border-cyan-500/40 bg-[#0B0907]'}`}>
                    <span className="font-bold">{user?.profile.display_name || 'ضيف خيمتنا'}:</span> حياكم الله في مجلسنا العامر
                  </div>
                  {fr.description && <p className="text-xs text-[#D9C3A3]/85">{fr.description}</p>}
                </div>
                <div className="pt-3.5 border-t border-white/5 flex items-center justify-between">
                  <span className="text-sm font-mono-nums tabular-nums font-extrabold text-[#F5EFE6] flex items-center gap-1.5">
                    <KheimtnaCoinIcon className="w-4 h-4" />
                    {fr.price_coins.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={fr.owned || isBusy}
                    onClick={() => {
                      if (!requireLogin()) return;
                      runAction(`cf-${fr.frame_key}`, async () => {
                        await apiFetch(`/api/store/chat-frames/${encodeURIComponent(fr.frame_key)}/buy`, {
                          method: 'POST',
                        });
                        await refreshAuth();
                        await loadAll();
                        pushCelebration({
                          kind: 'badge',
                          title: `تم فتح إطار ${fr.name}`,
                          subtitle: 'يمكنك اختياره مباشرة من شريط إرسال الرسائل داخل الغرف.',
                        });
                      });
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                    style={
                      fr.owned
                        ? { backgroundColor: 'rgba(16,185,129,0.14)', color: '#6EE7B7' }
                        : { backgroundColor: accent, color: '#0B0907' }
                    }
                  >
                    {fr.owned ? 'متاح بالدردشة' : isBusy ? 'جاري...' : 'شراء الإطار'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 7. ENTRY PACKS TAB */}
      {tab === 'entry-packs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {entryPacks.map((ep) => {
            const accent = ep.accent_color || '#F97316';
            const preview = (ep.template_text || '{name} انضم للمجلس').replace(
              '{name}',
              user?.profile.display_name || 'ضيف خيمتنا'
            );
            const isEquipped = Boolean(ep.equipped);
            const isBusy = busyKey === `ep-${ep.pack_key}`;
            return (
              <div
                key={ep.id}
                className="rounded-2xl bg-[#14100C] border p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, isEquipped ? 0.7 : 0.25) }}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#F5EFE6]">
                      {ep.icon} {ep.name}
                    </h3>
                    {isEquipped && <span className="text-[11px] font-bold text-emerald-400">مُجهّزة</span>}
                  </div>
                  <div
                    className="px-4 py-3 rounded-xl text-xs text-center font-semibold text-[#F5EFE6] border"
                    style={{
                      backgroundColor: hexToRgba(accent, 0.12),
                      borderColor: hexToRgba(accent, 0.35),
                    }}
                  >
                    {preview}
                  </div>
                  {ep.description && <p className="text-xs text-[#D9C3A3]/85">{ep.description}</p>}
                </div>

                <div className="pt-3.5 border-t border-white/5 flex items-center justify-between">
                  <span className="text-sm font-mono-nums tabular-nums font-extrabold text-[#F5EFE6] flex items-center gap-1.5">
                    <KheimtnaCoinIcon className="w-4 h-4" />
                    {ep.price_coins.toLocaleString()}
                  </span>
                  {ep.owned ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`ep-${ep.pack_key}`, async () => {
                          await apiFetch('/api/profile/entry-pack', {
                            method: 'POST',
                            body: JSON.stringify({ packKey: isEquipped ? '' : ep.pack_key }),
                          });
                          await refreshAuth();
                          await loadAll();
                        });
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold ${
                        isEquipped ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#F5EFE6] hover:bg-white/15'
                      }`}
                    >
                      {isEquipped ? 'إيقاف' : 'تفعيل عند الدخول'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`ep-${ep.pack_key}`, async () => {
                          await apiFetch(`/api/store/entry-packs/${encodeURIComponent(ep.pack_key)}/buy`, {
                            method: 'POST',
                          });
                          await refreshAuth();
                          await loadAll();
                          pushCelebration({
                            kind: 'badge',
                            title: `تم فتح ${ep.name}`,
                            subtitle: 'ستظهر رسالة الترحيب عند دخولك الغرف بعد تجهيزها.',
                          });
                        });
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-extrabold text-[#0B0907]"
                      style={{ backgroundColor: accent }}
                    >
                      {isBusy ? 'جاري...' : 'شراء الحزمة'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 8. SPECIAL IDS TAB */}
      {tab === 'special-ids' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredSpecialIds.map((sid) => {
            const hasDiscount =
              typeof sid.original_price === 'number' && sid.original_price > sid.price_coins;
            const discountPct = hasDiscount
              ? Math.round(((sid.original_price! - sid.price_coins) / sid.original_price!) * 100)
              : 0;
            const sold = sid.is_sold === 1;
            const isBusy = busyKey === `sid-${sid.id}`;
            return (
              <div
                key={sid.id}
                className={`rounded-2xl bg-[#14100C] border p-4 flex flex-col justify-between gap-3 transition-transform duration-200 hover:-translate-y-0.5 ${
                  sold
                    ? 'border-white/5 opacity-60'
                    : sid.is_featured_offer
                      ? 'border-indigo-400/60'
                      : 'border-indigo-500/25'
                }`}
              >
                <div className="text-center flex flex-col gap-1.5 pt-1">
                  <span className="font-mono-nums tabular-nums text-2xl font-black text-[#F5EFE6] tracking-wider">
                    #{sid.code_id}
                  </span>
                  <p className="text-[11px] text-indigo-300 font-semibold">
                    {sid.offer_label || sid.label || sid.category}
                    {hasDiscount ? ` · خصم ${discountPct}%` : ''}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/5 flex flex-col gap-2">
                  <div className="flex items-baseline justify-center gap-2 font-mono-nums tabular-nums">
                    <span className="text-sm font-extrabold text-[#F5EFE6]">
                      {sid.price_coins.toLocaleString()}
                    </span>
                    {hasDiscount && (
                      <span className="text-[11px] text-[#C8B294]/60 line-through">
                        {sid.original_price!.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={sold || isBusy}
                    onClick={() => {
                      if (!requireLogin()) return;
                      runAction(`sid-${sid.id}`, async () => {
                        await apiFetch(`/api/store/special-ids/${sid.id}/buy`, { method: 'POST' });
                        await refreshAuth();
                        await loadAll();
                        pushCelebration({
                          kind: 'level',
                          title: `مبروك المعرّف الجديد #${sid.code_id}`,
                          subtitle: 'تم تحديث رقم حسابك الشخصي فوراً.',
                        });
                      });
                    }}
                    className={`w-full py-2 rounded-xl text-xs font-extrabold transition ${
                      sold
                        ? 'bg-white/5 text-[#D9C3A3]/60'
                        : 'bg-indigo-500 hover:bg-indigo-400 text-white'
                    }`}
                  >
                    {sold ? 'محجوز' : isBusy ? 'جاري...' : 'حجز المعرّف'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 9. OFFERS TAB */}
      {tab === 'offers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {offers.map((offer) => {
            const accent = offer.accent_color || '#E11D48';
            const hasDiscount = offer.original_price > offer.price_coins;
            const pct = hasDiscount
              ? Math.round(((offer.original_price - offer.price_coins) / offer.original_price) * 100)
              : 0;
            const perks: string[] = [];
            if (offer.bonus_coins > 0) perks.push(`+${offer.bonus_coins} عملة هدية`);
            if (offer.bonus_xp > 0) perks.push(`+${offer.bonus_xp} خبرة XP`);
            if (offer.pack_name) perks.push(offer.pack_name);
            if (offer.subscription_name) perks.push(offer.subscription_name);
            const isBusy = busyKey === `offer-${offer.id}`;
            return (
              <div
                key={offer.id}
                className="rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, 0.35) }}
              >
                <div className="h-1.5" style={{ backgroundColor: accent }} />
                <div className="p-5 flex flex-col gap-3 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold" style={{ color: accent }}>
                    <span>{offer.tag || 'عرض خاص'}</span>
                    {hasDiscount && <span className="font-mono-nums tabular-nums">وفّر {pct}%</span>}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#F5EFE6]">{offer.title}</h3>
                    {offer.subtitle && <p className="text-xs text-[#D9C3A3] mt-0.5">{offer.subtitle}</p>}
                  </div>
                  {offer.description && (
                    <p className="text-xs text-[#C8B294] leading-relaxed">{offer.description}</p>
                  )}
                  {perks.length > 0 && (
                    <p className="text-xs font-semibold text-[#F5EFE6]/90 mt-auto pt-2">{perks.join(' · ')}</p>
                  )}
                </div>
                <div className="px-5 py-3.5 border-t border-white/5 bg-[#0F0C09] flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2 font-mono-nums tabular-nums">
                    <span className="text-base font-extrabold text-[#F5EFE6]">
                      {offer.price_coins.toLocaleString()}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-[#C8B294]/60 line-through">
                        {offer.original_price.toLocaleString()}
                      </span>
                    )}
                    <span className="text-[11px] text-[#D9C3A3]">عملة</span>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (!requireLogin()) return;
                      runAction(`offer-${offer.id}`, async () => {
                        await apiFetch(`/api/store/offers/${offer.id}/buy`, { method: 'POST' });
                        await refreshAuth();
                        await loadAll();
                        pushCelebration({
                          kind: 'gift',
                          title: `تم شراء ${offer.title}`,
                          subtitle: 'أضيفت جميع مزايا العرض والعملات لحسابك بنجاح.',
                        });
                      });
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold text-white transition disabled:opacity-50"
                    style={{ backgroundColor: accent }}
                  >
                    {isBusy ? 'جاري...' : 'شراء العرض'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 10. PHRASE PACKS TAB */}
      {tab === 'phrases' && (
        <div className="flex flex-col gap-5">
          {ownedPhrasePacks.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#14100C] border border-sky-500/25 flex flex-col gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-bold text-sky-300 whitespace-nowrap ml-1">حزمك المملوكة:</span>
                {ownedPhrasePacks.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedOwnedCatId(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border ${
                      activeOwnedPack?.id === p.id
                        ? 'bg-sky-500 text-[#0B0907] border-sky-500'
                        : 'bg-[#0B0907] text-[#D9C3A3] border-white/10'
                    }`}
                  >
                    {p.icon} {p.name}
                  </button>
                ))}
              </div>
              {activeOwnedPack && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(activeOwnedPack.phrases || []).map((ph) => (
                    <div
                      key={ph.id}
                      className="px-3 py-2 rounded-xl bg-[#0B0907] border border-white/8 text-xs text-[#F5EFE6]"
                    >
                      {ph.smiley} {ph.phrase_text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPhrasePacks.map((pack) => {
              const accent = pack.badge_color || '#0EA5E9';
              const expanded = expandedPackId === pack.id;
              const list = pack.owned ? pack.phrases : expanded ? pack.preview_phrases : pack.preview_phrases.slice(0, 2);
              const isBusy = busyKey === `pp-${pack.id}`;
              return (
                <div
                  key={pack.id}
                  className="rounded-2xl bg-[#14100C] border p-5 flex flex-col justify-between gap-4"
                  style={{ borderColor: hexToRgba(accent, pack.owned ? 0.55 : 0.25) }}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {pack.icon} {pack.name}
                      </h3>
                      <span className="text-[11px] font-mono-nums tabular-nums text-[#D9C3A3]">
                        {pack.phrase_count || 10} عبارة
                      </span>
                    </div>
                    {pack.description && <p className="text-xs text-[#D9C3A3]/85">{pack.description}</p>}
                    <div className="flex flex-col gap-1.5">
                      {list.slice(0, expanded ? 10 : 2).map((ph) => (
                        <div
                          key={ph.id}
                          className="px-3 py-1.5 rounded-lg bg-[#0B0907] text-xs text-[#F5EFE6]/90 border border-white/5"
                        >
                          {ph.smiley} {ph.phrase_text}
                        </div>
                      ))}
                    </div>
                    {(pack.preview_phrases?.length || 0) > 2 && (
                      <button
                        type="button"
                        onClick={() => setExpandedPackId(expanded ? null : pack.id)}
                        className="text-[11px] font-bold flex items-center gap-1 self-start"
                        style={{ color: accent }}
                      >
                        {expanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" /> إخفاء المعاينة
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" /> معاينة المزيد
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="pt-3.5 border-t border-white/5 flex items-center justify-between">
                    <span className="text-sm font-mono-nums tabular-nums font-extrabold text-[#F5EFE6] flex items-center gap-1.5">
                      <KheimtnaCoinIcon className="w-4 h-4" />
                      {pack.price_coins.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={pack.owned || isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`pp-${pack.id}`, async () => {
                          await apiFetch(`/api/phrase-packs/${pack.id}/buy`, { method: 'POST' });
                          await refreshAuth();
                          await loadAll();
                          setExpandedPackId(pack.id);
                          pushCelebration({
                            kind: 'badge',
                            title: `تم فتح ${pack.icon} ${pack.name}`,
                            subtitle: 'أصبحت العبارات متاحة للإرسال السريع داخل الدردشة.',
                          });
                        });
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                      style={
                        pack.owned
                          ? { backgroundColor: 'rgba(16,185,129,0.14)', color: '#6EE7B7' }
                          : { backgroundColor: accent, color: '#0B0907' }
                      }
                    >
                      {pack.owned ? 'مملوكة' : isBusy ? 'جاري...' : 'فتح الحزمة'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 11. VIP SUBSCRIPTIONS TAB */}
      {tab === 'subs' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {subs.map((sub) => {
            const accent = sub.color || '#D4AF37';
            let features: string[] = [];
            try {
              const parsed = JSON.parse(sub.features_json || '[]');
              if (Array.isArray(parsed)) features = parsed.map(String);
            } catch {
              features = [];
            }
            const isBusy = busyKey === `sub-${sub.id}`;
            return (
              <div
                key={sub.id}
                className="rounded-2xl bg-[#14100C] border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                style={{ borderColor: hexToRgba(accent, 0.4) }}
              >
                <div className="h-1.5" style={{ backgroundColor: accent }} />
                <div className="p-6 flex flex-col gap-4 flex-1">
                  <div>
                    <h3 className="text-lg font-bold text-[#F5EFE6]">{sub.name}</h3>
                    <p className="text-xs text-[#D9C3A3] mt-0.5 font-mono-nums tabular-nums">
                      المدة: {sub.duration_days} يوماً
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1.5 font-mono-nums tabular-nums">
                    <span className="text-3xl font-black" style={{ color: accent }}>
                      {sub.price_coins.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#D9C3A3]">عملة</span>
                  </div>
                  <ul className="flex flex-col gap-2 text-xs text-[#F5EFE6]/90 pt-2 border-t border-white/5">
                    {features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-5 pt-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (!requireLogin()) return;
                      runAction(`sub-${sub.id}`, async () => {
                        await apiFetch('/api/subscriptions/subscribe', {
                          method: 'POST',
                          body: JSON.stringify({ subscriptionId: sub.id }),
                        });
                        await refreshAuth();
                        await loadAll();
                        pushCelebration({
                          kind: 'level',
                          title: `تم تفعيل ${sub.name}`,
                          subtitle: 'تمت إضافة مزايا العضوية لحسابك.',
                        });
                      });
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-extrabold text-[#0B0907] transition disabled:opacity-50"
                    style={{ backgroundColor: accent }}
                  >
                    {isBusy ? 'جاري التفعيل...' : 'اشترك الآن'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 12. COUNTRY FLAGS & ACTIVE OCCASIONS TAB */}
      {tab === 'seasonal-flags' && (
        <div className="flex flex-col gap-5">
          {activeOccasions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeOccasions.map((occ) => (
                <div
                  key={occ.key}
                  className="p-4 rounded-2xl bg-[#14100C] border flex items-center gap-3.5"
                  style={{ borderColor: hexToRgba(occ.accent || '#22C55E', 0.4) }}
                >
                  <span className="text-2xl">{occ.icon}</span>
                  <div>
                    <h3 className="text-sm font-bold text-[#F5EFE6]">{occ.title_ar}</h3>
                    <p className="text-xs text-[#D9C3A3] mt-0.5">{occ.subtitle_ar}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
            {filteredFlags.map((fl) => {
              const isEquipped = Boolean(fl.equipped);
              const isBusy = busyKey === `fl-${fl.code}`;
              return (
                <div
                  key={fl.code}
                  className={`rounded-2xl bg-[#14100C] border p-4 flex flex-col justify-between items-center text-center gap-3 transition-transform duration-200 hover:-translate-y-0.5 ${
                    isEquipped ? 'border-emerald-400/70' : 'border-white/10 hover:border-green-500/40'
                  }`}
                >
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-3xl">{fl.emoji}</span>
                    <h3 className="text-xs font-bold text-[#F5EFE6]">{fl.name_ar}</h3>
                    <p className="text-[10px] text-[#C8B294] font-mono-nums tabular-nums">
                      {fl.is_free_today ? 'مجاني اليوم' : `${fl.national_day}/${fl.national_month}`}
                    </p>
                  </div>
                  {fl.owned ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`fl-${fl.code}`, async () => {
                          await apiFetch('/api/profile/flag', {
                            method: 'POST',
                            body: JSON.stringify({ flagCode: isEquipped ? '' : fl.code }),
                          });
                          await refreshAuth();
                          await loadAll();
                        });
                      }}
                      className={`w-full py-1.5 rounded-xl text-[11px] font-bold ${
                        isEquipped ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#F5EFE6]'
                      }`}
                    >
                      {isEquipped ? 'مُفعل' : 'تجهيز'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!requireLogin()) return;
                        runAction(`fl-${fl.code}`, async () => {
                          await apiFetch(`/api/store/flags/${encodeURIComponent(fl.code)}/claim`, {
                            method: 'POST',
                          });
                          await refreshAuth();
                          await loadAll();
                        });
                      }}
                      className="w-full py-1.5 rounded-xl bg-green-500 hover:bg-green-400 text-[#0B0907] text-[11px] font-extrabold font-mono-nums tabular-nums"
                    >
                      {fl.is_free_today ? 'احصل مجاناً' : `${fl.price_coins} عملة`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 13. FINANCIAL HISTORY TAB */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-[#14100C] border border-white/10 p-5 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#F5EFE6] pb-3 border-b border-white/8">
              سجل الهدايا · نصيب المستقبل 5%
            </h3>
            {giftHistory.length === 0 ? (
              <p className="text-xs text-[#D9C3A3] py-6 text-center">لا توجد تحويلات هدايا مسجلة بعد.</p>
            ) : (
              <div className="flex flex-col divide-y divide-white/5 max-h-[460px] overflow-y-auto">
                {giftHistory.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl shrink-0">{tx.gift_icon}</span>
                      <div className="min-w-0">
                        <p className="font-bold text-[#F5EFE6] truncate">
                          {tx.gift_name}
                          {tx.quantity && tx.quantity > 1 ? ` × ${tx.quantity}` : ''}
                        </p>
                        <p className="text-[11px] text-[#C8B294] truncate">
                          {tx.sender_name} → {tx.receiver_name}
                        </p>
                      </div>
                    </div>
                    <div className="text-left font-mono-nums tabular-nums shrink-0">
                      <p className="font-bold text-[#F5EFE6]">{tx.total_price.toLocaleString()} عملة</p>
                      <p className="text-[10px] text-emerald-400">نصيب المستقبل +{tx.receiver_share}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#14100C] border border-white/10 p-5 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#F5EFE6] pb-3 border-b border-white/8">سجل المحفظة</h3>
            {walletTx.length === 0 ? (
              <p className="text-xs text-[#D9C3A3] py-6 text-center">لا توجد حركات مالية مسجلة بعد.</p>
            ) : (
              <div className="flex flex-col divide-y divide-white/5 max-h-[460px] overflow-y-auto">
                {walletTx.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#F5EFE6] truncate">{tx.description}</p>
                      <p className="text-[10px] text-[#C8B294] font-mono-nums tabular-nums mt-0.5">
                        {new Date(tx.created_at).toLocaleString('ar-SA')}
                      </p>
                    </div>
                    <span
                      className={`font-mono-nums tabular-nums font-extrabold shrink-0 ${
                        tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount.toLocaleString()}` : tx.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
