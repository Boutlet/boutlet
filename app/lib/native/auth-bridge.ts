import { authReturnPath } from '~/lib/auth/auth.api';

export const AUTH_PROTOCOL = 1;
export const AUTH_AVAILABLE_EVENT = 'boutlet:auth:available';
export const AUTH_SYNC_EVENT = 'boutlet:auth:sync';
export const AUTH_REQUEST_EVENT = 'boutlet:auth:request';
export const AUTH_RESULT_EVENT = 'boutlet:auth:result';

type AuthWindow = Window & {
  __BOUTLET_AUTH_PROTOCOL__?: number;
  __BOUTLET_AUTH_PROVIDERS__?: unknown;
  __BOUTLET_AUTH__?: (message: object) => boolean;
};

export function nativeAuthCapabilities() {
  if (typeof window === 'undefined' || window.top !== window)
    return { available: false, googleAvailable: false, appleAvailable: false };
  const bridge = window as AuthWindow;
  const available =
    bridge.__BOUTLET_AUTH_PROTOCOL__ === AUTH_PROTOCOL &&
    typeof bridge.__BOUTLET_AUTH__ === 'function';
  return {
    available,
    googleAvailable:
      available &&
      Array.isArray(bridge.__BOUTLET_AUTH_PROVIDERS__) &&
      bridge.__BOUTLET_AUTH_PROVIDERS__.includes('google'),
    appleAvailable:
      available &&
      Array.isArray(bridge.__BOUTLET_AUTH_PROVIDERS__) &&
      bridge.__BOUTLET_AUTH_PROVIDERS__.includes('apple'),
  };
}

/** The native helper attaches its token; ordinary/older WebViews have no helper. */
export function sendNativeAuth(message: object): boolean {
  if (!nativeAuthCapabilities().available) return false;
  try {
    return (window as AuthWindow).__BOUTLET_AUTH__!(message) !== false;
  } catch {
    return false;
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const ticket = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);

export type MobileAuthPrepare = {
  provider: 'google' | 'apple' | 'naver' | 'email';
  challenge: string;
  returnPath: string;
};
export type MobileAuthComplete = {
  transactionId: string;
  verifier: string;
  code: string;
};
export type NativeAuthRequest =
  | { id: string; action: 'prepare'; payload: MobileAuthPrepare }
  | { id: string; action: 'complete'; payload: MobileAuthComplete }
  | { id: string; action: 'apple-revoked'; payload: { identifier: string } };

export function parseNativeAuthRequest(
  value: unknown,
  origin: string,
): NativeAuthRequest | null {
  if (!record(value) || !id(value.id) || !record(value.payload)) return null;
  const payload = value.payload;
  if (value.action === 'prepare') {
    if (
      !['google', 'apple', 'naver', 'email'].includes(payload.provider as string) ||
      typeof payload.challenge !== 'string' ||
      !/^[a-f0-9]{64}$/.test(payload.challenge)
    )
      return null;
    const path = payload.returnPath ?? '/';
    if (typeof path !== 'string' || path.length > 2048 || !path.startsWith('/'))
      return null;
    try {
      return {
        id: value.id,
        action: 'prepare',
        payload: {
          provider: payload.provider as MobileAuthPrepare['provider'],
          challenge: payload.challenge,
          returnPath: authReturnPath(path, origin),
        },
      };
    } catch {
      return null;
    }
  }
  if (
    value.action === 'apple-revoked' &&
    typeof payload.identifier === 'string' &&
    /^[A-Za-z0-9_.-]{1,255}$/.test(payload.identifier)
  )
    return {
      id: value.id,
      action: 'apple-revoked',
      payload: { identifier: payload.identifier },
    };
  if (
    value.action === 'complete' &&
    ticket(payload.transactionId) &&
    ticket(payload.code) &&
    typeof payload.verifier === 'string' &&
    /^[A-Za-z0-9_-]{43,128}$/.test(payload.verifier)
  )
    return {
      id: value.id,
      action: 'complete',
      payload: {
        transactionId: payload.transactionId,
        verifier: payload.verifier,
        code: payload.code,
      },
    };
  return null;
}

export type NativeAuthResult = {
  requestId: string;
  status: 'completed' | 'cancelled' | 'failed';
};

export function parseNativeAuthResult(value: unknown): NativeAuthResult | null {
  return record(value) &&
    id(value.requestId) &&
    ['completed', 'cancelled', 'failed'].includes(value.status as string)
    ? { requestId: value.requestId, status: value.status as NativeAuthResult['status'] }
    : null;
}
