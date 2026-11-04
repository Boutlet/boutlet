import { parseActivityQuery } from '~/lib/activity/queries';

export const PUSH_PROTOCOL = 1;
export const PUSH_NATIVE_EVENT = 'boutlet:push:native';
export const PUSH_READY_EVENT = 'boutlet:push:ready';
export const PUSH_SYNC_EVENT = 'boutlet:push:sync';

/** Generation is a race guard, never an authentication credential. */
export function createPushGeneration(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function')
    return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function')
    globalThis.crypto.getRandomValues(bytes);
  else
    for (let index = 0; index < bytes.length; index++)
      bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export type PushPermission =
  | 'UNKNOWN'
  | 'NOT_DETERMINED'
  | 'GRANTED'
  | 'DENIED'
  | 'PROVISIONAL'
  | 'EPHEMERAL';
export type NativePushState = {
  type: 'state';
  generation: string;
  supported: boolean;
  installationId: string;
  projectId: string;
  environment: 'DEVELOPMENT' | 'PREVIEW' | 'PRODUCTION';
  platform: 'IOS' | 'ANDROID';
  permissionStatus: PushPermission;
  canAskAgain: boolean;
  expoToken?: string;
  appVersion?: string;
  appBuildNumber?: string;
  error?: 'configuration' | 'unavailable' | 'registration_failed';
};
export type NativePushNotification = {
  type: 'notification';
  generation: string;
  eventId: string;
  notificationId: string;
  interaction: 'received' | 'tap';
};
export type NativePushEvent = NativePushState | NativePushNotification;
export type PushAction = 'context' | 'register' | 'open-settings' | 'ack';
type PushWindow = Window & {
  __BOUTLET_PUSH_PROTOCOL__?: number;
  __BOUTLET_PUSH__?: (action: PushAction, payload: object) => unknown;
};

export function hasNativePushBridge(): boolean {
  if (typeof window === 'undefined' || window.top !== window) return false;
  const bridge = window as PushWindow;
  return (
    bridge.__BOUTLET_PUSH_PROTOCOL__ === PUSH_PROTOCOL &&
    typeof bridge.__BOUTLET_PUSH__ === 'function'
  );
}

/** The native-injected helper closes over its bridge token; never use the raw bridge. */
export function sendPushAction(action: PushAction, payload: object): boolean {
  if (!hasNativePushBridge()) return false;
  try {
    return (window as PushWindow).__BOUTLET_PUSH__!(action, payload) !== false;
  } catch {
    return false;
  }
}

const id = (value: unknown) =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const uuid = (value: unknown) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const version = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.length <= 32);

export function hasNativePushScope(state: NativePushState): boolean {
  return uuid(state.installationId) && uuid(state.projectId);
}

export function parseNativePushEvent(value: unknown): NativePushEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (!uuid(data.generation)) return null;
  if (data.type === 'notification') {
    return id(data.eventId) &&
      id(data.notificationId) &&
      (data.interaction === 'received' || data.interaction === 'tap')
      ? (data as NativePushNotification)
      : null;
  }
  if (
    data.type !== 'state' ||
    typeof data.supported !== 'boolean' ||
    !(uuid(data.installationId) || (data.error && data.installationId === '')) ||
    // An unconfigured build still reports state, but can never register a token.
    !(
      uuid(data.projectId) ||
      ((data.supported === false || data.error) && data.projectId === '')
    ) ||
    !['DEVELOPMENT', 'PREVIEW', 'PRODUCTION'].includes(data.environment as string) ||
    !['IOS', 'ANDROID'].includes(data.platform as string) ||
    ![
      'UNKNOWN',
      'NOT_DETERMINED',
      'GRANTED',
      'DENIED',
      'PROVISIONAL',
      'EPHEMERAL',
    ].includes(data.permissionStatus as string) ||
    typeof data.canAskAgain !== 'boolean' ||
    !version(data.appVersion) ||
    !version(data.appBuildNumber) ||
    (data.expoToken !== undefined &&
      (typeof data.expoToken !== 'string' ||
        !/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/.test(data.expoToken))) ||
    (data.error !== undefined &&
      !['configuration', 'unavailable', 'registration_failed'].includes(
        data.error as string,
      ))
  )
    return null;
  return data as NativePushState;
}

/** Only a server-resolved application destination may be opened from a push tap. */
export function pushNotificationPath(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.includes('\\') ||
    [...value].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  )
    return '/notifications';
  try {
    const url = new URL(value, 'https://push.boutlet.invalid');
    if (
      !value.startsWith('/') ||
      url.origin !== 'https://push.boutlet.invalid' ||
      !/^\/(?:activity\/?|notifications\/?|posts\/[^/]+(?:\/[^/]+)?\/?|channels\/[^/]+\/?)$/.test(
        url.pathname,
      )
    )
      return '/notifications';
    if (
      /^\/activity\/?$/.test(url.pathname) &&
      (!parseActivityQuery(url.searchParams) ||
        [...url.searchParams.keys()].some(
          (key) =>
            !['season', 'tab', 'status', 'page', 'submissionId', 'rewardId'].includes(
              key,
            ),
        ))
    )
      return '/notifications';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/notifications';
  }
}
