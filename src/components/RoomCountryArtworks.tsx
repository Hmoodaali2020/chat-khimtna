import React from 'react';
import {
  Compass,
  Crown,
  Flame,
  Globe2,
  HeartHandshake,
  LayoutGrid,
  MessageCircleHeart,
  MoonStar,
  Trophy,
} from 'lucide-react';
import saudiBgImg from '../assets/images/room_bg_saudi_1797063625337.jpg';
import uaeBgImg from '../assets/images/room_bg_uae_1797063623904.jpg';
import egyptBgImg from '../assets/images/room_bg_egypt_1797063624651.jpg';
import kuwaitBgImg from '../assets/images/room_bg_kuwait_1797063624924.jpg';
import jordanBgImg from '../assets/images/room_bg_jordan_1797063624992.jpg';
import moroccoBgImg from '../assets/images/room_bg_morocco_1797063627099.jpg';
import type { RoomItem } from '../types/kheimtna';

export interface RoomCategoryStyle {
  key: string;
  label: string;
  accent: string;
  activeBg: string;
  activeText: string;
  inactiveBorder: string;
  inactiveText: string;
  badgeBg: string;
  icon: React.ReactNode;
}

export const ROOM_CATEGORY_STYLES: RoomCategoryStyle[] = [
  {
    key: 'الكل',
    label: 'جميع الغرف',
    accent: '#D4AF37',
    activeBg: 'bg-gradient-to-l from-[#D4AF37] to-[#B8860B] border-[#FDE047]/60 shadow-[0_6px_18px_rgba(212,175,55,0.3)]',
    activeText: 'text-[#0B0907]',
    inactiveBorder: 'border-[#D4AF37]/25 hover:border-[#D4AF37]/60',
    inactiveText: 'text-[#E9D8B8]',
    badgeBg: 'bg-[#D4AF37]/15 text-[#FDE047] border-[#D4AF37]/35',
    icon: <LayoutGrid className="w-3.5 h-3.5" />,
  },
  {
    key: 'الدول العربية',
    label: 'الدول العربية',
    accent: '#10B981',
    activeBg: 'bg-gradient-to-l from-emerald-500 to-teal-600 border-emerald-300/60 shadow-[0_6px_18px_rgba(16,185,129,0.3)]',
    activeText: 'text-[#061812]',
    inactiveBorder: 'border-emerald-500/30 hover:border-emerald-400/70 bg-emerald-950/25',
    inactiveText: 'text-emerald-200',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    icon: <Globe2 className="w-3.5 h-3.5" />,
  },
  {
    key: 'السوالف العامة',
    label: 'السوالف العامة',
    accent: '#F59E0B',
    activeBg: 'bg-gradient-to-l from-amber-400 to-orange-500 border-amber-200/60 shadow-[0_6px_18px_rgba(245,158,11,0.3)]',
    activeText: 'text-[#120A02]',
    inactiveBorder: 'border-amber-500/30 hover:border-amber-400/70 bg-amber-950/25',
    inactiveText: 'text-amber-200',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
    icon: <MessageCircleHeart className="w-3.5 h-3.5" />,
  },
  {
    key: 'مجالس البر',
    label: 'مجالس البر',
    accent: '#EA580C',
    activeBg: 'bg-gradient-to-l from-orange-500 to-red-600 border-orange-300/60 shadow-[0_6px_18px_rgba(234,88,12,0.3)]',
    activeText: 'text-white',
    inactiveBorder: 'border-orange-500/30 hover:border-orange-400/70 bg-orange-950/25',
    inactiveText: 'text-orange-200',
    badgeBg: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
    icon: <Flame className="w-3.5 h-3.5" />,
  },
  {
    key: 'المجالس الهادئة',
    label: 'المجالس الهادئة',
    accent: '#38BDF8',
    activeBg: 'bg-gradient-to-l from-sky-400 to-indigo-500 border-sky-200/60 shadow-[0_6px_18px_rgba(56,189,248,0.3)]',
    activeText: 'text-[#051420]',
    inactiveBorder: 'border-sky-500/30 hover:border-sky-400/70 bg-sky-950/25',
    inactiveText: 'text-sky-200',
    badgeBg: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    icon: <MoonStar className="w-3.5 h-3.5" />,
  },
  {
    key: 'مجالس الأصدقاء',
    label: 'مجالس الأصدقاء',
    accent: '#F43F5E',
    activeBg: 'bg-gradient-to-l from-rose-500 to-pink-600 border-rose-300/60 shadow-[0_6px_18px_rgba(244,63,94,0.3)]',
    activeText: 'text-white',
    inactiveBorder: 'border-rose-500/30 hover:border-rose-400/70 bg-rose-950/25',
    inactiveText: 'text-rose-200',
    badgeBg: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
    icon: <HeartHandshake className="w-3.5 h-3.5" />,
  },
  {
    key: 'المسابقات',
    label: 'المسابقات',
    accent: '#A855F7',
    activeBg: 'bg-gradient-to-l from-purple-500 to-fuchsia-600 border-purple-300/60 shadow-[0_6px_18px_rgba(168,85,247,0.32)]',
    activeText: 'text-white',
    inactiveBorder: 'border-purple-500/30 hover:border-purple-400/70 bg-purple-950/25',
    inactiveText: 'text-purple-200',
    badgeBg: 'bg-purple-500/15 text-purple-300 border-purple-400/35',
    icon: <Trophy className="w-3.5 h-3.5" />,
  },
  {
    key: 'المجالس الخاصة',
    label: 'المجالس الخاصة',
    accent: '#FACC15',
    activeBg: 'bg-gradient-to-l from-yellow-400 via-amber-400 to-yellow-500 border-yellow-200/70 shadow-[0_6px_18px_rgba(250,204,21,0.3)]',
    activeText: 'text-[#120D02]',
    inactiveBorder: 'border-yellow-500/30 hover:border-yellow-400/70 bg-yellow-950/20',
    inactiveText: 'text-yellow-200',
    badgeBg: 'bg-yellow-500/15 text-yellow-200 border-yellow-400/35',
    icon: <Crown className="w-3.5 h-3.5" />,
  },
];

export function getRoomCategoryStyle(category?: string): RoomCategoryStyle {
  return (
    ROOM_CATEGORY_STYLES.find((c) => c.key === category) || {
      key: category || 'أخرى',
      label: category || 'مجلس',
      accent: '#D4AF37',
      activeBg: 'bg-[#D4AF37]',
      activeText: 'text-[#0B0907]',
      inactiveBorder: 'border-[#D4AF37]/25',
      inactiveText: 'text-[#D9C3A3]',
      badgeBg: 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30',
      icon: <Compass className="w-3.5 h-3.5" />,
    }
  );
}

export interface RoomBackgroundPreset {
  key: string;
  label: string;
  flag: string;
  imageSrc?: string;
  skyFrom: string;
  skyVia: string;
  skyTo: string;
  accent: string;
  landmark: 'img' | 'doha' | 'bahrain' | 'oman' | 'yemen' | 'iraq' | 'palestine' | 'lebanon' | 'syria' | 'sudan' | 'libya' | 'tunisia' | 'algeria' | 'mauritania' | 'coast' | 'tent' | 'camp' | 'lantern' | 'sunset' | 'mountains';
}

export const ROOM_BACKGROUND_PRESETS: RoomBackgroundPreset[] = [
  { key: 'sa', label: 'المملكة العربية السعودية — الدرعية', flag: '🇸🇦', imageSrc: saudiBgImg, skyFrom: '#071B12', skyVia: '#123824', skyTo: '#241B0D', accent: '#10B981', landmark: 'img' },
  { key: 'ae', label: 'الإمارات العربية المتحدة — الخليج', flag: '🇦🇪', imageSrc: uaeBgImg, skyFrom: '#1C1018', skyVia: '#3F2117', skyTo: '#16110E', accent: '#F59E0B', landmark: 'img' },
  { key: 'eg', label: 'مصر — النيل والأهرامات', flag: '🇪🇬', imageSrc: egyptBgImg, skyFrom: '#1B1126', skyVia: '#4C241E', skyTo: '#140F17', accent: '#F59E0B', landmark: 'img' },
  { key: 'kw', label: 'الكويت — أبراج الكويت', flag: '🇰🇼', imageSrc: kuwaitBgImg, skyFrom: '#071324', skyVia: '#0E2D45', skyTo: '#121821', accent: '#38BDF8', landmark: 'img' },
  { key: 'jo', label: 'الأردن — البتراء الوردية', flag: '🇯🇴', imageSrc: jordanBgImg, skyFrom: '#1D0E10', skyVia: '#4B2218', skyTo: '#180E0C', accent: '#FB923C', landmark: 'img' },
  { key: 'ma', label: 'المغرب — مراكش والأطلس', flag: '🇲🇦', imageSrc: moroccoBgImg, skyFrom: '#1B0B14', skyVia: '#3A1922', skyTo: '#110D14', accent: '#F43F5E', landmark: 'img' },
  { key: 'qa', label: 'قطر — الدوحة ومتحف الفن الإسلامي', flag: '🇶🇦', skyFrom: '#1B0815', skyVia: '#4B122B', skyTo: '#140D13', accent: '#FB7185', landmark: 'doha' },
  { key: 'bh', label: 'البحرين — اللؤلؤة والخليج', flag: '🇧🇭', skyFrom: '#1F0A14', skyVia: '#521528', skyTo: '#131018', accent: '#E11D48', landmark: 'bahrain' },
  { key: 'om', label: 'سلطنة عُمان — القلاع والجبال', flag: '🇴🇲', skyFrom: '#0B1F16', skyVia: '#1F4A33', skyTo: '#19140E', accent: '#22C55E', landmark: 'oman' },
  { key: 'ye', label: 'اليمن — شبام وحضارة سبأ', flag: '🇾🇪', skyFrom: '#200D0D', skyVia: '#562119', skyTo: '#1B110B', accent: '#EF4444', landmark: 'yemen' },
  { key: 'iq', label: 'العراق — بغداد والملوية', flag: '🇮🇶', skyFrom: '#19150A', skyVia: '#443211', skyTo: '#13100B', accent: '#EAB308', landmark: 'iraq' },
  { key: 'ps', label: 'فلسطين — القدس والزيتون', flag: '🇵🇸', skyFrom: '#0A1C12', skyVia: '#183C26', skyTo: '#16140D', accent: '#10B981', landmark: 'palestine' },
  { key: 'lb', label: 'لبنان — الأرز والجبال', flag: '🇱🇧', skyFrom: '#0B1826', skyVia: '#1C3F37', skyTo: '#141218', accent: '#34D399', landmark: 'lebanon' },
  { key: 'sy', label: 'سوريا — الياسمين والجامع الأموي', flag: '🇸🇾', skyFrom: '#091B18', skyVia: '#1A453B', skyTo: '#14120E', accent: '#34D399', landmark: 'syria' },
  { key: 'sd', label: 'السودان — ملتقى النيلين', flag: '🇸🇩', skyFrom: '#0A1922', skyVia: '#19474A', skyTo: '#18130D', accent: '#14B8A6', landmark: 'sudan' },
  { key: 'ly', label: 'ليبيا — الساحل والواحة', flag: '🇱🇾', skyFrom: '#0A1C19', skyVia: '#184A3C', skyTo: '#17120C', accent: '#10B981', landmark: 'libya' },
  { key: 'tn', label: 'تونس — سيدي بوسعيد والمتوسط', flag: '🇹🇳', skyFrom: '#0A1830', skyVia: '#164572', skyTo: '#181116', accent: '#38BDF8', landmark: 'tunisia' },
  { key: 'dz', label: 'الجزائر — القصبة والصحراء', flag: '🇩🇿', skyFrom: '#0A1F16', skyVia: '#174E31', skyTo: '#1B150E', accent: '#22C55E', landmark: 'algeria' },
  { key: 'mr', label: 'موريتانيا — شنقيط والصحراء', flag: '🇲🇷', skyFrom: '#17190C', skyVia: '#3F4215', skyTo: '#19140B', accent: '#FACC15', landmark: 'mauritania' },
  { key: 'so', label: 'الصومال — ساحل المحيط الهندي', flag: '🇸🇴', skyFrom: '#081A2C', skyVia: '#134973', skyTo: '#0E141D', accent: '#38BDF8', landmark: 'coast' },
  { key: 'dj', label: 'جيبوتي — خليج عدن', flag: '🇩🇯', skyFrom: '#081D2B', skyVia: '#145169', skyTo: '#0E171D', accent: '#22D3EE', landmark: 'coast' },
  { key: 'km', label: 'جزر القمر — جزر العطور', flag: '🇰🇲', skyFrom: '#071F17', skyVia: '#114B3C', skyTo: '#0E1715', accent: '#10B981', landmark: 'coast' },
  { key: 'royal-majlis', label: 'المجلس الملكي التراثي', flag: '⛺', skyFrom: '#1C1308', skyVia: '#3C2710', skyTo: '#110C07', accent: '#D4AF37', landmark: 'tent' },
  { key: 'desert-camp', label: 'مجلس البر وشبة النار', flag: '🔥', skyFrom: '#1E0E08', skyVia: '#4C2010', skyTo: '#130B08', accent: '#EA580C', landmark: 'camp' },
  { key: 'lantern-quiet', label: 'خيمة السكون والقمر', flag: '🌙', skyFrom: '#0B1326', skyVia: '#1E2D4C', skyTo: '#0E111B', accent: '#38BDF8', landmark: 'lantern' },
  { key: 'friends-sunset', label: 'أمسية الأصدقاء والغروب', flag: '🌅', skyFrom: '#24101B', skyVia: '#562127', skyTo: '#170E12', accent: '#F43F5E', landmark: 'sunset' },
  { key: 'arena-mountains', label: 'ساحة الجبال والمسابقات', flag: '🏆', skyFrom: '#160E28', skyVia: '#341D57', skyTo: '#120C1C', accent: '#A855F7', landmark: 'mountains' },
];

const FLAG_TO_PRESET: Record<string, string> = {
  '🇸🇦': 'sa',
  '🇦🇪': 'ae',
  '🇰🇼': 'kw',
  '🇶🇦': 'qa',
  '🇧🇭': 'bh',
  '🇴🇲': 'om',
  '🇾🇪': 'ye',
  '🇮🇶': 'iq',
  '🇯🇴': 'jo',
  '🇵🇸': 'ps',
  '🇱🇧': 'lb',
  '🇸🇾': 'sy',
  '🇪🇬': 'eg',
  '🇸🇩': 'sd',
  '🇱🇾': 'ly',
  '🇹🇳': 'tn',
  '🇩🇿': 'dz',
  '🇲🇦': 'ma',
  '🇲🇷': 'mr',
  '🇸🇴': 'so',
  '🇩🇯': 'dj',
  '🇰🇲': 'km',
};

export function resolveRoomPresetKey(room?: Partial<RoomItem> | null): string {
  if (!room) return 'royal-majlis';
  const preset = (room.background_preset || '').trim();
  if (preset && preset !== 'custom') return preset;
  if (room.flag && FLAG_TO_PRESET[room.flag.trim()]) {
    return FLAG_TO_PRESET[room.flag.trim()];
  }
  if (room.category === 'مجالس البر') return 'desert-camp';
  if (room.category === 'المجالس الهادئة') return 'lantern-quiet';
  if (room.category === 'مجالس الأصدقاء') return 'friends-sunset';
  if (room.category === 'المسابقات') return 'arena-mountains';
  return 'royal-majlis';
}

function CountrySvgArt({ preset }: { preset: RoomBackgroundPreset }) {
  const { accent, landmark } = preset;
  return (
    <svg viewBox="0 0 640 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="w-full h-full">
      <defs>
        <linearGradient id={`sky-${preset.key}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={preset.skyFrom} />
          <stop offset="60%" stopColor={preset.skyVia} />
          <stop offset="100%" stopColor={preset.skyTo} />
        </linearGradient>
        <radialGradient id={`glow-${preset.key}`} cx="50%" cy="65%" r="55%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.42" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="640" height="320" fill={`url(#sky-${preset.key})`} />
      <rect width="640" height="320" fill={`url(#glow-${preset.key})`} />

      {/* Crescent moon & stars */}
      <circle cx="96" cy="54" r="14" fill="#FEF08A" opacity="0.88" />
      <circle cx="102" cy="50" r="13" fill={preset.skyFrom} />
      <g fill="#FEF9C3" opacity="0.72">
        <circle cx="170" cy="42" r="1.6" />
        <circle cx="240" cy="70" r="1.2" />
        <circle cx="315" cy="34" r="1.8" />
        <circle cx="420" cy="56" r="1.4" />
        <circle cx="510" cy="40" r="1.7" />
        <circle cx="575" cy="78" r="1.3" />
      </g>

      {/* Distant soft dune horizon */}
      <path d="M0 245 Q160 210 340 242 T640 232 L640 320 L0 320 Z" fill="#0B0907" opacity="0.45" />

      {landmark === 'doha' && (
        <g>
          {/* Museum of Islamic Art tiered blocks + Dhow */}
          <path d="M190 250 L215 170 L320 170 L345 250 Z" fill="#1F1622" stroke={accent} strokeOpacity="0.45" strokeWidth="1.5" />
          <rect x="235" y="136" width="66" height="34" fill="#2A1D2D" stroke={accent} strokeOpacity="0.5" strokeWidth="1.2" />
          <rect x="255" y="114" width="26" height="22" fill="#3B2335" />
          <path d="M400 246 L425 246 L440 228 L392 228 Z" fill="#1A121C" />
          <path d="M416 228 L416 172 L455 215 Z" fill={accent} opacity="0.7" />
          <rect y="250" width="640" height="70" fill="#0D080E" opacity="0.85" />
        </g>
      )}

      {landmark === 'bahrain' && (
        <g>
          {/* Pearl sail arches & skyline */}
          <path d="M275 252 Q295 140 320 128 Q345 140 365 252" fill="none" stroke={accent} strokeWidth="5" strokeOpacity="0.75" />
          <circle cx="320" cy="122" r="11" fill="#FDE68A" />
          <path d="M110 252 L140 165 L170 252 Z M470 252 L505 155 L540 252 Z" fill="#1E1320" stroke={accent} strokeOpacity="0.4" />
          <rect y="252" width="640" height="68" fill="#0B0912" opacity="0.85" />
        </g>
      )}

      {landmark === 'oman' && (
        <g>
          {/* Omani Fort towers & Jabal mountains */}
          <path d="M0 245 L110 155 L220 215 L370 140 L510 210 L640 165 L640 260 L0 260 Z" fill="#102119" />
          <rect x="250" y="165" width="140" height="88" rx="4" fill="#1C2C20" stroke={accent} strokeOpacity="0.45" />
          <rect x="238" y="142" width="38" height="111" fill="#233728" />
          <rect x="364" y="150" width="36" height="103" fill="#233728" />
          <path d="M298 253 L298 205 A22 22 0 0 1 342 205 L342 253 Z" fill="#0B130E" />
        </g>
      )}

      {landmark === 'yemen' && (
        <g>
          {/* Shibam tall mud towers */}
          {[135, 195, 255, 315, 375, 435].map((x, idx) => {
            const h = 105 + (idx % 3) * 26;
            return (
              <g key={x}>
                <rect x={x} y={258 - h} width="46" height={h} fill="#2A1713" stroke={accent} strokeOpacity="0.4" />
                <rect x={x} y={258 - h} width="46" height="10" fill="#FDE68A" opacity="0.28" />
                <circle cx={x + 15} cy={258 - h + 32} r="3" fill="#FBBF24" opacity="0.85" />
                <circle cx={x + 31} cy={258 - h + 32} r="3" fill="#FBBF24" opacity="0.85" />
                <circle cx={x + 23} cy={258 - h + 58} r="3" fill="#FBBF24" opacity="0.7" />
              </g>
            );
          })}
        </g>
      )}

      {landmark === 'iraq' && (
        <g>
          {/* Samarra Spiral Minaret & Abbasid arch */}
          <path d="M285 256 L295 215 L345 215 L355 256 Z" fill="#2B2111" stroke={accent} strokeOpacity="0.55" />
          <path d="M297 215 L304 180 L336 180 L343 215 Z" fill="#352914" stroke={accent} strokeOpacity="0.55" />
          <path d="M306 180 L312 148 L328 148 L334 180 Z" fill="#3E3018" stroke={accent} strokeOpacity="0.65" />
          <path d="M313 148 L320 116 L327 148 Z" fill={accent} opacity="0.75" />
          <path d="M120 256 Q180 175 240 256 M400 256 Q460 175 520 256" fill="#1B150D" stroke={accent} strokeOpacity="0.35" />
        </g>
      )}

      {landmark === 'palestine' && (
        <g>
          {/* Golden Dome & olive hills */}
          <path d="M235 255 L235 200 L405 200 L405 255 Z" fill="#16281C" stroke={accent} strokeOpacity="0.45" />
          <path d="M275 200 C275 135 365 135 365 200 Z" fill="#FACC15" opacity="0.88" />
          <line x1="320" y1="126" x2="320" y2="144" stroke="#FEF08A" strokeWidth="2.5" />
          <circle cx="130" cy="222" r="28" fill="#14321F" />
          <circle cx="510" cy="220" r="32" fill="#14321F" />
        </g>
      )}

      {(landmark === 'lebanon' || landmark === 'syria') && (
        <g>
          {/* Cedar / Jasmine arch & hills */}
          <path d="M0 256 L160 175 L330 225 L490 165 L640 235 L640 270 L0 270 Z" fill="#102520" />
          <path d="M320 115 L268 180 L294 180 L254 222 L386 222 L346 180 L372 180 Z" fill={accent} opacity="0.72" />
          <rect x="313" y="222" width="14" height="32" fill="#2A1D12" />
          <path d="M110 255 L110 198 A40 40 0 0 1 190 198 L190 255 Z" fill="#192A26" stroke={accent} strokeOpacity="0.45" />
        </g>
      )}

      {landmark === 'sudan' && (
        <g>
          {/* Meroe steep pyramids & Nile confluence */}
          <polygon points="180,250 232,142 284,250" fill="#271E12" stroke={accent} strokeOpacity="0.45" />
          <polygon points="292,250 338,154 384,250" fill="#2D2315" stroke={accent} strokeOpacity="0.45" />
          <polygon points="392,250 426,174 460,250" fill="#211A10" stroke={accent} strokeOpacity="0.35" />
          <rect y="250" width="640" height="70" fill="#0B2226" opacity="0.85" />
        </g>
      )}

      {landmark === 'tunisia' && (
        <g>
          {/* Sidi Bou Said blue domes & horseshoe arches */}
          <rect x="190" y="180" width="260" height="78" fill="#162944" stroke="#60A5FA" strokeOpacity="0.45" />
          <path d="M275 180 A45 45 0 0 1 365 180 Z" fill="#38BDF8" opacity="0.7" />
          <path d="M230 258 L230 212 A22 22 0 0 1 274 212 L274 258 Z" fill="#0B1424" stroke="#93C5FD" strokeOpacity="0.5" />
          <path d="M366 258 L366 212 A22 22 0 0 1 410 212 L410 258 Z" fill="#0B1424" stroke="#93C5FD" strokeOpacity="0.5" />
        </g>
      )}

      {(landmark === 'algeria' || landmark === 'libya' || landmark === 'mauritania') && (
        <g>
          {/* Kasbah arches, palm oasis & Saharan dunes */}
          <path d="M0 262 Q155 185 320 236 T640 210 L640 320 L0 320 Z" fill="#16271C" />
          <rect x="245" y="168" width="150" height="84" fill="#1D2F23" stroke={accent} strokeOpacity="0.45" />
          <path d="M292 168 A28 28 0 0 1 348 168 Z" fill={accent} opacity="0.65" />
          <path d="M120 252 L120 185 M120 185 Q95 170 84 190 M120 185 Q145 170 156 190" stroke={accent} strokeWidth="3" fill="none" opacity="0.65" />
          <path d="M510 252 L510 180 M510 180 Q482 165 472 186 M510 180 Q538 165 548 186" stroke={accent} strokeWidth="3" fill="none" opacity="0.65" />
        </g>
      )}

      {landmark === 'coast' && (
        <g>
          {/* Coastal arches & calm Gulf/Ocean reflection */}
          <path d="M0 245 Q160 225 320 245 T640 245 L640 320 L0 320 Z" fill="#092434" />
          <path d="M265 245 L292 185 L318 245 Z" fill={accent} opacity="0.65" />
          <path d="M180 245 L180 180 M180 180 Q155 168 145 186 M180 180 Q205 168 215 186" stroke={accent} strokeWidth="3" fill="none" opacity="0.7" />
        </g>
      )}

      {(landmark === 'tent' || landmark === 'camp' || landmark === 'lantern' || landmark === 'sunset' || landmark === 'mountains') && (
        <g>
          <path d="M0 252 L150 175 L295 230 L455 165 L640 238 L640 320 L0 320 Z" fill="#130E0B" opacity="0.7" />
          {/* Grand Arabian Majlis Tent Silhouette */}
          <path d="M320 112 L135 255 L505 255 Z" fill="#1F150C" stroke={accent} strokeOpacity="0.6" strokeWidth="2" />
          <path d="M265 255 L320 172 L375 255 Z" fill={accent} opacity="0.28" />
          {/* Warm Campfire glow */}
          <circle cx="320" cy="242" r="24" fill={accent} opacity="0.26" />
          <path d="M312 252 Q320 226 328 252 Z" fill="#FBBF24" opacity="0.9" />
        </g>
      )}

      {/* Ground vignette */}
      <rect y="255" width="640" height="65" fill="#0D0906" opacity="0.55" />
    </svg>
  );
}

export function RoomBackdrop({
  room,
  mode = 'card',
  globalEnabled = true,
  opacityPercent = 28,
}: {
  room?: Partial<RoomItem> | null;
  mode?: 'card' | 'chat';
  globalEnabled?: boolean;
  opacityPercent?: number;
}) {
  if (!globalEnabled || room?.background_enabled === 0) {
    return (
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none ${
          mode === 'card'
            ? 'bg-gradient-to-br from-[#1C150E] via-[#130E0A] to-[#0B0907]'
            : 'bg-[#14100C]'
        }`}
      />
    );
  }

  const presetKey = resolveRoomPresetKey(room);
  const preset = ROOM_BACKGROUND_PRESETS.find((p) => p.key === presetKey) || ROOM_BACKGROUND_PRESETS[22];

  const isCustomUpload =
    room?.background_preset === 'custom' ||
    (Boolean(room?.image_url) && String(room?.image_url).startsWith('/uploads/'));

  const chatOpacity = Math.max(0.1, Math.min(0.75, opacityPercent / 100));

  if (mode === 'chat') {
    return (
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div className="absolute inset-0" style={{ opacity: chatOpacity }}>
          {isCustomUpload && room?.image_url ? (
            <img src={room.image_url} alt="" className="w-full h-full object-cover" />
          ) : preset.imageSrc ? (
            <img src={preset.imageSrc} alt="" className="w-full h-full object-cover" />
          ) : (
            <CountrySvgArt preset={preset} />
          )}
        </div>
        {/* Measured scrim preserving crisp contrast for chat messages */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#110D0A]/80 via-[#14100C]/68 to-[#0E0A08]/88" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden select-none">
      {isCustomUpload && room?.image_url ? (
        <img
          src={room.image_url}
          alt=""
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : preset.imageSrc ? (
        <img
          src={preset.imageSrc}
          alt=""
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full transition-transform duration-500 group-hover:scale-105">
          <CountrySvgArt preset={preset} />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#14100C] via-[#14100C]/45 to-black/20" />
    </div>
  );
}
