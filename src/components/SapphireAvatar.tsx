import React from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<AvatarSize, { box: string; text: string; diamond: string; dot: string }> = {
  xs: { box: 'w-7 h-7', text: 'text-[10px]', diamond: 'w-3.5 h-3.5 -top-1 -right-1', dot: 'w-2 h-2 -bottom-0.5 -left-0.5 border' },
  sm: { box: 'w-8 h-8', text: 'text-xs', diamond: 'w-4 h-4 -top-1 -right-1', dot: 'w-2.5 h-2.5 -bottom-0.5 -left-0.5 border-2' },
  md: { box: 'w-10 h-10', text: 'text-sm', diamond: 'w-4 h-4 -top-1 -right-1', dot: 'w-2.5 h-2.5 -bottom-0.5 -left-0.5 border-2' },
  lg: { box: 'w-12 h-12', text: 'text-base', diamond: 'w-5 h-5 -top-1.5 -right-1.5', dot: 'w-3 h-3 -bottom-0.5 -left-0.5 border-2' },
  xl: { box: 'w-24 h-24', text: 'text-3xl', diamond: 'w-7 h-7 -top-2 -right-2', dot: 'w-4 h-4 -bottom-1 -left-1 border-2' },
};

const GEM_CORNER_COLORS: Record<string, [string, string, string, string]> = {
  'pframe-gem-sapphire': ['#38BDF8', '#1D4ED8', '#7DD3FC', '#E0F2FE'],
  'pframe-gem-emerald': ['#34D399', '#047857', '#6EE7B7', '#D1FAE5'],
  'pframe-gem-ruby': ['#FB7185', '#B91C1C', '#FDA4AF', '#FFE4E6'],
  'pframe-gem-diamond': ['#E2E8F0', '#475569', '#F8FAFC', '#FFFFFF'],
  'pframe-gem-amethyst': ['#C084FC', '#6D28D9', '#D8B4FE', '#F3E8FF'],
  'pframe-gem-amber': ['#FCD34D', '#B45309', '#FDE68A', '#FEF3C7'],
  'pframe-gem-turquoise': ['#2DD4BF', '#0E7490', '#5EEAD4', '#CCFBF1'],
  'pframe-gem-agate': ['#F59E0B', '#991B1B', '#FCD34D', '#FEF3C7'],
  'pframe-gem-pearl': ['#F8FAFC', '#CA8A04', '#FEF9C3', '#FFFFFF'],
  'pframe-gem-topaz': ['#FB923C', '#C2410C', '#FDBA74', '#FFEDD5'],
  'pframe-gem-opal': ['#F472B6', '#0284C7', '#BAE6FD', '#FCE7F3'],
  'pframe-gem-onyx': ['#FACC15', '#0F172A', '#334155', '#FEF08A'],
  'pframe-gem-rosequartz': ['#F472B6', '#BE185D', '#F9A8D4', '#FCE7F3'],
  'pframe-gem-peridot': ['#A3E635', '#4D7C0F', '#BEF264', '#ECFCCB'],
  'pframe-gem-coral': ['#FB7185', '#C2410C', '#FDBA74', '#FFE4E6'],
  'pframe-gem-lapis': ['#3B82F6', '#CA8A04', '#93C5FD', '#FEF08A'],
  'pframe-gem-platinum': ['#CBD5E1', '#334155', '#E2E8F0', '#FFFFFF'],
  'pframe-gem-damascus': ['#EAB308', '#78350F', '#FDE047', '#FEF9C3'],
  'pframe-gem-moonstone': ['#818CF8', '#3730A3', '#C7D2FE', '#EEF2FF'],
  'pframe-gem-alexandrite': ['#2DD4BF', '#7E22CE', '#99F6E4', '#F3E8FF'],
};

export function DiamondCornerBadge({
  className = 'w-4 h-4',
  palette,
}: {
  className?: string;
  palette?: [string, string, string, string];
}) {
  const [base, stroke, mid, hi] = palette || ['#38BDF8', '#1D4ED8', '#7DD3FC', '#E0F2FE'];
  return (
    <span
      className={`pointer-events-none select-none inline-flex items-center justify-center drop-shadow-[0_0_5px_rgba(0,0,0,0.65)] ${className}`}
      title="إطار جوهري مميز"
    >
      <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
        <polygon points="5,4 19,4 22,10 12,21 2,10" fill={base} stroke={stroke} strokeWidth="1.5" />
        <polygon points="8,4 16,4 18,10 12,20 6,10" fill={mid} opacity="0.82" />
        <polygon points="10,4 14,4 15,10 12,18 9,10" fill={hi} opacity="0.92" />
      </svg>
    </span>
  );
}

export function ProfileTierBadge({ tier, compact = false }: { tier?: string | null; compact?: boolean }) {
  if (!tier || tier === 'none') return null;
  if (tier === 'royal') {
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[#FDE047] font-bold shrink-0 shadow-[0_0_8px_rgba(245,158,11,0.35)] ${
          compact ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[11px]'
        }`}
        title="ملف ملكي 👑"
      >
        <span>👑</span>
        {!compact && <span>ملكي</span>}
      </span>
    );
  }
  if (tier === 'legendary') {
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-md bg-purple-500/20 border border-purple-400/50 text-purple-200 font-bold shrink-0 shadow-[0_0_8px_rgba(168,85,247,0.35)] ${
          compact ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[11px]'
        }`}
        title="ملف أسطوري ⭐"
      >
        <span>⭐</span>
        {!compact && <span>أسطوري</span>}
      </span>
    );
  }
  if (tier === 'kheimtna') {
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-md bg-[#D4AF37]/20 border border-[#D4AF37]/55 text-[#FDE68A] font-bold shrink-0 shadow-[0_0_8px_rgba(212,175,55,0.35)] ${
          compact ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[11px]'
        }`}
        title="ملف خيمتنا المميز ⛺"
      >
        <span>⛺</span>
        {!compact && <span>خيمتنا</span>}
      </span>
    );
  }
  return null;
}

export function SapphireAvatar({
  src,
  name,
  hasDiamondFrame,
  profileFrame,
  size = 'sm',
  rounded = 'full',
  isOnline = false,
  fallbackFrameClass = 'border border-[#D4AF37]/35',
  onClick,
}: {
  src?: string | null;
  name?: string;
  hasDiamondFrame?: number | boolean | null;
  profileFrame?: string | null;
  size?: AvatarSize;
  rounded?: 'full' | 'xl';
  isOnline?: boolean;
  fallbackFrameClass?: string;
  onClick?: () => void;
}) {
  const cfg = SIZE_CLASSES[size];
  const radiusClass = rounded === 'xl' ? 'rounded-2xl' : 'rounded-full';
  const diamondActive = Boolean(hasDiamondFrame);
  const cleanProfileFrame = profileFrame && /^pframe-[a-z0-9-]+$/.test(profileFrame) ? profileFrame : '';
  const frameClass = cleanProfileFrame || (diamondActive ? 'frame-sapphire-diamond' : fallbackFrameClass);
  const letter = (name || 'خ').trim().charAt(0) || 'خ';

  const inner = (
    <div
      className={`${cfg.box} ${radiusClass} bg-[#1C1610] flex items-center justify-center ${cfg.text} font-bold text-[#D4AF37] overflow-hidden ${frameClass}`}
    >
      {src ? (
        <img src={src} alt={name || 'صورة العضو'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span>{letter}</span>
      )}
    </div>
  );

  return (
    <div className="relative inline-flex shrink-0">
      {onClick ? (
        <button type="button" onClick={onClick} className="focus-visible:outline-none">
          {inner}
        </button>
      ) : (
        inner
      )}

      {(diamondActive || GEM_CORNER_COLORS[cleanProfileFrame]) && (
        <DiamondCornerBadge
          className={`absolute z-10 ${cfg.diamond}`}
          palette={GEM_CORNER_COLORS[cleanProfileFrame]}
        />
      )}

      {isOnline && (
        <span
          className={`absolute z-10 ${cfg.dot} rounded-full bg-emerald-400 border-[#0B0907] shadow-[0_0_7px_#34D399]`}
          title="متصل الآن"
        />
      )}
    </div>
  );
}
