export type SiteTemplateKey =
  | 'majlis-classic'
  | 'command-sidebar'
  | 'editorial-split'
  | 'floating-dock'
  | 'majlis-focus';

export type SiteLayoutMode =
  | 'classic-top'
  | 'sidebar-rail'
  | 'editorial-split'
  | 'floating-dock'
  | 'diwaniya-stream';

export interface SiteTemplateColorDef {
  key: string;
  name: string;
  bg: string;
  surface: string;
  surface2: string;
  accent: string;
  accentStrong: string;
  onAccent: string;
  text: string;
  muted: string;
  border: string;
}

export interface SiteTemplateDef {
  key: SiteTemplateKey;
  layoutMode: SiteLayoutMode;
  name: string;
  subtitle: string;
  layoutSummary: string;
  description: string;
  typographyLabel: string;
  previewStyle: {
    cardRadius: string;
    btnRadius: string;
    surfaceBlur: string;
    borderStyle: string;
    fontDisplay: string;
    canvasOverlay: string;
  };
  colors: readonly [
    SiteTemplateColorDef,
    SiteTemplateColorDef,
    SiteTemplateColorDef,
    SiteTemplateColorDef,
    SiteTemplateColorDef,
  ];
}

export const DEFAULT_SITE_TEMPLATE_KEY: SiteTemplateKey = 'majlis-classic';
export const DEFAULT_SITE_COLOR_KEY = 'desert-gold';

export const SITE_TEMPLATES: readonly [
  SiteTemplateDef,
  SiteTemplateDef,
  SiteTemplateDef,
  SiteTemplateDef,
  SiteTemplateDef,
] = [
  {
    key: 'majlis-classic',
    layoutMode: 'classic-top',
    name: 'قالب المجلس الكلاسيكي',
    subtitle: 'شريط علوي + عرض بانورامي',
    layoutSummary: 'رأس علوي أفقي · واجهة بانورامية كاملة · غرف ثلاثية الأعمدة · دردشة كلاسيكية',
    description: 'الهيكل التراثي الأصيل: شريط ملاحة علوي ثابت، بانر رئيسي عريض، شبكة غرف من 3 أعمدة، وشريط متصلين يسار الدردشة.',
    typographyLabel: 'أميري + القاهرة',
    previewStyle: {
      cardRadius: '1rem',
      btnRadius: '0.75rem',
      surfaceBlur: '12px',
      borderStyle: 'شريط علوي تقليدي',
      fontDisplay: "'Amiri', 'Cairo', serif",
      canvasOverlay: 'radial-gradient(circle at 50% 0%, rgba(229,184,75,0.08), transparent 55%)',
    },
    colors: [
      {
        key: 'desert-gold',
        name: 'ذهب البادية',
        bg: '#080B12',
        surface: '#101522',
        surface2: '#171F33',
        accent: '#E5B84B',
        accentStrong: '#F5CA5C',
        onAccent: '#080B12',
        text: '#F8FAFC',
        muted: '#CBD5E1',
        border: 'rgba(229, 184, 75, 0.26)',
      },
      {
        key: 'copper-ember',
        name: 'جمر النحاس',
        bg: '#120B08',
        surface: '#1D120D',
        surface2: '#2A1A13',
        accent: '#FB923C',
        accentStrong: '#FDBA74',
        onAccent: '#140904',
        text: '#FFF7ED',
        muted: '#FED7AA',
        border: 'rgba(251, 146, 60, 0.28)',
      },
      {
        key: 'oasis-jade',
        name: 'زمرد الواحة',
        bg: '#041310',
        surface: '#09211C',
        surface2: '#103029',
        accent: '#34D399',
        accentStrong: '#6EE7B7',
        onAccent: '#041510',
        text: '#ECFDF5',
        muted: '#A7F3D0',
        border: 'rgba(52, 211, 153, 0.28)',
      },
      {
        key: 'pearl-amber',
        name: 'عنبر اللؤلؤ',
        bg: '#0F0D0A',
        surface: '#1A1611',
        surface2: '#262018',
        accent: '#FBBF24',
        accentStrong: '#FDE047',
        onAccent: '#110D07',
        text: '#FEFCE8',
        muted: '#E5D8BF',
        border: 'rgba(251, 191, 36, 0.28)',
      },
      {
        key: 'crimson-tent',
        name: 'قرمزي الخيمة',
        bg: '#13080C',
        surface: '#200E15',
        surface2: '#2E141F',
        accent: '#FB7185',
        accentStrong: '#FDA4AF',
        onAccent: '#16070B',
        text: '#FFF1F2',
        muted: '#FECDD3',
        border: 'rgba(251, 113, 133, 0.28)',
      },
    ],
  },
  {
    key: 'command-sidebar',
    layoutMode: 'sidebar-rail',
    name: 'قالب اللوحة الجانبية',
    subtitle: 'قائمة جانبية ثابتة + 3 أعمدة للدردشة',
    layoutSummary: 'قائمة جانبية دائمة يميناً · رئيسية منقسمة · غرف بفلتر جانبي · دردشة من 3 أجزاء',
    description: 'تخطيط تطبيقات سطح المكتب الاحترافية: شريط تنقل جانبي دائم على اليمين، قائمة غرف سريعة داخل الدردشة، وفئات عمودية.',
    typographyLabel: 'IBM عربي + القاهرة',
    previewStyle: {
      cardRadius: '0.65rem',
      btnRadius: '0.5rem',
      surfaceBlur: '6px',
      borderStyle: 'قائمة جانبية + 3 أعمدة',
      fontDisplay: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
      canvasOverlay: 'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, transparent 24%)',
    },
    colors: [
      {
        key: 'graphite-cyan',
        name: 'جرافيت وسماوي',
        bg: '#060D14',
        surface: '#0D1824',
        surface2: '#152538',
        accent: '#22D3EE',
        accentStrong: '#67E8F9',
        onAccent: '#05131B',
        text: '#F0F9FF',
        muted: '#BAE6FD',
        border: 'rgba(34, 211, 238, 0.28)',
      },
      {
        key: 'obsidian-gold',
        name: 'أوبسيديان وذهب',
        bg: '#0A0A0D',
        surface: '#14141A',
        surface2: '#1E1E28',
        accent: '#EAB308',
        accentStrong: '#FACC15',
        onAccent: '#0A0A0D',
        text: '#FAFAFA',
        muted: '#D4D4D8',
        border: 'rgba(234, 179, 8, 0.26)',
      },
      {
        key: 'cobalt-steel',
        name: 'فولاذ وكوبالت',
        bg: '#070B17',
        surface: '#0F172E',
        surface2: '#182447',
        accent: '#60A5FA',
        accentStrong: '#93C5FD',
        onAccent: '#060B18',
        text: '#EFF6FF',
        muted: '#BFDBFE',
        border: 'rgba(96, 165, 250, 0.28)',
      },
      {
        key: 'emerald-terminal',
        name: 'زمرد تقني',
        bg: '#05100C',
        surface: '#0B1E17',
        surface2: '#122E24',
        accent: '#4ADE80',
        accentStrong: '#86EFAC',
        onAccent: '#04120A',
        text: '#F0FDF4',
        muted: '#BBF7D0',
        border: 'rgba(74, 222, 128, 0.26)',
      },
      {
        key: 'amethyst-pro',
        name: 'جمشت احترافي',
        bg: '#0C0817',
        surface: '#160F29',
        surface2: '#221740',
        accent: '#C084FC',
        accentStrong: '#D8B4FE',
        onAccent: '#0C0617',
        text: '#FAF5FF',
        muted: '#E9D5FF',
        border: 'rgba(192, 132, 252, 0.28)',
      },
    ],
  },
  {
    key: 'editorial-split',
    layoutMode: 'editorial-split',
    name: 'قالب المجلة المنقسمة',
    subtitle: 'ترويسة وسطية + تقسيم 50/50 + صفوف عريضة',
    layoutSummary: 'ترويسة ملكية بصفين · واجهة منقسمة 50/50 مع شبكة بنتو · غرف أفقية · متصلين يمين الدردشة',
    description: 'تصميم صحفي فاخر: شعار متوسط وشريط روابط مزدوج، شاشة رئيسية مقسمة نصفين، بطاقات غرف أفقية عريضة، وقائمة متصلين يمين الدردشة.',
    typographyLabel: 'أميري الفاخر + تجوّل',
    previewStyle: {
      cardRadius: '0.4rem',
      btnRadius: '0.3rem',
      surfaceBlur: '10px',
      borderStyle: 'ترويسة مجلة + صفوف أفقية',
      fontDisplay: "'Amiri', 'Cairo', serif",
      canvasOverlay: 'repeating-linear-gradient(135deg, transparent 0px, transparent 34px, rgba(255,255,255,0.014) 34px, rgba(255,255,255,0.014) 35px)',
    },
    colors: [
      {
        key: 'ivory-noir',
        name: 'حبر وذهب كلاسيكي',
        bg: '#0B0A08',
        surface: '#15130F',
        surface2: '#211D16',
        accent: '#FACC15',
        accentStrong: '#FDE047',
        onAccent: '#0B0A08',
        text: '#FEFCE8',
        muted: '#E7E0C9',
        border: 'rgba(250, 204, 21, 0.28)',
      },
      {
        key: 'burgundy-velvet',
        name: 'مخمل عنابي',
        bg: '#14070B',
        surface: '#220C14',
        surface2: '#32121D',
        accent: '#FB7185',
        accentStrong: '#FDA4AF',
        onAccent: '#14070B',
        text: '#FFF1F2',
        muted: '#FECDD3',
        border: 'rgba(251, 113, 133, 0.3)',
      },
      {
        key: 'royal-sapphire',
        name: 'ياقوت ملكي',
        bg: '#050B1A',
        surface: '#0B1633',
        surface2: '#13234D',
        accent: '#38BDF8',
        accentStrong: '#7DD3FC',
        onAccent: '#051020',
        text: '#F0F9FF',
        muted: '#BAE6FD',
        border: 'rgba(56, 189, 248, 0.3)',
      },
      {
        key: 'bronze-espresso',
        name: 'إسبريسو وبرونز',
        bg: '#100B08',
        surface: '#1C130E',
        surface2: '#291C14',
        accent: '#F97316',
        accentStrong: '#FB923C',
        onAccent: '#120A04',
        text: '#FFF7ED',
        muted: '#E8CFB8',
        border: 'rgba(249, 115, 22, 0.28)',
      },
      {
        key: 'forest-sage',
        name: 'غابة ومريمية',
        bg: '#06110B',
        surface: '#0D2016',
        surface2: '#143021',
        accent: '#2DD4BF',
        accentStrong: '#5EEAD4',
        onAccent: '#041411',
        text: '#F0FDFA',
        muted: '#99F6E4',
        border: 'rgba(45, 212, 191, 0.28)',
      },
    ],
  },
  {
    key: 'floating-dock',
    layoutMode: 'floating-dock',
    name: 'قالب المنصة العائمة',
    subtitle: 'شريط عائم + منصة سفلية + فسيفساء 4 أعمدة',
    layoutSummary: 'هيدر عائم + رصيف تنقل سفلي · رئيسية بإطار وسطي · غرف رباعية الأعمدة · دردشة بألواح منفصلة',
    description: 'هيكل عصري تفاعلي: شريط علوي عائم، شريط وصول سريع سفلي على الحاسوب، رئيسية بإطار سينمائي متمركز، وغرف بـ4 أعمدة.',
    typographyLabel: 'تجوّل + القاهرة',
    previewStyle: {
      cardRadius: '1.5rem',
      btnRadius: '1rem',
      surfaceBlur: '22px',
      borderStyle: 'شريط عائم + زجاج بلوري',
      fontDisplay: "'Tajawal', 'Cairo', sans-serif",
      canvasOverlay: 'radial-gradient(circle at 86% 10%, rgba(56,189,248,0.12), transparent 44%), radial-gradient(circle at 12% 85%, rgba(192,132,252,0.09), transparent 46%)',
    },
    colors: [
      {
        key: 'aurora-violet',
        name: 'شفق بنفسجي',
        bg: '#08091A',
        surface: '#111330',
        surface2: '#191D47',
        accent: '#A5B4FC',
        accentStrong: '#C7D2FE',
        onAccent: '#07091A',
        text: '#EEF2FF',
        muted: '#C7D2FE',
        border: 'rgba(165, 180, 252, 0.3)',
      },
      {
        key: 'glacier-teal',
        name: 'جليد فيروزي',
        bg: '#051217',
        surface: '#0A2029',
        surface2: '#11303D',
        accent: '#2DD4BF',
        accentStrong: '#5EEAD4',
        onAccent: '#041412',
        text: '#F0FDFA',
        muted: '#99F6E4',
        border: 'rgba(45, 212, 191, 0.28)',
      },
      {
        key: 'midnight-rose',
        name: 'وردي ليلي',
        bg: '#150812',
        surface: '#240F1F',
        surface2: '#35162E',
        accent: '#F472B6',
        accentStrong: '#F9A8D4',
        onAccent: '#150712',
        text: '#FDF2F8',
        muted: '#FBCFE8',
        border: 'rgba(244, 114, 182, 0.28)',
      },
      {
        key: 'solar-amber',
        name: 'شمس العنبر',
        bg: '#110C07',
        surface: '#1D150C',
        surface2: '#2B1F12',
        accent: '#F59E0B',
        accentStrong: '#FBBF24',
        onAccent: '#110B05',
        text: '#FFFBEB',
        muted: '#FDE68A',
        border: 'rgba(245, 158, 11, 0.28)',
      },
      {
        key: 'starlight-blue',
        name: 'ضوء النجوم',
        bg: '#080E18',
        surface: '#101B2E',
        surface2: '#182842',
        accent: '#93C5FD',
        accentStrong: '#BFDBFE',
        onAccent: '#070D18',
        text: '#F8FAFC',
        muted: '#CBD5E1',
        border: 'rgba(147, 197, 253, 0.28)',
      },
    ],
  },
  {
    key: 'majlis-focus',
    layoutMode: 'diwaniya-stream',
    name: 'قالب الديوانية المباشرة',
    subtitle: 'بوابة فورية + شبكة متصلين ثنائية',
    layoutSummary: 'هيدر هندسي مسطح · بوابة سريعة فوق الطية · تبويبات خطية للغرف · قائمة متصلين بعمودين',
    description: 'تخطيط عملي سريع الوصول: يعرض الأقسام والمساحة الإعلانية بجانب العرض الرئيسي فوراً، مع غرف بعمودين عريضين وعمود متصلين مضاعف.',
    typographyLabel: 'القاهرة + IBM عربي',
    previewStyle: {
      cardRadius: '0.35rem',
      btnRadius: '0.25rem',
      surfaceBlur: '0px',
      borderStyle: 'هندسي مسطح وسريع',
      fontDisplay: "'Cairo', sans-serif",
      canvasOverlay: 'none',
    },
    colors: [
      {
        key: 'sandstone-charcoal',
        name: 'فحم وحجر رملي',
        bg: '#0C0B0A',
        surface: '#161412',
        surface2: '#211E1A',
        accent: '#E5B84B',
        accentStrong: '#F5CA5C',
        onAccent: '#0C0B0A',
        text: '#FAF8F5',
        muted: '#D6CFC2',
        border: 'rgba(229, 184, 75, 0.25)',
      },
      {
        key: 'deep-emerald',
        name: 'زمرد عميق',
        bg: '#060F0D',
        surface: '#0D1C18',
        surface2: '#152B25',
        accent: '#14B8A6',
        accentStrong: '#2DD4BF',
        onAccent: '#051210',
        text: '#F0FDFA',
        muted: '#B5E3DC',
        border: 'rgba(20, 184, 166, 0.26)',
      },
      {
        key: 'slate-orange',
        name: 'رمادي وبرتقالي',
        bg: '#0B0D10',
        surface: '#14181F',
        surface2: '#1E242E',
        accent: '#FB923C',
        accentStrong: '#FDBA74',
        onAccent: '#0E0A06',
        text: '#F8FAFC',
        muted: '#CBD5E1',
        border: 'rgba(251, 146, 60, 0.26)',
      },
      {
        key: 'navy-gold',
        name: 'كحلي وذهب',
        bg: '#060B17',
        surface: '#0E172E',
        surface2: '#162345',
        accent: '#FDE047',
        accentStrong: '#FEF08A',
        onAccent: '#060B17',
        text: '#F8FAFC',
        muted: '#CBD5E1',
        border: 'rgba(253, 224, 71, 0.26)',
      },
      {
        key: 'obsidian-mint',
        name: 'أوبسيديان ونعناع',
        bg: '#080B09',
        surface: '#111713',
        surface2: '#1A241D',
        accent: '#A3E635',
        accentStrong: '#BEF264',
        onAccent: '#080D05',
        text: '#F7FEE7',
        muted: '#D9F99D',
        border: 'rgba(163, 230, 53, 0.25)',
      },
    ],
  },
];

export function resolveSiteTheme(templateKey?: string | null, colorKey?: string | null): {
  template: SiteTemplateDef;
  color: SiteTemplateColorDef;
} {
  const tpl = SITE_TEMPLATES.find((t) => t.key === templateKey) || SITE_TEMPLATES[0];
  const color = tpl.colors.find((c) => c.key === colorKey) || tpl.colors[0];
  return { template: tpl, color };
}

export function isValidSiteThemePair(templateKey: unknown, colorKey: unknown): boolean {
  if (typeof templateKey !== 'string' || typeof colorKey !== 'string') return false;
  const tpl = SITE_TEMPLATES.find((t) => t.key === templateKey);
  if (!tpl) return false;
  return tpl.colors.some((c) => c.key === colorKey);
}
