import React from 'react';
import { motion } from 'motion/react';
import type { HomeHeroSlide } from '../types/kheimtna';

export type HeroAnimatedArtKey =
  | 'camp-lanterns'
  | 'caravan-twilight'
  | 'dallah-hearth'
  | 'oud-stargaze'
  | 'falcon-ridge';

export const HERO_ANIMATED_SCENE_OPTIONS: Array<{
  key: HeroAnimatedArtKey;
  label: string;
  defaultTitle: string;
  defaultPhrase: string;
}> = [
  {
    key: 'camp-lanterns',
    label: 'خيمة الضيافة والفوانيس ليلاً',
    defaultTitle: 'خيمة الضيافة والبدو ليلاً',
    defaultPhrase: 'خيمتنا.. هنا تحلى اللمة',
  },
  {
    key: 'caravan-twilight',
    label: 'قافلة الإبل والبدو عند الغروب',
    defaultTitle: 'قافلة الإبل والبدو عند الغروب',
    defaultPhrase: 'أصالة الصحراء ورفقة الدرب',
  },
  {
    key: 'dallah-hearth',
    label: 'دلة القهوة العربية والجمر',
    defaultTitle: 'جلسة القهوة العربية والأصحاب',
    defaultPhrase: 'مكانك بين أهلك وناسك',
  },
  {
    key: 'oud-stargaze',
    label: 'أمسية العود والنجوم في البادية',
    defaultTitle: 'أمسية العود والسمر البدوي',
    defaultPhrase: 'سوالفنا ما تنتهي تحت النجوم',
  },
  {
    key: 'falcon-ridge',
    label: 'الصقار وتحليق الصقر فوق القمم',
    defaultTitle: 'الصقار والخيمة التراثية',
    defaultPhrase: 'حيّاكم الله في خيمتنا',
  },
];

const LEGACY_ART_MAP: Record<string, HeroAnimatedArtKey> = {
  rain: 'camp-lanterns',
  'golden-dunes': 'caravan-twilight',
  'luxury-coffee': 'dallah-hearth',
  'moon-mountains': 'oud-stargaze',
  'camp-lanterns': 'camp-lanterns',
  'caravan-twilight': 'caravan-twilight',
  'dallah-hearth': 'dallah-hearth',
  'oud-stargaze': 'oud-stargaze',
  'falcon-ridge': 'falcon-ridge',
};

export function resolveHeroArtType(
  artType?: HomeHeroSlide['artType'],
  fallbackIdx = 0
): HeroAnimatedArtKey {
  if (artType && LEGACY_ART_MAP[artType]) {
    return LEGACY_ART_MAP[artType];
  }
  return HERO_ANIMATED_SCENE_OPTIONS[fallbackIdx % HERO_ANIMATED_SCENE_OPTIONS.length].key;
}

const STARS = [
  { x: 110, y: 80, r: 2, d: 0 },
  { x: 240, y: 135, r: 1.5, d: 0.7 },
  { x: 390, y: 65, r: 2.3, d: 1.4 },
  { x: 520, y: 165, r: 1.4, d: 0.3 },
  { x: 690, y: 90, r: 2.1, d: 1.9 },
  { x: 840, y: 140, r: 1.6, d: 0.9 },
  { x: 980, y: 72, r: 2.4, d: 1.2 },
  { x: 1140, y: 120, r: 1.5, d: 2.1 },
  { x: 1290, y: 85, r: 2, d: 0.5 },
  { x: 1450, y: 155, r: 1.7, d: 1.6 },
  { x: 185, y: 230, r: 1.3, d: 1.1 },
  { x: 615, y: 215, r: 1.5, d: 0.4 },
  { x: 1060, y: 210, r: 1.6, d: 1.7 },
  { x: 1380, y: 245, r: 1.4, d: 0.8 },
];

export function HeroAnimatedScene({
  artType,
  reducedMotion = false,
}: {
  artType: HeroAnimatedArtKey;
  reducedMotion?: boolean;
}) {
  if (artType === 'caravan-twilight') {
    return (
      <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-[#2E1008] via-[#9A3412] to-[#1A0E08]">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="caravanSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E0C0A" />
              <stop offset="32%" stopColor="#7C2D12" />
              <stop offset="68%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <radialGradient id="sunsetSun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="duneGold1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <linearGradient id="duneGold2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5C280C" />
              <stop offset="100%" stopColor="#1C0E06" />
            </linearGradient>
          </defs>

          <rect width="1600" height="900" fill="url(#caravanSky)" />

          {/* Glowing desert sunset disc */}
          <motion.circle
            cx="1090"
            cy="370"
            r="240"
            fill="url(#sunsetSun)"
            animate={reducedMotion ? undefined : { scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '1090px 370px' }}
          />
          <circle cx="1090" cy="370" r="88" fill="#FDE047" opacity="0.88" />

          {/* Distant Wadi Rum sandstone mesas */}
          <path d="M90 540 L165 360 L290 355 L360 540 Z" fill="#4A1E10" opacity="0.7" />
          <path d="M1230 530 L1320 330 L1470 345 L1555 530 Z" fill="#3F180B" opacity="0.72" />

          {/* Drifting golden desert haze ribbons */}
          {!reducedMotion &&
            [0, 1, 2].map((i) => (
              <motion.path
                key={i}
                d={`M-200 ${460 + i * 75} Q450 ${435 + i * 65} 1100 ${470 + i * 75} T1900 ${450 + i * 70}`}
                stroke="#FDE68A"
                strokeOpacity={0.14 + i * 0.04}
                strokeWidth="3"
                fill="none"
                animate={{ x: [0, 140, 0] }}
                transition={{ duration: 10 + i * 3, repeat: Infinity, ease: 'easeInOut' }}
              />
            ))}

          {/* Midground Dune Ridge */}
          <path d="M0 570 Q420 455 860 555 T1600 515 L1600 900 L0 900 Z" fill="url(#duneGold1)" />

          {/* Animated 3-Camel Bedouin Caravan gliding steadily across the ridge */}
          <motion.g
            animate={reducedMotion ? undefined : { x: [-90, 95, -90] }}
            transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
          >
            {[0, 1, 2].map((cIdx) => {
              const baseX = 520 + cIdx * 175;
              const baseY = 472 + (cIdx === 1 ? -12 : cIdx === 2 ? 4 : 0);
              return (
                <motion.g
                  key={cIdx}
                  transform={`translate(${baseX}, ${baseY}) scale(${cIdx === 0 ? 0.85 : cIdx === 1 ? 0.78 : 0.72})`}
                  animate={reducedMotion ? undefined : { y: [0, -3.5, 0] }}
                  transition={{ duration: 1.5, delay: cIdx * 0.35, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {/* Shadow */}
                  <ellipse cx="52" cy="78" rx="44" ry="7" fill="#1A0B05" opacity="0.45" />
                  {/* Legs */}
                  <path d="M30,45 L24,75 M40,46 L45,75 M68,46 L62,75 M77,45 L83,75" stroke="#180D07" strokeWidth="5.5" strokeLinecap="round" />
                  {/* Body + Hump */}
                  <path d="M22,40 C26,18 48,14 62,24 C74,33 88,36 97,22 L102,12 C104,7 112,8 113,14 L108,24 C100,45 86,52 68,52 L34,52 C24,52 20,46 22,40 Z" fill="#1C0F08" />
                  {/* Bedouin Rider in Shemagh */}
                  <path d="M47,22 C49,6 59,6 62,22 Z" fill="#2B150A" />
                  <circle cx="54" cy="4" r="6" fill="#F5EFE6" />
                  <path d="M48,3 L60,3" stroke="#991B1B" strokeWidth="2.2" />
                  {/* Sadou saddle cloth */}
                  <path d="M42,20 L65,20 L61,34 L45,34 Z" fill={cIdx === 1 ? '#D4AF37' : '#B91C1C'} opacity="0.9" />
                </motion.g>
              );
            })}
          </motion.g>

          {/* Foreground dark sand crest & Oasis palms */}
          <path d="M0 685 Q540 585 1120 675 T1600 635 L1600 900 L0 900 Z" fill="url(#duneGold2)" />
          <g transform="translate(1320, 515)" opacity="0.9">
            <path d="M20,165 Q28,90 12,15" stroke="#180B06" strokeWidth="10" strokeLinecap="round" fill="none" />
            <path d="M12,15 Q-25,-5 -48,25 M12,15 Q-10,-15 28,-8 M12,15 Q48,-2 62,30 M12,15 Q-18,18 -34,52 M12,15 Q38,24 44,58" stroke="#180B06" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </g>
        </svg>
      </div>
    );
  }

  if (artType === 'dallah-hearth') {
    return (
      <div className="w-full h-full relative overflow-hidden bg-gradient-to-br from-[#1C0F08] via-[#2F1A0C] to-[#0B0907]">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <radialGradient id="hearthWarm" cx="62%" cy="62%" r="48%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.48" />
              <stop offset="45%" stopColor="#B45309" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0B0907" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="brassDallah" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="45%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
          </defs>

          <rect width="1600" height="900" fill="url(#hearthWarm)" />

          {/* Hanging Brass Lantern Top-Left */}
          <motion.g
            transform="translate(270, 0)"
            animate={reducedMotion ? undefined : { rotate: [-2.2, 2.2, -2.2] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '270px 0px' }}
          >
            <line x1="0" y1="0" x2="0" y2="140" stroke="#D4AF37" strokeWidth="3" />
            <polygon points="-24,140 24,140 34,195 -34,195" fill="#1F130B" stroke="#D4AF37" strokeWidth="2.5" />
            <ellipse cx="0" cy="170" rx="14" ry="18" fill="#FDE047" opacity="0.85" />
            <circle cx="0" cy="170" r="56" fill="#F59E0B" opacity="0.18" />
          </motion.g>

          {/* Sadou Woven Carpet & Majlis Floor */}
          <rect x="0" y="645" width="1600" height="255" fill="#2A110E" />
          <path d="M0 662 H1600" stroke="#D4AF37" strokeWidth="4" strokeDasharray="28 14" />
          <path d="M0 688 H1600" stroke="#B91C1C" strokeWidth="8" strokeDasharray="36 22" opacity="0.7" />
          <path d="M0 712 H1600" stroke="#F5EFE6" strokeWidth="2" strokeDasharray="12 18" opacity="0.35" />

          {/* Glowing Coffee Brazier / Fire Embers */}
          <ellipse cx="730" cy="645" rx="95" ry="22" fill="#451A03" stroke="#D4AF37" strokeWidth="2.5" />
          <motion.ellipse
            cx="730"
            cy="638"
            rx="62"
            ry="13"
            fill="#F97316"
            animate={reducedMotion ? undefined : { opacity: [0.65, 1, 0.7] }}
            transition={{ duration: 2.2, repeat: Infinity }}
          />

          {/* Majestic Brass Dallah (Arabic Coffee Pot) */}
          <g transform="translate(880, 355)">
            {/* Base */}
            <path d="M55,275 L165,275 L150,295 L70,295 Z" fill="url(#brassDallah)" />
            {/* Body */}
            <path d="M58,275 C42,205 64,155 86,125 L80,82 L140,82 L134,125 C156,155 178,205 162,275 Z" fill="url(#brassDallah)" stroke="#FEF08A" strokeWidth="2" />
            {/* Lid & Finial */}
            <path d="M76,82 C85,48 135,48 144,82 Z" fill="url(#brassDallah)" />
            <circle cx="110" cy="36" r="10" fill="#FDE047" />
            {/* Curved Spout */}
            <path d="M148,175 Q225,130 228,72 Q212,102 152,145" fill="url(#brassDallah)" stroke="#FEF08A" strokeWidth="1.5" />
            {/* Ornate Handle */}
            <path d="M68,125 Q-10,130 16,220 Q36,260 66,248" fill="none" stroke="url(#brassDallah)" strokeWidth="13" strokeLinecap="round" />

            {/* Animated Rising Coffee Steam Wisps */}
            {!reducedMotion &&
              [0, 1, 2].map((s) => (
                <motion.path
                  key={s}
                  d={`M${222 + s * 10} 62 Q${206 + s * 8} 25 ${234 + s * 6} -18 T${220 + s * 10} -85`}
                  stroke="#FDE68A"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                  animate={{ y: [10, -45], opacity: [0, 0.55, 0] }}
                  transition={{ duration: 3.4, delay: s * 0.9, repeat: Infinity, ease: 'easeOut' }}
                />
              ))}
          </g>

          {/* Traditional Finjan Cups */}
          {[1165, 1255].map((cx, i) => (
            <g key={cx} transform={`translate(${cx}, 602)`}>
              <path d="M0,0 L54,0 L43,44 L11,44 Z" fill="#F5EFE6" fillOpacity="0.16" stroke="#D4AF37" strokeWidth="2.5" />
              <line x1="5" y1="14" x2="49" y2="14" stroke="#B91C1C" strokeWidth="3" opacity="0.85" />
              {!reducedMotion && (
                <motion.circle
                  cx="27"
                  cy={-10 - i * 4}
                  r="4"
                  fill="#FDE68A"
                  animate={{ y: [0, -24], opacity: [0.45, 0] }}
                  transition={{ duration: 2.6, delay: i * 0.7, repeat: Infinity }}
                />
              )}
            </g>
          ))}

          {/* Floating Hearth Sparks */}
          {!reducedMotion &&
            [685, 720, 758, 785, 705].map((sx, idx) => (
              <motion.circle
                key={idx}
                cx={sx}
                cy="625"
                r={idx % 2 === 0 ? 3.2 : 2.2}
                fill="#FDE047"
                animate={{ y: [0, -210], x: [0, (idx % 2 === 0 ? 18 : -16)], opacity: [0.9, 0] }}
                transition={{ duration: 3.8 + idx * 0.5, delay: idx * 0.6, repeat: Infinity, ease: 'easeOut' }}
              />
            ))}
        </svg>
      </div>
    );
  }

  if (artType === 'oud-stargaze') {
    return (
      <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-[#060918] via-[#0F172A] to-[#1A130C]">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <radialGradient id="moonHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.38" />
              <stop offset="60%" stopColor="#94A3B8" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="fireCampOud" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#B45309" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#1A130C" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="1600" height="900" fill="#070B18" />

          {/* Twinkling Desert Starfield */}
          {STARS.map((st, idx) => (
            <motion.circle
              key={idx}
              cx={st.x}
              cy={st.y}
              r={st.r}
              fill="#F8FAFC"
              animate={reducedMotion ? undefined : { opacity: [0.25, 0.95, 0.25] }}
              transition={{ duration: 2.8 + (idx % 3), delay: st.d, repeat: Infinity }}
            />
          ))}

          {/* Crescent Moon & Halo */}
          <circle cx="1230" cy="190" r="165" fill="url(#moonHalo)" />
          <path
            d="M1245 125 A68 68 0 1 0 1245 255 A54 54 0 1 1 1245 125 Z"
            fill="#F8FAFC"
            opacity="0.92"
          />

          {/* Wadi Rum Night Cliffs */}
          <polygon points="0,680 260,335 560,680" fill="#131926" />
          <polygon points="390,680 780,260 1180,680" fill="#0D121D" />
          <polygon points="940,680 1320,340 1600,680" fill="#161C2B" />

          {/* Warm Campfire Glow & Bedouin Tent Silhouette */}
          <rect x="0" y="665" width="1600" height="235" fill="#120D09" />
          <circle cx="820" cy="675" r="195" fill="url(#fireCampOud)" />
          <path d="M510 665 L710 475 L910 665 Z" fill="#1D140D" stroke="#D4AF37" strokeOpacity="0.55" strokeWidth="2.5" />
          <path d="M645 665 L710 545 L775 665 Z" fill="#F59E0B" fillOpacity="0.28" />

          {/* Oud Player Silhouette beside Campfire */}
          <g transform="translate(960, 565)">
            <ellipse cx="45" cy="100" rx="48" ry="8" fill="#090603" opacity="0.6" />
            <path d="M22,95 C25,58 62,58 66,95 Z" fill="#0B0806" />
            <circle cx="44" cy="40" r="13" fill="#0B0806" />
            <path d="M35,34 L53,34" stroke="#D4AF37" strokeWidth="2" />
            {/* Oud Instrument */}
            <ellipse cx="52" cy="76" rx="22" ry="15" transform="rotate(-14 52 76)" fill="#5C2D12" stroke="#D4AF37" strokeWidth="1.8" />
            <line x1="68" y1="68" x2="105" y2="54" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
          </g>

          {/* Animated Rising Oud Melody Notes / Golden Fireflies */}
          {!reducedMotion &&
            [0, 1, 2, 3].map((m) => (
              <motion.g
                key={m}
                animate={{
                  y: [0, -170],
                  x: [0, m % 2 === 0 ? 28 : -24],
                  opacity: [0, 0.85, 0],
                }}
                transition={{ duration: 4.4, delay: m * 1.1, repeat: Infinity, ease: 'easeOut' }}
              >
                <circle cx={1020 + m * 16} cy={595} r="4.5" fill="#FDE047" />
                <line x1={1024 + m * 16} y1={595} x2={1024 + m * 16} y2={576} stroke="#FDE047" strokeWidth="2" />
              </motion.g>
            ))}
        </svg>
      </div>
    );
  }

  if (artType === 'falcon-ridge') {
    return (
      <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-[#2B0E12] via-[#7C2D12] to-[#190F09]">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="dawnSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1A0B12" />
              <stop offset="45%" stopColor="#7C2D12" />
              <stop offset="85%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#26140A" />
            </linearGradient>
          </defs>

          <rect width="1600" height="900" fill="url(#dawnSky)" />
          <circle cx="420" cy="310" r="145" fill="#FDE68A" opacity="0.22" />
          <circle cx="420" cy="310" r="78" fill="#FEF08A" opacity="0.52" />

          {/* Red Sandstone Desert Ridges */}
          <path d="M0 570 L280 410 L590 550 L920 390 L1270 530 L1600 440 L1600 900 L0 900 Z" fill="#451A0A" />
          <path d="M0 660 Q480 560 980 650 T1600 610 L1600 900 L0 900 Z" fill="#1F1109" />

          {/* Royal Sadou Heritage Tent with Fluttering Banner */}
          <g transform="translate(880, 470)">
            <path d="M0,185 L195,55 L390,185 Z" fill="#1A100A" stroke="#D4AF37" strokeWidth="3" />
            <path d="M135,185 L195,98 L255,185 Z" fill="#F59E0B" fillOpacity="0.26" />
            {/* Tent Flagpole & Banner */}
            <line x1="195" y1="55" x2="195" y2="-10" stroke="#D4AF37" strokeWidth="3.5" />
            <motion.path
              d="M195,-8 Q232,-18 265,-4 Q232,12 195,12 Z"
              fill="#991B1B"
              stroke="#D4AF37"
              strokeWidth="1.2"
              animate={reducedMotion ? undefined : { scaleX: [1, 0.9, 1], skewY: [0, 4, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '195px 0px' }}
            />
          </g>

          {/* Majestic Soaring Falcon Gliding Across the Dawn Sky */}
          <motion.g
            animate={reducedMotion ? undefined : { x: [-80, 180, -80], y: [25, -35, 25] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.g
              transform="translate(760, 225)"
              animate={reducedMotion ? undefined : { scaleY: [1, 0.72, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '0px 0px' }}
            >
              <path
                d="M-85,-12 Q-42,-48 0,-6 Q42,-48 85,-12 Q45,-12 12,10 L0,22 L-12,10 Q-45,-12 -85,-12 Z"
                fill="#180D07"
                stroke="#FDE68A"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            </motion.g>
          </motion.g>
        </svg>
      </div>
    );
  }

  // Default: 'camp-lanterns' — Moonlit Jordanian Desert Camp with Swaying Brass Lanterns & Campfire
  return (
    <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-[#080E1A] via-[#131C2E] to-[#1B120B]">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        <defs>
          <radialGradient id="campGlow" cx="56%" cy="72%" r="42%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#B45309" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#080E1A" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1600" height="900" fill="url(#campGlow)" />

        {/* Twinkling Stars */}
        {STARS.map((st, idx) => (
          <motion.circle
            key={idx}
            cx={st.x}
            cy={st.y}
            r={st.r}
            fill="#E2E8F0"
            animate={reducedMotion ? undefined : { opacity: [0.25, 0.95, 0.25] }}
            transition={{ duration: 3.1 + (idx % 3), delay: st.d, repeat: Infinity }}
          />
        ))}

        {/* Desert Horizon Dunes */}
        <path d="M0 615 Q380 545 810 610 T1600 580 L1600 900 L0 900 Z" fill="#1A120C" />
        <path d="M0 685 Q450 615 920 675 T1600 645 L1600 900 L0 900 Z" fill="#110B07" />

        {/* Grand Jordanian Bedouin Tent */}
        <path d="M510 670 L820 390 L1130 670 Z" fill="#1E140D" stroke="#D4AF37" strokeOpacity="0.65" strokeWidth="3" />
        <path d="M720 670 L820 485 L920 670 Z" fill="#F59E0B" fillOpacity="0.28" />
        {/* Sadou top ridge banner */}
        <line x1="650" y1="538" x2="990" y2="538" stroke="#991B1B" strokeWidth="6" strokeDasharray="16 10" />

        {/* Two Swaying Brass Lanterns at Tent Eaves */}
        {[610, 1030].map((lx, idx) => (
          <motion.g
            key={lx}
            transform={`translate(${lx}, 562)`}
            animate={reducedMotion ? undefined : { rotate: idx === 0 ? [-4, 4, -4] : [4, -4, 4] }}
            transition={{ duration: 3.8 + idx * 0.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: `${lx}px 562px` }}
          >
            <line x1="0" y1="0" x2="0" y2="26" stroke="#D4AF37" strokeWidth="2.5" />
            <polygon points="-13,26 13,26 17,54 -17,54" fill="#2A190E" stroke="#D4AF37" strokeWidth="1.8" />
            <circle cx="0" cy="40" r="8" fill="#FDE047" />
            <circle cx="0" cy="40" r="34" fill="#F59E0B" opacity="0.22" />
          </motion.g>
        ))}

        {/* Campfire Flame & Rising Embers */}
        <circle cx="820" cy="692" r="24" fill="#EA580C" opacity="0.82" />
        <motion.path
          d="M802 692 Q820 622 838 692 Z"
          fill="#FACC15"
          animate={reducedMotion ? undefined : { scaleY: [1, 1.18, 0.94, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '820px 692px' }}
        />

        {!reducedMotion &&
          [795, 815, 835, 825, 808].map((ex, idx) => (
            <motion.circle
              key={idx}
              cx={ex}
              cy="672"
              r={idx % 2 === 0 ? 3 : 2.2}
              fill="#FDE047"
              animate={{ y: [0, -185], x: [0, idx % 2 === 0 ? 15 : -15], opacity: [0.9, 0] }}
              transition={{ duration: 3.5 + idx * 0.45, delay: idx * 0.55, repeat: Infinity, ease: 'easeOut' }}
            />
          ))}
      </svg>
    </div>
  );
}
