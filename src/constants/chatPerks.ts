export interface ChatPerkDef {
  key: string;
  name: string;
  description: string;
  icon: string;
  badgeText: string;
  color: string;
}

export const CHAT_PERKS_CATALOG: ChatPerkDef[] = [
  {
    key: 'welcome_highlight',
    name: 'تمييز الترحيب بالخيمة',
    description: 'شارة ترحيب دافئة تبرز حضورك مع كل رسالة في الدردشة العامة والخاصة.',
    icon: '⛺',
    badgeText: 'ضيف الخيمة',
    color: '#D97706',
  },
  {
    key: 'golden_name_glow',
    name: 'توهج الاسم الذهبي',
    description: 'هالة ذهبية أنيقة حول اسمك داخل المحادثات تزيد من تميزك بين الأعضاء.',
    icon: '✨',
    badgeText: 'اسم متوهج',
    color: '#D4AF37',
  },
  {
    key: 'custom_chat_flair',
    name: 'وسام كرم خيمتنا',
    description: 'شارة فخرية تظهر بجانب اسمك داخل فقاعات الدردشة العامة والخاصة.',
    icon: '🏅',
    badgeText: 'كرم خيمتنا',
    color: '#B45309',
  },
  {
    key: 'vip_bubble_sheen',
    name: 'بريق الفقاعة المخملية',
    description: 'إطار مخملي ذهبي ناعم حول صندوق رسائلك يمنحها مظهراً احترافياً.',
    icon: '💫',
    badgeText: 'فقاعة VIP',
    color: '#9333EA',
  },
  {
    key: 'priority_whisper',
    name: 'أولوية الرسائل الخاصة',
    description: 'شارة أولوية واضحة وتنبيه أنيق لمراسلاتك في صندوق الرسائل الخاصة.',
    icon: '📩',
    badgeText: 'خاص مميز',
    color: '#0284C7',
  },
  {
    key: 'royal_mention_ping',
    name: 'نداء المنشن الملكي',
    description: 'إبراز خاص لنداءاتك وإشاراتك (@) في المجالس العامة.',
    icon: '📣',
    badgeText: 'منشن ملكي',
    color: '#E11D48',
  },
  {
    key: 'crown_chat_emblem',
    name: 'تاج السلاطين بالدردشة',
    description: 'تاج ذهبي مميز يزين اسمك في جميع الغرف وصناديق الرسائل.',
    icon: '👑',
    badgeText: 'سلطان المجلس',
    color: '#CA8A04',
  },
  {
    key: 'royal_entry_aura',
    name: 'هالة دخول الملوك',
    description: 'بريق ترحيبي إضافي يعزز إعلان دخولك للمجالس.',
    icon: '🔥',
    badgeText: 'دخول ملكي',
    color: '#EA580C',
  },
  {
    key: 'double_xp_aura',
    name: 'تعزيز حضور (+20% XP)',
    description: 'شارة نشاط متقدم تمنحك 20% نقاط خبرة إضافية عند إرسال الرسائل.',
    icon: '⚡',
    badgeText: 'تعزيز +20% XP',
    color: '#059669',
  },
];

export const CHAT_PERKS_MAP: Record<string, ChatPerkDef> = Object.fromEntries(
  CHAT_PERKS_CATALOG.map((p) => [p.key, p])
);

export function getChatPerkMeta(key: string): ChatPerkDef | undefined {
  return CHAT_PERKS_MAP[key];
}

export function parsePerksJson(json?: string | null): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
