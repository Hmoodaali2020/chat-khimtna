import type { PageId } from '../types/kheimtna';

const ADMIN_PATH_TO_PAGE: Record<string, PageId> = {
  '': 'admin-overview',
  moderators: 'admin-moderators',
  rooms: 'admin-rooms',
  users: 'admin-users',
  radio: 'admin-radio',
  gifts: 'admin-gifts',
  badges: 'admin-badges',
  levels: 'admin-levels',
  effects: 'admin-effects',
  competitions: 'admin-competitions',
  ads: 'admin-ads',
  home: 'admin-home-content',
  themes: 'admin-themes',
  support: 'admin-support',
  broadcast: 'admin-broadcast',
  logs: 'admin-logs',
};

const PAGE_TO_ADMIN_PATH: Partial<Record<PageId, string>> = {
  'admin-overview': '/admin',
  'admin-moderators': '/admin/moderators',
  'admin-rooms': '/admin/rooms',
  'admin-users': '/admin/users',
  'admin-radio': '/admin/radio',
  'admin-gifts': '/admin/gifts',
  'admin-badges': '/admin/badges',
  'admin-levels': '/admin/levels',
  'admin-effects': '/admin/effects',
  'admin-competitions': '/admin/competitions',
  'admin-ads': '/admin/ads',
  'admin-home-content': '/admin/home',
  'admin-themes': '/admin/themes',
  'admin-support': '/admin/support',
  'admin-broadcast': '/admin/broadcast',
  'admin-logs': '/admin/logs',
};

export interface ParsedRoute {
  page: PageId;
  roomId?: number;
  profileUsername?: string;
}

export function stripBasePath(pathname: string): string {
  const base = ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/').replace(/\/+$/, '');
  const raw = pathname || '/';
  if (base && base !== '/' && raw.startsWith(base)) {
    const rest = raw.slice(base.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return raw;
}

export function withBasePath(routePath: string): string {
  const base = ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/').replace(/\/+$/, '');
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  if (base && base !== '/') {
    return normalized === '/' ? `${base}/` : `${base}${normalized}`;
  }
  return normalized;
}

export function parsePathToRoute(pathname: string): ParsedRoute {
  const clean = (stripBasePath(pathname) || '/').replace(/\/+$/, '') || '/';

  if (clean === '/') return { page: 'hero' };
  if (clean === '/login') return { page: 'login' };
  if (clean === '/register') return { page: 'register' };
  if (clean === '/rooms') return { page: 'rooms' };
  if (clean === '/chat') return { page: 'chat', roomId: 1 };
  if (clean === '/radio') return { page: 'radio' };
  if (clean === '/store') return { page: 'store' };
  if (clean === '/gifts') return { page: 'gifts' };
  if (clean === '/tasks') return { page: 'tasks' };
  if (clean === '/badges') return { page: 'badges' };
  if (clean === '/levels') return { page: 'levels' };
  if (clean === '/top' || clean === '/leaderboards') return { page: 'leaderboards' };
  if (clean === '/contests' || clean === '/competitions') return { page: 'competitions' };
  if (clean === '/friends') return { page: 'friends' };
  if (clean === '/me' || clean === '/profile') return { page: 'profile' };
  if (clean === '/alerts' || clean === '/notifications') return { page: 'notifications' };
  if (clean === '/pm') return { page: 'pm' };
  if (clean === '/contact' || clean === '/support') return { page: 'contact-admin' };
  if (clean === '/settings') return { page: 'settings' };
  if (clean === '/privacy') return { page: 'legal-privacy' };
  if (clean === '/terms') return { page: 'legal-terms' };
  if (clean === '/refund') return { page: 'legal-refund' };
  if (clean === '/disclaimer') return { page: 'legal-disclaimer' };

  // Short room URL: /r/12 or /room/12
  const roomMatch = clean.match(/^\/(?:r|room)\/(\d+)$/);
  if (roomMatch) {
    const rid = Number(roomMatch[1]);
    if (Number.isInteger(rid) && rid > 0) {
      return { page: 'chat', roomId: rid };
    }
  }

  // Short profile URL: /@username or /u/username
  if (clean.startsWith('/@') && clean.length > 2) {
    try {
      return { page: 'profile', profileUsername: decodeURIComponent(clean.slice(2)) };
    } catch {
      return { page: 'profile', profileUsername: clean.slice(2) };
    }
  }
  if (clean.startsWith('/u/') && clean.length > 3) {
    try {
      return { page: 'profile', profileUsername: decodeURIComponent(clean.slice(3)) };
    } catch {
      return { page: 'profile', profileUsername: clean.slice(3) };
    }
  }

  // Admin sub-routes: /admin or /admin/:section
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    const sub = clean === '/admin' ? '' : clean.slice('/admin/'.length);
    const adminPage = ADMIN_PATH_TO_PAGE[sub];
    return { page: adminPage || 'admin-overview' };
  }

  return { page: 'hero' };
}

export function buildPathFromRoute(
  page: PageId,
  opts?: { roomId?: number; profileUsername?: string | null }
): string {
  const adminPath = PAGE_TO_ADMIN_PATH[page];
  if (adminPath) return adminPath;

  switch (page) {
    case 'hero':
      return '/';
    case 'login':
      return '/login';
    case 'register':
      return '/register';
    case 'rooms':
      return '/rooms';
    case 'chat':
      return `/r/${opts?.roomId && opts.roomId > 0 ? opts.roomId : 1}`;
    case 'radio':
      return '/radio';
    case 'store':
      return '/store';
    case 'gifts':
      return '/gifts';
    case 'tasks':
      return '/tasks';
    case 'badges':
      return '/badges';
    case 'levels':
      return '/levels';
    case 'leaderboards':
      return '/top';
    case 'competitions':
      return '/contests';
    case 'friends':
      return '/friends';
    case 'profile':
      return opts?.profileUsername ? `/@${encodeURIComponent(opts.profileUsername)}` : '/me';
    case 'notifications':
      return '/alerts';
    case 'pm':
      return '/pm';
    case 'contact-admin':
      return '/contact';
    case 'settings':
      return '/settings';
    case 'legal-privacy':
      return '/privacy';
    case 'legal-terms':
      return '/terms';
    case 'legal-refund':
      return '/refund';
    case 'legal-disclaimer':
      return '/disclaimer';
    default:
      return '/';
  }
}

export function getPublicOrigin(siteSettings?: Record<string, string>): string {
  const custom = (siteSettings?.public_site_url || '').trim();
  if (custom) {
    try {
      const parsed = new URL(custom.startsWith('http') ? custom : `https://${custom}`);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // fall through to window.location.origin
    }
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function buildShortShareUrl(
  page: PageId,
  opts?: { roomId?: number; profileUsername?: string | null; siteSettings?: Record<string, string> }
): string {
  const origin = getPublicOrigin(opts?.siteSettings);
  const path = withBasePath(buildPathFromRoute(page, opts));
  return origin ? `${origin}${path === '/' ? '' : path}` : path;
}
