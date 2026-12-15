import React from 'react';

interface KheimtnaCoinIconProps {
  className?: string;
  size?: number;
}

/**
 * Modern, realistic 3D brushed-gold Arabian Tent currency coin for KHEIMTNA.
 * Drop-in replacement for Lucide icon usage (accepts className like "w-4 h-4").
 */
export function KheimtnaCoinIcon({ className = 'w-4 h-4', size }: KheimtnaCoinIconProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const rimGrad = `kcoin-rim-${uid}`;
  const faceGrad = `kcoin-face-${uid}`;
  const shineGrad = `kcoin-shine-${uid}`;
  const tentGrad = `kcoin-tent-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`inline-block shrink-0 select-none drop-shadow-[0_1.5px_3px_rgba(180,130,25,0.45)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={rimGrad} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#FFF6C4" />
          <stop offset="28%" stopColor="#F4CA52" />
          <stop offset="55%" stopColor="#D4AF37" />
          <stop offset="82%" stopColor="#8F6212" />
          <stop offset="100%" stopColor="#F1C75B" />
        </linearGradient>

        <radialGradient id={faceGrad} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="22%" stopColor="#F5CF5D" />
          <stop offset="58%" stopColor="#C99628" />
          <stop offset="88%" stopColor="#8B5E10" />
          <stop offset="100%" stopColor="#654107" />
        </radialGradient>

        <linearGradient id={shineGrad} x1="15%" y1="10%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="35%" stopColor="#FFF3B0" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={tentGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFF8D8" />
          <stop offset="55%" stopColor="#E6B83E" />
          <stop offset="100%" stopColor="#7C510B" />
        </linearGradient>
      </defs>

      {/* Outer beveled gold rim */}
      <circle cx="32" cy="32" r="30" fill={`url(#${rimGrad})`} />
      {/* Milled coin edge ring */}
      <circle
        cx="32"
        cy="32"
        r="27.2"
        fill="none"
        stroke="#6B4608"
        strokeWidth="1.2"
        strokeDasharray="2 1.6"
        opacity="0.7"
      />
      {/* Recessed coin face */}
      <circle cx="32" cy="32" r="24.5" fill={`url(#${faceGrad})`} stroke="#FFF4BE" strokeWidth="0.9" strokeOpacity="0.7" />
      <circle cx="32" cy="32" r="21.6" fill="none" stroke="#5A3904" strokeWidth="0.8" strokeOpacity="0.45" />

      {/* Engraved Crescent & Star at Top */}
      <path
        d="M34.2 14.5a3.6 3.6 0 1 0 0 6.2 2.9 2.9 0 1 1 0-6.2Z"
        fill="#FFF7D0"
        opacity="0.95"
      />
      <circle cx="36.2" cy="17.6" r="0.85" fill="#FFF7D0" />

      {/* Engraved Realistic Arabian Tent Silhouette */}
      {/* Center Mast Finial */}
      <path d="M32 19.5V22.5" stroke="#FFF7D0" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="32" cy="18.8" r="1.2" fill="#FFF7D0" />

      {/* Main Tent Canopy */}
      <path
        d="M32 22.2C26.5 27.6 19.8 30.8 13.8 32.5L16 42.2H27.2L32 31.2L36.8 42.2H48L50.2 32.5C44.2 30.8 37.5 27.6 32 22.2Z"
        fill={`url(#${tentGrad})`}
        stroke="#573505"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />

      {/* Tent Entrance Arch & Warm Glow */}
      <path
        d="M27.3 42.2L32 30.8L36.7 42.2H27.3Z"
        fill="#4A2C04"
      />
      <path
        d="M29.4 42.2L32 34.4L34.6 42.2H29.4Z"
        fill="#FDE68A"
        opacity="0.82"
      />

      {/* Tent Guy Ropes & Ground Stakes */}
      <path
        d="M14.2 33L10.5 41.8M49.8 33L53.5 41.8"
        stroke="#573505"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Desert Horizon Dune */}
      <path
        d="M14 43.2Q32 45.8 50 43.2"
        fill="none"
        stroke="#FFF3BF"
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Specular Glassy Coin Sheen */}
      <ellipse cx="26" cy="20" rx="16" ry="9" transform="rotate(-22 26 20)" fill={`url(#${shineGrad})`} />
    </svg>
  );
}
