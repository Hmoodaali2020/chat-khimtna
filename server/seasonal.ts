export interface CountryFlagItem {
  code: string;
  emoji: string;
  name_ar: string;
  national_month: number; // 1-12
  national_day: number; // 1-31
  national_title: string;
  price_coins: number;
  accent: string;
}

export interface SeasonalOccasionItem {
  key: string;
  title_ar: string;
  subtitle_ar: string;
  category: 'national' | 'religious' | 'seasonal';
  icon: string;
  flag_code: string | null;
  accent: string;
  discount_percent: number;
  start_month: number;
  start_day: number;
  end_month: number;
  end_day: number;
}

export const COUNTRY_FLAGS: CountryFlagItem[] = [
  { code: 'SA', emoji: '🇸🇦', name_ar: 'السعودية', national_month: 9, national_day: 23, national_title: 'اليوم الوطني السعودي', price_coins: 120, accent: '#16A34A' },
  { code: 'AE', emoji: '🇦🇪', name_ar: 'الإمارات', national_month: 12, national_day: 2, national_title: 'اليوم الوطني الإماراتي', price_coins: 120, accent: '#DC2626' },
  { code: 'JO', emoji: '🇯🇴', name_ar: 'الأردن', national_month: 5, national_day: 25, national_title: 'عيد الاستقلال الأردني', price_coins: 120, accent: '#15803D' },
  { code: 'KW', emoji: '🇰🇼', name_ar: 'الكويت', national_month: 2, national_day: 25, national_title: 'اليوم الوطني الكويتي', price_coins: 120, accent: '#059669' },
  { code: 'QA', emoji: '🇶🇦', name_ar: 'قطر', national_month: 12, national_day: 18, national_title: 'اليوم الوطني القطري', price_coins: 120, accent: '#881337' },
  { code: 'BH', emoji: '🇧🇭', name_ar: 'البحرين', national_month: 12, national_day: 16, national_title: 'العيد الوطني البحريني', price_coins: 120, accent: '#E11D48' },
  { code: 'OM', emoji: '🇴🇲', name_ar: 'عُمان', national_month: 11, national_day: 18, national_title: 'العيد الوطني العُماني', price_coins: 120, accent: '#B91C1C' },
  { code: 'EG', emoji: '🇪🇬', name_ar: 'مصر', national_month: 7, national_day: 23, national_title: 'اليوم الوطني المصري', price_coins: 120, accent: '#D97706' },
  { code: 'PS', emoji: '🇵🇸', name_ar: 'فلسطين', national_month: 11, national_day: 15, national_title: 'يوم الاستقلال الفلسطيني', price_coins: 100, accent: '#16A34A' },
  { code: 'IQ', emoji: '🇮🇶', name_ar: 'العراق', national_month: 10, national_day: 3, national_title: 'اليوم الوطني العراقي', price_coins: 120, accent: '#DC2626' },
  { code: 'SY', emoji: '🇸🇾', name_ar: 'سوريا', national_month: 4, national_day: 17, national_title: 'عيد الجلاء السوري', price_coins: 120, accent: '#15803D' },
  { code: 'LB', emoji: '🇱🇧', name_ar: 'لبنان', national_month: 11, national_day: 22, national_title: 'عيد الاستقلال اللبناني', price_coins: 120, accent: '#DC2626' },
  { code: 'MA', emoji: '🇲🇦', name_ar: 'المغرب', national_month: 11, national_day: 18, national_title: 'عيد الاستقلال المغربي', price_coins: 120, accent: '#B91C1C' },
  { code: 'DZ', emoji: '🇩🇿', name_ar: 'الجزائر', national_month: 7, national_day: 5, national_title: 'عيد الاستقلال الجزائري', price_coins: 120, accent: '#16A34A' },
  { code: 'TN', emoji: '🇹🇳', name_ar: 'تونس', national_month: 3, national_day: 20, national_title: 'عيد الاستقلال التونسي', price_coins: 120, accent: '#E11D48' },
  { code: 'YE', emoji: '🇾🇪', name_ar: 'اليمن', national_month: 5, national_day: 22, national_title: 'يوم الوحدة اليمنية', price_coins: 120, accent: '#B91C1C' },
  { code: 'SD', emoji: '🇸🇩', name_ar: 'السودان', national_month: 1, national_day: 1, national_title: 'عيد الاستقلال السوداني', price_coins: 120, accent: '#15803D' },
  { code: 'LY', emoji: '🇱🇾', name_ar: 'ليبيا', national_month: 12, national_day: 24, national_title: 'عيد الاستقلال الليبي', price_coins: 120, accent: '#0D9488' },
];

export const SEASONAL_OCCASIONS: SeasonalOccasionItem[] = [
  {
    key: 'winter-nights',
    title_ar: 'ليالي الشتاء وشبّة النار',
    subtitle_ar: 'خصومات موسمية على إطارات الملف الشخصي وباقات الدخول',
    category: 'seasonal',
    icon: '❄️',
    flag_code: null,
    accent: '#0284C7',
    discount_percent: 20,
    start_month: 12,
    start_day: 1,
    end_month: 2,
    end_day: 20,
  },
  {
    key: 'new-year',
    title_ar: 'احتفالية العام الجديد',
    subtitle_ar: 'عروض بداية السنة على المعرفات المميزة والأفتارات الفخمة',
    category: 'seasonal',
    icon: '🎆',
    flag_code: null,
    accent: '#D97706',
    discount_percent: 25,
    start_month: 12,
    start_day: 26,
    end_month: 1,
    end_day: 7,
  },
  {
    key: 'gulf-december',
    title_ar: 'أعياد الخليج الوطنية (الإمارات · البحرين · قطر)',
    subtitle_ar: 'احصل على أعلام الإمارات والبحرين وقطر مجاناً بجانب اسمك طوال الاحتفالات',
    category: 'national',
    icon: '🏴',
    flag_code: 'QA',
    accent: '#881337',
    discount_percent: 30,
    start_month: 12,
    start_day: 1,
    end_month: 12,
    end_day: 22,
  },
  {
    key: 'ramadan-nights',
    title_ar: 'ليالي رمضان المبارك',
    subtitle_ar: 'مبارك عليكم الشهر — عروض رمضانية خاصة وشارات هلال مجانية',
    category: 'religious',
    icon: '🌙',
    flag_code: null,
    accent: '#CA8A04',
    discount_percent: 30,
    start_month: 2,
    start_day: 15,
    end_month: 3,
    end_day: 25,
  },
  {
    key: 'eid-fitr',
    title_ar: 'عيد الفطر السعيد',
    subtitle_ar: 'كل عام وأنتم بخير — خصومات العيد على الإطارات والهدايا',
    category: 'religious',
    icon: '✨',
    flag_code: null,
    accent: '#10B981',
    discount_percent: 35,
    start_month: 3,
    start_day: 18,
    end_month: 4,
    end_day: 5,
  },
  {
    key: 'eid-adha',
    title_ar: 'عيد الأضحى المبارك',
    subtitle_ar: 'أيام مباركة — عروض استثنائية على باقات الترقية والمعرفات',
    category: 'religious',
    icon: '🕌',
    flag_code: null,
    accent: '#059669',
    discount_percent: 35,
    start_month: 5,
    start_day: 24,
    end_month: 6,
    end_day: 12,
  },
  {
    key: 'saudi-national',
    title_ar: 'اليوم الوطني السعودي',
    subtitle_ar: 'علم المملكة مجاني بجانب الاسم مع خصومات وطنية خاصة',
    category: 'national',
    icon: '🇸🇦',
    flag_code: 'SA',
    accent: '#16A34A',
    discount_percent: 30,
    start_month: 9,
    start_day: 18,
    end_month: 9,
    end_day: 27,
  },
  {
    key: 'jordan-independence',
    title_ar: 'عيد الاستقلال الأردني',
    subtitle_ar: 'علم الأردن مجاني بجانب الاسم طوال أسبوع الاستقلال',
    category: 'national',
    icon: '🇯🇴',
    flag_code: 'JO',
    accent: '#15803D',
    discount_percent: 25,
    start_month: 5,
    start_day: 21,
    end_month: 5,
    end_day: 29,
  },
  {
    key: 'kuwait-national',
    title_ar: 'الأعياد الوطنية الكويتية',
    subtitle_ar: 'علم الكويت مجاني بجانب الاسم طوال الاحتفالات الوطنية',
    category: 'national',
    icon: '🇰🇼',
    flag_code: 'KW',
    accent: '#059669',
    discount_percent: 25,
    start_month: 2,
    start_day: 22,
    end_month: 3,
    end_day: 1,
  },
  {
    key: 'summer-vibes',
    title_ar: 'مهرجان ليالي الصيف',
    subtitle_ar: 'تخفيضات صيفية على الإطارات والأفتارات الفخمة',
    category: 'seasonal',
    icon: '☀️',
    flag_code: null,
    accent: '#EA580C',
    discount_percent: 20,
    start_month: 6,
    start_day: 15,
    end_month: 8,
    end_day: 31,
  },
];

const FLAG_MAP = new Map(COUNTRY_FLAGS.map((f) => [f.code, f]));

export function getFlagByCode(code: string | null | undefined): CountryFlagItem | null {
  if (!code) return null;
  return FLAG_MAP.get(code.trim().toUpperCase()) || null;
}

export function isDateInRange(month: number, day: number, sm: number, sd: number, em: number, ed: number): boolean {
  const cur = month * 100 + day;
  const start = sm * 100 + sd;
  const end = em * 100 + ed;
  if (start <= end) return cur >= start && cur <= end;
  // Wraps across year boundary (e.g. Dec 26 -> Jan 7)
  return cur >= start || cur <= end;
}

export function isFlagFreeToday(flag: CountryFlagItem, now = new Date()): boolean {
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  const target = new Date(Date.UTC(now.getUTCFullYear(), flag.national_month - 1, flag.national_day));
  const diffDays = Math.abs((Date.UTC(now.getUTCFullYear(), m - 1, d) - target.getTime()) / 86400000);
  // Free within +/- 10 days of the country's national day
  return diffDays <= 10 || diffDays >= 355;
}

export function getActiveSeasonalOccasions(now = new Date()): SeasonalOccasionItem[] {
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return SEASONAL_OCCASIONS.filter((o) => isDateInRange(m, d, o.start_month, o.start_day, o.end_month, o.end_day));
}
