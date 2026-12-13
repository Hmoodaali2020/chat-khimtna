export const FLAG_EMOJI_MAP: Record<string, { emoji: string; name: string }> = {
  SA: { emoji: '🇸🇦', name: 'السعودية' },
  AE: { emoji: '🇦🇪', name: 'الإمارات' },
  JO: { emoji: '🇯🇴', name: 'الأردن' },
  KW: { emoji: '🇰🇼', name: 'الكويت' },
  QA: { emoji: '🇶🇦', name: 'قطر' },
  BH: { emoji: '🇧🇭', name: 'البحرين' },
  OM: { emoji: '🇴🇲', name: 'عُمان' },
  EG: { emoji: '🇪🇬', name: 'مصر' },
  PS: { emoji: '🇵🇸', name: 'فلسطين' },
  IQ: { emoji: '🇮🇶', name: 'العراق' },
  SY: { emoji: '🇸🇾', name: 'سوريا' },
  LB: { emoji: '🇱🇧', name: 'لبنان' },
  MA: { emoji: '🇲🇦', name: 'المغرب' },
  DZ: { emoji: '🇩🇿', name: 'الجزائر' },
  TN: { emoji: '🇹🇳', name: 'تونس' },
  YE: { emoji: '🇾🇪', name: 'اليمن' },
  SD: { emoji: '🇸🇩', name: 'السودان' },
  LY: { emoji: '🇱🇾', name: 'ليبيا' },
};

export function getFlagMeta(code?: string | null): { emoji: string; name: string } | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  return FLAG_EMOJI_MAP[upper] || null;
}

export function getModFlairClass(style?: string | null): string {
  switch (style) {
    case 'gold':
      return 'mod-flair-gold';
    case 'ruby':
      return 'mod-flair-ruby';
    case 'emerald':
      return 'mod-flair-emerald';
    case 'sapphire':
      return 'mod-flair-sapphire';
    case 'amethyst':
      return 'mod-flair-amethyst';
    case 'obsidian':
      return 'mod-flair-obsidian';
    default:
      return '';
  }
}
