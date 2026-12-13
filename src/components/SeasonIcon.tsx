import React from 'react';
import {
  CalendarHeart,
  Crown,
  Flag,
  Flame,
  Flower2,
  Gem,
  Gift,
  GraduationCap,
  Heart,
  Leaf,
  MoonStar,
  PartyPopper,
  Percent,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Tent,
  Trees,
  Users,
} from 'lucide-react';

export type SeasonCategoryKey = 'seasons' | 'islamic' | 'global' | 'national';

export const SEASON_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'snowflake', label: 'ثلج (شتاء)' },
  { value: 'sun', label: 'شمس (صيف)' },
  { value: 'flower', label: 'زهرة (ربيع)' },
  { value: 'leaf', label: 'ورقة (خريف)' },
  { value: 'moon', label: 'هلال ونجوم (رمضان)' },
  { value: 'sparkles', label: 'بريق (احتفال)' },
  { value: 'crown', label: 'تاج (ملكي)' },
  { value: 'star', label: 'نجمة (مميز)' },
  { value: 'flame', label: 'شعلة (شتوي/خريف)' },
  { value: 'trees', label: 'شجرة (كريسماس)' },
  { value: 'party', label: 'احتفال (رأس السنة)' },
  { value: 'heart', label: 'قلب (حب/أم)' },
  { value: 'users', label: 'أصدقاء (صداقة)' },
  { value: 'flag', label: 'علم (يوم وطني)' },
  { value: 'tent', label: 'خيمة (تراث وبادية)' },
  { value: 'graduation', label: 'تخرج (نجاح)' },
  { value: 'percent', label: 'خصم (تخفيضات)' },
  { value: 'gift', label: 'هدية (مناسبة)' },
  { value: 'calendar', label: 'تقويم (موسم)' },
  { value: 'gem', label: 'جوهرة (فاخر)' },
];

export const SEASON_CATEGORY_META: Record<
  SeasonCategoryKey,
  {
    key: SeasonCategoryKey;
    label: string;
    shortLabel: string;
    subtitle: string;
    accent: string;
    iconName: string;
  }
> = {
  seasons: {
    key: 'seasons',
    label: 'الفصول الأربعة',
    shortLabel: 'الفصول الأربعة',
    subtitle: 'باقات الشتاء والصيف والربيع والخريف بألوانها الخاصة',
    accent: '#38BDF8',
    iconName: 'snowflake',
  },
  islamic: {
    key: 'islamic',
    label: 'المناسبات الإسلامية',
    shortLabel: 'الإسلامية',
    subtitle: 'رمضان، عيد الفطر، عيد الأضحى، رأس السنة الهجرية، المولد، والعشر الأواخر',
    accent: '#10B981',
    iconName: 'moon',
  },
  global: {
    key: 'global',
    label: 'المناسبات العالمية والاحتفالية',
    shortLabel: 'العالمية',
    subtitle: 'الكريسماس، رأس السنة، يوم الحب، يوم الأم، يوم الصداقة، والهالوين',
    accent: '#F43F5E',
    iconName: 'party',
  },
  national: {
    key: 'national',
    label: 'الوطنية والتراث والعروض',
    shortLabel: 'الوطنية والتراث',
    subtitle: 'الأيام الوطنية العربية، التراث والبادية، التخرج، وتخفيضات المواسم',
    accent: '#F59E0B',
    iconName: 'tent',
  },
};

export function SeasonIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  switch ((name || 'sparkles').toLowerCase()) {
    case 'snowflake':
      return <Snowflake className={className} style={style} />;
    case 'sun':
      return <Sun className={className} style={style} />;
    case 'flower':
      return <Flower2 className={className} style={style} />;
    case 'leaf':
      return <Leaf className={className} style={style} />;
    case 'moon':
      return <MoonStar className={className} style={style} />;
    case 'crown':
      return <Crown className={className} style={style} />;
    case 'star':
      return <Star className={className} style={style} />;
    case 'flame':
      return <Flame className={className} style={style} />;
    case 'trees':
      return <Trees className={className} style={style} />;
    case 'party':
      return <PartyPopper className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'users':
      return <Users className={className} style={style} />;
    case 'flag':
      return <Flag className={className} style={style} />;
    case 'tent':
      return <Tent className={className} style={style} />;
    case 'graduation':
      return <GraduationCap className={className} style={style} />;
    case 'percent':
      return <Percent className={className} style={style} />;
    case 'gift':
      return <Gift className={className} style={style} />;
    case 'calendar':
      return <CalendarHeart className={className} style={style} />;
    case 'gem':
      return <Gem className={className} style={style} />;
    case 'sparkles':
    default:
      return <Sparkles className={className} style={style} />;
  }
}
