import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

export interface SceneProgressProps {
  /** Normalized timeline progress from 0 to 1 */
  progress: number;
  /** Elapsed time in seconds for continuous organic sway/gait/lantern flicker */
  elapsedSec: number;
  /** True on low-end devices or when user enables Lightweight Mode */
  lightweight: boolean;
}

interface SandParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  kind: 'sand' | 'ember';
}

/**
 * Lightweight 60fps HTML5 Canvas layer for wind-blown desert sand grains & golden lantern embers.
 */
export function DesertParticlesCanvas({
  mode,
  lightweight,
}: {
  mode: 'exterior' | 'interior';
  lightweight: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    if (lightweight) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = window.innerWidth < 640 ? 34 : 62;
    const particles: SandParticle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: 0.7 + Math.random() * 1.4,
      vy: (Math.random() - 0.45) * 0.35,
      r: i % 5 === 0 ? 1.9 : 1.1,
      alpha: 0.18 + Math.random() * 0.42,
      kind: i % 4 === 0 ? 'ember' : 'sand',
    }));

    const tick = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const isInterior = modeRef.current === 'interior';

      for (const p of particles) {
        if (isInterior) {
          // Gentle rising golden hearth embers inside the tent
          p.y -= 0.38 + p.r * 0.12;
          p.x += Math.sin(p.y * 0.02) * 0.32;
          if (p.y < -10) {
            p.y = h + 8;
            p.x = Math.random() * w;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(253, 224, 71, ${p.alpha * 0.75})`;
          ctx.fill();
        } else {
          // Soft desert wind carrying golden sand particles
          p.x += p.vx;
          p.y += p.vy + Math.sin(p.x * 0.01) * 0.16;
          if (p.x > w + 12) p.x = -12;
          if (p.y > h + 12) p.y = -12;
          if (p.y < -12) p.y = h + 12;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle =
            p.kind === 'ember'
              ? `rgba(251, 191, 36, ${p.alpha * 0.75})`
              : `rgba(245, 222, 179, ${p.alpha * 0.52})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [lightweight]);

  if (lightweight) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 w-full h-full z-20"
    />
  );
}

/**
 * Articulated realistic Bedouin Rider + Camel SVG group.
 * Supports smooth walking gait, kneeling rest upon arrival, saddle tassels & camel bell sway.
 */
function BedouinCamelUnit({
  walkPhase,
  isWalking,
  kneelFactor,
  riderMounted,
  variant,
}: {
  walkPhase: number;
  isWalking: boolean;
  kneelFactor: number;
  riderMounted: boolean;
  variant: 'lead' | 'companion';
}) {
  const amp = isWalking ? 1 : 0;
  const frontLegA = Math.sin(walkPhase) * 18 * amp;
  const frontLegB = Math.sin(walkPhase + Math.PI) * 18 * amp;
  const backLegA = Math.sin(walkPhase + 0.35) * 16 * amp;
  const backLegB = Math.sin(walkPhase + Math.PI + 0.35) * 16 * amp;
  const neckBob = isWalking ? Math.sin(walkPhase * 2) * 3.2 : Math.sin(walkPhase * 0.4) * 1;
  const bodyBob = isWalking ? Math.abs(Math.cos(walkPhase)) * -3.5 : 0;
  const bellSwing = Math.sin(walkPhase * 2.2) * (isWalking ? 12 : 2);
  const kneelDrop = kneelFactor * 22;

  const coatFill = variant === 'lead' ? '#3B2314' : '#4A2B18';
  const coatShade = variant === 'lead' ? '#24140B' : '#2E1A0E';
  const cloakFill = variant === 'lead' ? '#17110C' : '#2B1B12';
  const saddleAccent = variant === 'lead' ? '#B91C1C' : '#D97706';

  return (
    <g transform={`translate(0, ${bodyBob + kneelDrop})`}>
      {/* Soft sand shadow */}
      <ellipse cx="58" cy={112 - kneelDrop * 0.85} rx={52 + kneelFactor * 8} ry="8" fill="#0B0603" opacity="0.45" />

      {/* Animated sand dust puffs while walking */}
      {isWalking && (
        <g opacity="0.45">
          <circle cx={26 - ((walkPhase * 12) % 24)} cy="108" r={4 + Math.abs(Math.sin(walkPhase)) * 4} fill="#E6B980" opacity="0.45" />
          <circle cx={68 - ((walkPhase * 10) % 20)} cy="110" r={3 + Math.abs(Math.cos(walkPhase)) * 3.5} fill="#D9A76A" opacity="0.35" />
        </g>
      )}

      {/* Far-side legs */}
      <g transform={`translate(34, 68) rotate(${backLegB - kneelFactor * 42})`}>
        <path d="M0,0 L-5,22 L-1,41" stroke={coatShade} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <ellipse cx="0" cy="42" rx="4.5" ry="2.6" fill="#1C1008" />
      </g>
      <g transform={`translate(76, 68) rotate(${frontLegB + kneelFactor * 38})`}>
        <path d="M0,0 L4,21 L2,41" stroke={coatShade} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <ellipse cx="3" cy="42" rx="4.5" ry="2.6" fill="#1C1008" />
      </g>

      {/* Tail */}
      <path
        d={`M20,44 Q${11 + Math.sin(walkPhase) * 3},56 14,66`}
        stroke={coatShade}
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Camel Torso & Hump */}
      <path
        d="M20,48 C20,30 36,24 46,16 C56,8 65,12 72,26 C78,34 86,42 86,54 C86,68 72,74 52,74 C32,74 20,66 20,48 Z"
        fill={coatFill}
      />

      {/* Ornate Jordanian Sadou Saddle Blanket */}
      <path d="M36,24 Q55,14 70,29 L73,54 Q55,59 35,52 Z" fill={saddleAccent} />
      <path d="M39,30 L68,32 M38,38 L70,40 M37,46 L71,48" stroke="#FDE047" strokeWidth="1.6" strokeDasharray="4 3" />
      {/* Dangling Sadou tassels */}
      <g stroke="#FDE047" strokeWidth="1.3">
        <line x1="40" y1="53" x2={39 + Math.sin(walkPhase) * 2} y2="62" />
        <line x1="50" y1="56" x2={49 + Math.sin(walkPhase) * 2} y2="65" />
        <line x1="60" y1="56" x2={59 + Math.sin(walkPhase) * 2} y2="65" />
        <line x1="69" y1="54" x2={68 + Math.sin(walkPhase) * 2} y2="62" />
      </g>

      {/* Near-side legs */}
      <g transform={`translate(30, 66) rotate(${backLegA - kneelFactor * 44})`}>
        <path d="M0,0 L-6,22 L-1,43" stroke={coatFill} strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <ellipse cx="0" cy="44" rx="5" ry="2.8" fill="#1C1008" />
      </g>
      <g transform={`translate(79, 65) rotate(${frontLegA + kneelFactor * 40})`}>
        <path d="M0,0 L5,22 L2,43" stroke={coatFill} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <ellipse cx="3" cy="44" rx="5" ry="2.8" fill="#1C1008" />
      </g>

      {/* Articulated Neck, Head & Hanging Brass Bell */}
      <g transform={`translate(81, ${44 + neckBob})`}>
        <path
          d="M0,12 C12,18 22,10 27,-8 C30,-17 33,-22 41,-22 L53,-20 C56,-19 57,-14 53,-12 L42,-10 C39,4 32,20 18,24 C8,26 0,22 -4,16 Z"
          fill={coatFill}
        />
        {/* Camel Ear & Bridle */}
        <path d="M36,-22 L34,-28 L39,-23 Z" fill={coatShade} />
        <path d="M40,-18 L51,-15" stroke="#D4AF37" strokeWidth="1.5" />
        {/* Soft swinging brass camel bell */}
        <g transform={`translate(29, -4) rotate(${bellSwing})`}>
          <line x1="0" y1="0" x2="0" y2="6" stroke="#B45309" strokeWidth="1.3" />
          <path d="M-3.5,6 L3.5,6 L4.5,12 L-4.5,12 Z" fill="#FBBF24" />
          <circle cx="0" cy="13" r="1.3" fill="#FEF08A" />
        </g>
      </g>

      {/* Bedouin Rider seated on Saddle (hidden once dismounted) */}
      {riderMounted && (
        <g transform={`translate(52, ${-4 + neckBob * 0.25})`}>
          {/* Flowing Bedouin Abaya / Bisht */}
          <path d="M-12,32 C-14,14 -8,4 2,2 C10,2 16,12 14,32 Z" fill={cloakFill} stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="1" />
          {/* Inner Thobe */}
          <path d="M-4,5 L6,5 L8,30 L-6,30 Z" fill="#EFE4D2" opacity="0.88" />
          {/* Arm holding reins */}
          <path d="M7,10 L19,16 L34,26" stroke="#D9C3A3" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          {/* Head & Traditional Jordanian Red-White / Sand Shmagh + Agal */}
          <circle cx="2" cy="-5" r="6.2" fill="#C99D74" />
          <path d="M-5,-7 C-6,-14 10,-14 9,-6 L12,4 C6,3 1,2 -7,5 Z" fill={variant === 'lead' ? '#991B1B' : '#E7DEC8'} />
          <path d="M-4,-8 C0,-10 5,-10 8,-8" stroke="#111111" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      )}
    </g>
  );
}

/**
 * Walking Bedouin Figure shown after dismounting to stride toward the tent entrance curtain.
 */
function WalkingBedouinFigure({
  walkPhase,
  variant,
  opacity = 1,
}: {
  walkPhase: number;
  variant: 'lead' | 'companion';
  opacity?: number;
}) {
  const legSwing = Math.sin(walkPhase) * 16;
  const bob = Math.abs(Math.cos(walkPhase)) * -2;
  const shmaghColor = variant === 'lead' ? '#991B1B' : '#E7DEC8';
  const bishtColor = variant === 'lead' ? '#17110C' : '#2D1D12';

  return (
    <g opacity={opacity} transform={`translate(0, ${bob})`}>
      <ellipse cx="0" cy="48" rx="12" ry="3.5" fill="#0B0603" opacity="0.4" />
      {/* Walking legs */}
      <g transform={`translate(-2, 26) rotate(${legSwing})`}>
        <line x1="0" y1="0" x2="0" y2="20" stroke="#24160E" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g transform={`translate(3, 26) rotate(${-legSwing})`}>
        <line x1="0" y1="0" x2="0" y2="20" stroke="#180E08" strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* Flowing Thobe & Bisht */}
      <path d="M-9,32 C-10,14 -6,4 0,3 C7,4 11,14 10,32 Z" fill={bishtColor} stroke="#D4AF37" strokeOpacity="0.4" strokeWidth="0.9" />
      <path d="M-3,5 L4,5 L5,31 L-4,31 Z" fill="#EFE4D2" opacity="0.85" />
      {/* Head + Shmagh + Black Agal */}
      <circle cx="0" cy="-4" r="5.5" fill="#C99D74" />
      <path d="M-6,-5 C-7,-12 7,-12 7,-5 L9,4 C4,3 0,3 -7,5 Z" fill={shmaghColor} />
      <path d="M-5,-7 C-1,-9 3,-9 6,-7" stroke="#111111" strokeWidth="2.1" strokeLinecap="round" fill="none" />
    </g>
  );
}

/**
 * Grand Illuminated Jordanian Bedouin Tent (Beit Al-Sha'ar) with animated parting entrance curtain & swaying lanterns.
 */
function GrandBedouinTent({
  curtainOpen,
  elapsedSec,
}: {
  curtainOpen: number;
  elapsedSec: number;
}) {
  const swayA = Math.sin(elapsedSec * 1.9) * 4;
  const swayB = Math.cos(elapsedSec * 1.6) * 4;
  const firePulse = 0.85 + Math.sin(elapsedSec * 7.5) * 0.15;
  const leftCurtainShift = -curtainOpen * 54;
  const rightCurtainShift = curtainOpen * 54;

  return (
    <g transform="translate(740, 325)">
      {/* Ambient warm lantern & firelight spill on the sand */}
      <ellipse cx="230" cy="315" rx={230 + curtainOpen * 70} ry="44" fill="url(#tentGroundGlow)" opacity={0.65 + curtainOpen * 0.3} />

      {/* Guy ropes (الأطناب) pegged into the sand */}
      <g stroke="#B87333" strokeOpacity="0.55" strokeWidth="1.6">
        <line x1="35" y1="165" x2="-45" y2="295" />
        <line x1="115" y1="95" x2="10" y2="275" />
        <line x1="425" y1="165" x2="500" y2="298" />
        <line x1="350" y1="95" x2="465" y2="280" />
      </g>

      {/* Tent Interior Warmth Visible Through Entrance */}
      <polygon points="150,295 230,132 310,295" fill="url(#tentInteriorSpill)" />
      {/* Silhouetted interior Sadou carpet and lantern depth */}
      <rect x="172" y="250" width="116" height="45" fill="#7F1D1D" opacity={0.45 + curtainOpen * 0.45} />
      <circle cx="230" cy="205" r={16 + curtainOpen * 12} fill="#FDE047" opacity={0.35 + curtainOpen * 0.45} />

      {/* Main Black & Camel-Hair Woven Canopy (بيت الشعر) */}
      <path
        d="M15,295 L42,162 Q130,126 165,78 L230,50 L295,78 Q330,126 418,162 L445,295 L302,295 L230,136 L158,295 Z"
        fill="#1A120D"
        stroke="#4A2E1B"
        strokeWidth="2.5"
      />
      {/* Woven ridge highlights */}
      <path d="M42,162 Q165,120 230,52 Q295,120 418,162" fill="none" stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="2" />
      <path d="M90,154 L90,295 M370,154 L370,295" stroke="#2D1B10" strokeWidth="4" />

      {/* Traditional Jordanian Sadou Geometric Trim along Tent Eaves */}
      <path
        d="M42,162 Q135,142 230,135 Q325,142 418,162"
        fill="none"
        stroke="#991B1B"
        strokeWidth="7"
      />
      <path
        d="M42,162 Q135,142 230,135 Q325,142 418,162"
        fill="none"
        stroke="#FDE047"
        strokeWidth="2"
        strokeDasharray="8 8"
      />

      {/* Animated Parting Entrance Curtains (ستارة مدخل الخيمة) */}
      <g clipPath="url(#tentDoorClip)">
        <g transform={`translate(${leftCurtainShift}, 0)`}>
          <path d="M148,134 L232,134 L232,296 L142,296 Q152,215 148,134 Z" fill="#2A1610" stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="1.4" />
          <path d="M168,140 L168,294 M194,140 L194,294" stroke="#991B1B" strokeOpacity="0.55" strokeWidth="5" />
        </g>
        <g transform={`translate(${rightCurtainShift}, 0)`}>
          <path d="M228,134 L312,134 Q308,215 318,296 L228,296 Z" fill="#24130D" stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="1.4" />
          <path d="M266,140 L266,294 M292,140 L292,294" stroke="#991B1B" strokeOpacity="0.55" strokeWidth="5" />
        </g>
      </g>

      {/* Brass Hanging Lanterns */}
      <g transform={`translate(76, 165) rotate(${swayA})`}>
        <line x1="0" y1="0" x2="0" y2="16" stroke="#D4AF37" strokeWidth="1.5" />
        <circle cx="0" cy="24" r="22" fill="#F59E0B" opacity={0.28 * firePulse} />
        <rect x="-5" y="16" width="10" height="14" rx="2" fill="#FEF08A" stroke="#B45309" strokeWidth="1.4" />
      </g>
      <g transform={`translate(230, 128) rotate(${swayB * 0.6})`}>
        <line x1="0" y1="0" x2="0" y2="14" stroke="#D4AF37" strokeWidth="1.5" />
        <circle cx="0" cy="22" r="28" fill="#FDE047" opacity={0.36 * firePulse} />
        <rect x="-6" y="14" width="12" height="16" rx="2.5" fill="#FEF08A" stroke="#D4AF37" strokeWidth="1.5" />
      </g>
      <g transform={`translate(384, 165) rotate(${-swayA})`}>
        <line x1="0" y1="0" x2="0" y2="16" stroke="#D4AF37" strokeWidth="1.5" />
        <circle cx="0" cy="24" r="22" fill="#F59E0B" opacity={0.28 * firePulse} />
        <rect x="-5" y="16" width="10" height="14" rx="2" fill="#FEF08A" stroke="#B45309" strokeWidth="1.4" />
      </g>

      {/* Crackling Desert Campfire Pit outside Tent */}
      <g transform="translate(410, 302)">
        <ellipse cx="0" cy="4" rx="24" ry="7" fill="#1C1008" />
        <circle cx="0" cy="-6" r={26 * firePulse} fill="#F97316" opacity="0.28" />
        <path d="M-9,2 Q-4,-16 0,-22 Q5,-14 9,2 Z" fill="#F59E0B" opacity={firePulse} />
        <path d="M-5,2 Q0,-10 0,-15 Q3,-9 5,2 Z" fill="#FEF08A" />
      </g>
    </g>
  );
}

/**
 * Full-Screen Warm Bedouin Tent Interior revealed after the riders pass through the parted curtains.
 */
export function BedouinTentInterior({
  visible,
  elapsedSec,
}: {
  visible: boolean;
  elapsedSec: number;
}) {
  const glowPulse = 0.88 + Math.sin(elapsedSec * 3.1) * 0.12;
  const swayLeft = Math.sin(elapsedSec * 1.4) * 2.5;
  const swayRight = Math.cos(elapsedSec * 1.3) * 2.5;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: visible ? 1 : 0, scale: visible ? 1 : 1.06 }}
      transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed inset-0 z-10 overflow-hidden bg-[#120905] ${visible ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="interiorLanternPool" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#7C2D12" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#090503" stopOpacity="0.96" />
          </radialGradient>
          <pattern id="saduTapestry" width="80" height="40" patternUnits="userSpaceOnUse">
            <rect width="80" height="40" fill="#230E0A" />
            <polygon points="40,4 58,20 40,36 22,20" fill="#991B1B" stroke="#E5B84B" strokeWidth="1.4" />
            <polygon points="40,12 48,20 40,28 32,20" fill="#F5EFE6" />
            <path d="M0,20 L16,4 L16,36 Z M80,20 L64,4 L64,36 Z" fill="#140B07" />
          </pattern>
        </defs>

        {/* Warm Timber & Camel-Hair Canopy Ceiling */}
        <rect width="1600" height="900" fill="url(#interiorLanternPool)" />
        <path d="M0,0 L800,145 L1600,0 L1600,190 L0,190 Z" fill="#160C07" />
        <path d="M0,145 L800,90 L1600,145" fill="none" stroke="#5B3A1E" strokeWidth="8" />

        {/* Back & Side Bedouin Sadou Tapestry Walls */}
        <rect x="0" y="180" width="1600" height="450" fill="url(#saduTapestry)" opacity="0.45" />
        <rect x="0" y="180" width="1600" height="450" fill="url(#interiorLanternPool)" />

        {/* Traditional Ornate Tent Support Pillars */}
        <rect x="190" y="120" width="24" height="530" rx="6" fill="#2A170B" stroke="#D4AF37" strokeOpacity="0.35" />
        <rect x="1386" y="120" width="24" height="530" rx="6" fill="#2A170B" stroke="#D4AF37" strokeOpacity="0.35" />

        {/* Woven Crimson & Gold Majlis Carpet Floor */}
        <polygon points="0,630 1600,630 1600,900 0,900" fill="#3B0D0C" />
        <polygon points="140,655 1460,655 1560,890 40,890" fill="#5C1614" stroke="#E5B84B" strokeWidth="3" />
        <polygon points="220,685 1380,685 1450,865 150,865" fill="none" stroke="#F5EFE6" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="16 10" />

        {/* Traditional Cushioned Floor Seating (المساند والفرش) */}
        <g>
          <rect x="120" y="565" width="380" height="82" rx="14" fill="#7F1D1D" stroke="#D4AF37" strokeOpacity="0.55" strokeWidth="2" />
          <rect x="1100" y="565" width="380" height="82" rx="14" fill="#7F1D1D" stroke="#D4AF37" strokeOpacity="0.55" strokeWidth="2" />
          <rect x="160" y="540" width="90" height="55" rx="12" fill="#991B1B" stroke="#FDE047" strokeOpacity="0.45" />
          <rect x="1350" y="540" width="90" height="55" rx="12" fill="#991B1B" stroke="#FDE047" strokeOpacity="0.45" />
        </g>

        {/* Central Copper Hearth & Arabic Coffee Dallah */}
        <g transform="translate(800, 725)">
          <ellipse cx="0" cy="24" rx="150" ry="30" fill="#120905" stroke="#D4AF37" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx="0" cy="4" r={88 * glowPulse} fill="#F97316" opacity="0.22" />
          {/* Glowing charcoal embers */}
          <ellipse cx="0" cy="14" rx="46" ry="12" fill="#DC2626" opacity="0.7" />
          <circle cx="-14" cy="12" r="5" fill="#FDE047" opacity={glowPulse} />
          <circle cx="12" cy="14" r="4" fill="#F59E0B" opacity={glowPulse} />
          {/* Brass Dallah */}
          <path d="M56,16 C56,-14 68,-30 76,-44 C84,-30 96,-14 96,16 Z" fill="#D4AF37" stroke="#FEF08A" strokeWidth="1.2" />
          <path d="M96,-14 Q112,-24 106,-34" fill="none" stroke="#D4AF37" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M56,-10 Q42,-6 47,8 Q51,14 58,12" fill="none" stroke="#D4AF37" strokeWidth="3" />
          {/* Coffee Finjans */}
          <path d="M-86,10 L-70,10 L-73,22 L-83,22 Z" fill="#F5EFE6" stroke="#D4AF37" strokeWidth="1.2" />
          <path d="M-56,12 L-40,12 L-43,24 L-53,24 Z" fill="#F5EFE6" stroke="#D4AF37" strokeWidth="1.2" />
        </g>

        {/* Swaying Brass Ceiling Lanterns */}
        {[
          { x: 320, y: 120, sway: swayLeft },
          { x: 800, y: 88, sway: swayRight * 0.5 },
          { x: 1280, y: 120, sway: -swayLeft },
        ].map((l, idx) => (
          <g key={idx} transform={`translate(${l.x}, ${l.y}) rotate(${l.sway})`}>
            <line x1="0" y1="0" x2="0" y2="62" stroke="#D4AF37" strokeWidth="2.2" />
            <circle cx="0" cy="86" r={68 * glowPulse} fill="#F59E0B" opacity="0.22" />
            <path d="M-14,62 L14,62 L18,96 L-18,96 Z" fill="#FEF08A" fillOpacity="0.85" stroke="#D4AF37" strokeWidth="2.5" />
            <path d="M-18,96 L0,112 L18,96 Z" fill="#B45309" />
          </g>
        ))}
      </svg>
    </motion.div>
  );
}

/**
 * Primary animated Jordanian Sunset Desert Scene (Dunes, Camels, Bedouin Riders, Grand Tent & Curtain).
 */
export function DesertJourneyScene({ progress, elapsedSec, lightweight }: SceneProgressProps) {
  // Phase mappings across progress [0..1]:
  // 0.00 - 0.14: Desert sunset establishes & wind drifts
  // 0.14 - 0.58: Two riders on camels approach from far dune crest (x: 210->680, scale: 0.25->0.86)
  // 0.58 - 0.65: Camels arrive & kneel smoothly by the tent
  // 0.65 - 0.77: Riders dismount & walk toward tent entrance (x: 685->948)
  // 0.77 - 0.86: Curtain opens & figures step inside
  // 0.86 - 1.00: Camera zooms warmly into tent interior

  const approachT = Math.max(0, Math.min(1, (progress - 0.12) / 0.46));
  const easeApproach = 1 - Math.pow(1 - approachT, 1.35);

  const camelScale = 0.24 + easeApproach * 0.62;
  const camel1X = 225 + easeApproach * 445;
  const camel1Y = 485 + Math.sin(easeApproach * Math.PI * 0.5) * 145;
  const camel2X = camel1X - (42 + easeApproach * 58);
  const camel2Y = camel1Y + (8 + easeApproach * 12);

  const isCamelWalking = progress >= 0.12 && progress < 0.58;
  const kneelFactor =
    progress < 0.58
      ? 0
      : progress < 0.65
        ? Math.min(1, (progress - 0.58) / 0.06)
        : 1;

  const ridersMounted = progress < 0.64;

  const walkToTentT = Math.max(0, Math.min(1, (progress - 0.64) / 0.14));
  const walker1X = 710 + walkToTentT * 245;
  const walker1Y = 638 - walkToTentT * 18;
  const walker2X = 640 + walkToTentT * 285;
  const walker2Y = 644 - walkToTentT * 24;
  const walkerOpacity =
    progress < 0.64
      ? 0
      : progress < 0.8
        ? 1
        : Math.max(0, 1 - (progress - 0.8) / 0.06);

  const curtainOpen =
    progress < 0.75
      ? 0
      : Math.min(1, (progress - 0.75) / 0.08);

  const cameraZoomT = Math.max(0, Math.min(1, (progress - 0.82) / 0.12));
  const cameraScale = lightweight ? 1 : 1 + cameraZoomT * 1.45;
  const exteriorOpacity = progress < 0.86 ? 1 : Math.max(0, 1 - (progress - 0.86) / 0.07);

  const walkCycle = elapsedSec * 5.2;
  const humanWalkCycle = elapsedSec * 7.4;

  return (
    <div
      className="fixed inset-0 z-10 overflow-hidden bg-[#180C06]"
      style={{
        opacity: exteriorOpacity,
        pointerEvents: exteriorOpacity > 0.05 ? 'auto' : 'none',
      }}
    >
      <div
        className="w-full h-full will-change-transform"
        style={{
          transform: `scale(${cameraScale})`,
          transformOrigin: '60% 62%',
          transition: lightweight ? 'opacity 0.6s ease' : undefined,
        }}
      >
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          aria-label="مشهد صحراء الأردن وقت الغروب وخيمة خيمتنا"
        >
          <defs>
            <linearGradient id="jordanSunsetSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B1026" />
              <stop offset="28%" stopColor="#5C2224" />
              <stop offset="56%" stopColor="#C2592B" />
              <stop offset="82%" stopColor="#E69B45" />
              <stop offset="100%" stopColor="#F5CA7B" />
            </linearGradient>

            <radialGradient id="settingSunGlow" cx="30%" cy="48%" r="36%">
              <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.95" />
              <stop offset="24%" stopColor="#FDE047" stopOpacity="0.65" />
              <stop offset="60%" stopColor="#EA580C" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="farDuneGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A65E32" />
              <stop offset="100%" stopColor="#6D371B" />
            </linearGradient>

            <linearGradient id="midDuneGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B4823" />
              <stop offset="100%" stopColor="#46200F" />
            </linearGradient>

            <linearGradient id="nearDuneGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#572A14" />
              <stop offset="100%" stopColor="#1A0C06" />
            </linearGradient>

            <radialGradient id="tentGroundGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.6" />
              <stop offset="55%" stopColor="#B45309" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#1A0C06" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="tentInteriorSpill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE047" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#D97706" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#7C2D12" stopOpacity="0.88" />
            </linearGradient>

            <clipPath id="tentDoorClip">
              <polygon points="150,295 230,132 310,295" />
            </clipPath>
          </defs>

          {/* Sunset Sky & Setting Sun */}
          <rect width="1600" height="900" fill="url(#jordanSunsetSky)" />
          <rect width="1600" height="900" fill="url(#settingSunGlow)" />
          <circle cx="480" cy="432" r="56" fill="#FEF3C7" opacity="0.85" />

          {/* Subtle Evening Desert Stars */}
          <g fill="#FFFBEB" opacity="0.55">
            <circle cx="210" cy="110" r="1.5" />
            <circle cx="430" cy="82" r="1.2" />
            <circle cx="760" cy="68" r="1.7" />
            <circle cx="1090" cy="95" r="1.4" />
            <circle cx="1360" cy="128" r="1.8" />
          </g>

          {/* Distant Wadi Rum Sandstone Mesas & Cliffs */}
          <path
            d="M0,480 L110,415 L175,418 L245,468 L360,462 L440,392 L525,390 L615,465 L860,468 L955,398 L1065,402 L1170,468 L1340,425 L1460,432 L1600,480 L1600,560 L0,560 Z"
            fill="#5E2D1F"
            opacity="0.72"
          />

          {/* Layered Golden Sunset Sand Dunes */}
          <path d="M0,515 Q320,458 680,520 T1600,492 L1600,900 L0,900 Z" fill="url(#farDuneGrad)" />
          <path d="M0,582 Q440,528 890,596 T1600,568 L1600,900 L0,900 Z" fill="url(#midDuneGrad)" />

          {/* Grand Bedouin Tent (seated warmly on the foreground dune ridge) */}
          <GrandBedouinTent curtainOpen={curtainOpen} elapsedSec={elapsedSec} />

          {/* Two Articulated Camels & Bedouin Riders */}
          {progress >= 0.1 && (
            <>
              <g
                transform={`translate(${camel2X}, ${camel2Y}) scale(${camelScale * 0.92})`}
                opacity={Math.min(1, (progress - 0.1) / 0.08)}
              >
                <BedouinCamelUnit
                  walkPhase={walkCycle + 1.2}
                  isWalking={isCamelWalking}
                  kneelFactor={kneelFactor}
                  riderMounted={ridersMounted}
                  variant="companion"
                />
              </g>

              <g
                transform={`translate(${camel1X}, ${camel1Y}) scale(${camelScale})`}
                opacity={Math.min(1, (progress - 0.1) / 0.08)}
              >
                <BedouinCamelUnit
                  walkPhase={walkCycle}
                  isWalking={isCamelWalking}
                  kneelFactor={kneelFactor}
                  riderMounted={ridersMounted}
                  variant="lead"
                />
              </g>
            </>
          )}

          {/* Two Bedouin Figures Walking on Foot Into the Tent Entrance */}
          {walkerOpacity > 0.02 && (
            <>
              <g transform={`translate(${walker2X}, ${walker2Y}) scale(${0.92 - walkToTentT * 0.16})`}>
                <WalkingBedouinFigure walkPhase={humanWalkCycle + 1.4} variant="companion" opacity={walkerOpacity} />
              </g>
              <g transform={`translate(${walker1X}, ${walker1Y}) scale(${0.98 - walkToTentT * 0.18})`}>
                <WalkingBedouinFigure walkPhase={humanWalkCycle} variant="lead" opacity={walkerOpacity} />
              </g>
            </>
          )}

          {/* Foreground Sand Dune Crest Framing Bottom Edge */}
          <path d="M0,740 Q380,680 820,745 T1600,720 L1600,900 L0,900 Z" fill="url(#nearDuneGrad)" opacity="0.92" />
        </svg>
      </div>
    </div>
  );
}
