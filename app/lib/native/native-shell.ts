import { stripSitePathLanguage } from '~/lib/i18n/site-path';

import { isPostDetailPathname } from './mobile-navigation';

export const NATIVE_SHELL_READY = 'boutlet:native-shell-ready';
export const NATIVE_SHELL_REQUEST = 'boutlet:request-native-shell';
export const NATIVE_SHELL_ACTION = 'boutlet:native-shell-action';
export const NATIVE_SHELL_OPENED = 'boutlet:native-shell-opened';
export const NATIVE_SHELL_CLOSED = 'boutlet:native-shell-closed';
export const NATIVE_PROFILE_ACTION = 'boutlet:native-profile-action';
export const SHELL_ACTIONS = [
  'leaderboard',
  'activity',
  'bookmarks',
  'markets',
  'compose',
  'login',
  'profile-edit',
  'wallets',
  'blocked-users',
  'account-delete',
  'switch-account',
  'logout',
  'set-theme',
  'set-language',
  'set-currency',
  'push-enable',
  'push-comments',
  'push-mentions',
  'push-channels',
  'push-recruitments',
  'push-rewards',
  'push-retry',
  'push-request-permission',
  'push-system-settings',
] as const;
export type ActionId = (typeof SHELL_ACTIONS)[number];
export type ShellSurface = 'main-menu' | 'profile-menu' | 'push-settings';
export type ShellIcon =
  | 'leaderboard'
  | 'activity'
  | 'bookmark'
  | 'market'
  | 'compose'
  | 'profile'
  | 'wallet'
  | 'block'
  | 'settings'
  | 'theme'
  | 'language'
  | 'currency'
  | 'logout'
  | 'account'
  | 'bell';
export type ShellItem = { id: ActionId; label: string; icon: ShellIcon; group: number };
export type ShellSnapshot = {
  routeKey: string;
  sessionKey: string;
  url: string;
  language: 'ko' | 'en' | 'ja';
  theme: 'light' | 'dark';
  currency: string;
  viewer: null | { handle: string; displayName: string; avatarUrl: string | null };
  loginAvailable?: boolean;
  mainMenu: ShellItem[];
  profileMenu: ShellItem[];
  push: {
    ready: boolean;
    available: boolean;
    authenticated: boolean;
    busy: boolean;
    error: boolean;
    enabled: boolean;
    permissionRequestAvailable?: boolean;
    categories?: {
      comments: boolean;
      mentions: boolean;
      channels: boolean;
      recruitments?: boolean;
      rewards?: boolean;
    };
    permissionStatus:
      | 'UNKNOWN'
      | 'NOT_DETERMINED'
      | 'GRANTED'
      | 'DENIED'
      | 'PROVISIONAL'
      | 'EPHEMERAL';
    supported: boolean;
  };
};
export type ShellAction = {
  requestId: string;
  routeKey: string;
  sessionKey: string;
  id: ActionId;
  value?: string | boolean;
};
type Bridge = {
  protocol: 1;
  send: (message: { action: string; payload: object }) => boolean;
};
function bridge(): Bridge | null {
  if (typeof window === 'undefined' || window.top !== window) return null;
  const value = (window as Window & { __boutletNativeShell?: Bridge })
    .__boutletNativeShell;
  return value?.protocol === 1 && typeof value.send === 'function' ? value : null;
}
export const hasNativeShell = () => bridge() !== null;
export function sendNativeShell(
  action: 'state' | 'open' | 'result' | 'reset',
  payload: object,
) {
  try {
    return bridge()?.send({ action, payload }) === true;
  } catch {
    return false;
  }
}
export function parseShellAction(value: unknown): ShellAction | null {
  if (!value || typeof value !== 'object') return null;
  const action = value as Record<string, unknown>;
  if (
    !['requestId', 'routeKey', 'sessionKey'].every(
      (key) =>
        typeof action[key] === 'string' &&
        (action[key] as string).length > 0 &&
        (action[key] as string).length <= 200,
    )
  )
    return null;
  if (!SHELL_ACTIONS.includes(action.id as ActionId)) return null;
  if (
    ['login', 'push-request-permission'].includes(action.id as string) &&
    action.value !== undefined
  )
    return null;
  if (
    [
      'push-enable',
      'push-comments',
      'push-mentions',
      'push-channels',
      'push-recruitments',
      'push-rewards',
    ].includes(action.id as string) &&
    typeof action.value !== 'boolean'
  )
    return null;
  if (
    action.value !== undefined &&
    typeof action.value !== 'boolean' &&
    typeof action.value !== 'string'
  )
    return null;
  if (typeof action.value === 'string' && action.value.length > 100) return null;
  return {
    requestId: action.requestId as string,
    routeKey: action.routeKey as string,
    sessionKey: action.sessionKey as string,
    id: action.id as ActionId,
    ...(action.value !== undefined ? { value: action.value as string | boolean } : {}),
  };
}
export function isCurrentShellAction(
  action: ShellAction,
  snapshot: Pick<ShellSnapshot, 'routeKey' | 'sessionKey'>,
) {
  return (
    action.routeKey === snapshot.routeKey && action.sessionKey === snapshot.sessionKey
  );
}
export function appHeaderKind(pathname: string, viewerHandle?: string | null) {
  const path =
    stripSitePathLanguage(pathname.split(/[?#]/, 1)[0]).replace(/\/+$/, '') || '/';
  if (
    path === '/channels' ||
    path === '/notifications' ||
    path === '/compose' ||
    /^\/(?:en\/|ja\/|ko\/)?explore(?:\/|$)/.test(path)
  )
    return 'none';
  if (
    path === '/' ||
    ['/leaderboard', '/activity', '/bookmarks', '/markets'].includes(path)
  )
    return 'main';
  if (/^\/channels\/[^/]+$/.test(path)) return 'channel';
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    /* Retain a malformed path for safe back navigation. */
  }
  if (
    viewerHandle &&
    (decoded === `/@${viewerHandle}` || decoded.startsWith(`/@${viewerHandle}/`))
  )
    return 'profile';
  if (
    isPostDetailPathname(path) ||
    path.startsWith('/compose') ||
    path.startsWith('/@') ||
    path.startsWith('/posts/')
  )
    return 'back';
  return 'back';
}
