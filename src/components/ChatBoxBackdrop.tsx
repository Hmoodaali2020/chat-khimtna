import React from 'react';
import { withBasePath } from '../lib/routes';

export const DEFAULT_CHAT_BG_COLOR = '#FFFFFF';
export const DEFAULT_CHAT_BG_IMAGE = '/images/tent-chat-backdrop.jpg';
export const DEFAULT_CHAT_BG_OPACITY = 16;

export const CHAT_BACKDROP_PRESETS = [
  { label: 'خيمة الضيافة الذهبية (شفافة)', url: '/images/tent-chat-backdrop.jpg' },
  { label: 'خيمة القمر والنجوم', url: '/src/assets/images/hero_starry_tent_1796823663362.jpg' },
  { label: 'خيمة الكثبان الذهبية', url: '/src/assets/images/hero_golden_dunes_1796823700060.jpg' },
  { label: 'سوالف السمر والفوانيس', url: '/src/assets/images/tent_night_camp_1796827651153.jpg' },
];

export function isLightBackgroundHex(color?: string): boolean {
  const hex = (color || DEFAULT_CHAT_BG_COLOR).trim().replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(hex)) return true;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.52;
}

export function sanitizeReadableColorOnChatSurface(color: string | undefined, isLightSurface: boolean): string | undefined {
  if (!color || !/^#[0-9A-Fa-f]{6}$/.test(color.trim())) return undefined;
  const clean = color.trim().toUpperCase();
  const hex = clean.slice(1);
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isLightSurface) {
    // Reject white/cream/pale colors on white message boxes so messages never vanish
    if (lum > 0.62) return undefined;
    return clean;
  }
  if (lum < 0.25) return undefined;
  return clean;
}

function resolveImageSrc(url?: string): string {
  const clean = (url || DEFAULT_CHAT_BG_IMAGE).trim();
  if (!clean) return withBasePath(DEFAULT_CHAT_BG_IMAGE);
  if (/^https?:\/\//i.test(clean) || clean.startsWith('data:')) return clean;
  return withBasePath(clean.startsWith('/') ? clean : `/${clean}`);
}

interface ChatBoxBackdropProps {
  bgColor?: string;
  bgImage?: string;
  opacityPercent?: number;
  enabled?: boolean;
  compact?: boolean;
}

/**
 * Renders the configurable white (or Admin-customized) background surface
 * with a crisp transparent Arabian Tent watermark layer for Public & Private chat boxes.
 */
export function ChatBoxBackdrop({
  bgColor,
  bgImage,
  opacityPercent,
  enabled = true,
  compact = false,
}: ChatBoxBackdropProps) {
  const resolvedColor = bgColor && /^#[0-9A-Fa-f]{6}$/.test(bgColor.trim()) ? bgColor.trim() : DEFAULT_CHAT_BG_COLOR;
  const isLight = isLightBackgroundHex(resolvedColor);
  const pct = Math.max(0, Math.min(65, Number.isFinite(Number(opacityPercent)) ? Number(opacityPercent) : DEFAULT_CHAT_BG_OPACITY));
  const resolvedImg = resolveImageSrc(bgImage);

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      style={{ backgroundColor: resolvedColor }}
      aria-hidden="true"
    >
      {enabled && resolvedImg && (
        <img
          src={resolvedImg}
          alt=""
          className={`w-full h-full object-center ${
            compact ? 'object-contain scale-105' : 'object-contain sm:object-cover'
          }`}
          style={{
            opacity: pct / 100,
            mixBlendMode: isLight ? 'multiply' : 'screen',
          }}
        />
      )}
      {isLight ? (
        <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-[#FFF9EE]/35" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/55" />
      )}
    </div>
  );
}
