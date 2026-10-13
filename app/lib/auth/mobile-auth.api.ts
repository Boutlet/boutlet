import { safeFetch, throwIfAborted, withTimeoutSignal } from '~/lib/fetch';
import type { MobileAuthComplete, MobileAuthPrepare } from '~/lib/native/auth-bridge';

import { AuthError, authReturnPath } from './auth.api';

export type PreparedMobileAuth = {
  transactionId: string;
  nonce: string;
  startUrl?: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

async function post(path: string, body: object, signal: AbortSignal) {
  throwIfAborted(signal);
  const timeout = withTimeoutSignal(20_000, signal);
  try {
    const response = await safeFetch<unknown>(path, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: timeout.signal,
    });
    throwIfAborted(signal);
    if (timeout.timedOut) throw new AuthError('AUTH_REQUEST_TIMEOUT');
    if (!response.ok) {
      const data = response.data;
      const message = isRecord(data) && isRecord(data.error) ? data.error.message : null;
      const code = isRecord(data) && isRecord(data.error) ? data.error.code : null;
      throw new AuthError(
        code === 'APPLE_PUBLIC_EMAIL_REQUIRED' ||
          message === 'APPLE_PUBLIC_EMAIL_REQUIRED'
          ? 'APPLE_PUBLIC_EMAIL_REQUIRED'
          : response.status === 403
            ? message === 'Use the sign-in method already linked to this account'
              ? 'AUTH_ACCOUNT_LINK_REQUIRED'
              : 'AUTH_FORBIDDEN'
            : response.status === 400
              ? 'AUTH_INVALID_INPUT'
              : 'AUTH_REQUEST_FAILED',
      );
    }
    if (!isRecord(response.data)) throw new AuthError('AUTH_INVALID_RESPONSE');
    return response.data;
  } finally {
    timeout.cancel();
  }
}

export async function prepareMobileAuth(
  body: MobileAuthPrepare,
  signal: AbortSignal,
): Promise<PreparedMobileAuth> {
  const data = await post('/auth/mobile/transactions', body, signal);
  if (
    typeof data.transactionId !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(data.transactionId) ||
    typeof data.nonce !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.nonce) ||
    (data.startUrl !== undefined && typeof data.startUrl !== 'string')
  )
    throw new AuthError('AUTH_INVALID_RESPONSE');
  return {
    transactionId: data.transactionId,
    nonce: data.nonce,
    ...(typeof data.startUrl === 'string' && { startUrl: data.startUrl }),
  };
}

export async function completeMobileAuth(
  body: MobileAuthComplete,
  signal: AbortSignal,
): Promise<{ redirect: string }> {
  const data = await post('/auth/mobile/complete', body, signal);
  if (typeof data.redirect !== 'string') throw new AuthError('AUTH_INVALID_RESPONSE');
  // Server sets the WebView's HttpOnly session cookie. No credential goes to JS/native.
  return { redirect: authReturnPath(data.redirect, window.location.origin) };
}

export const mobileAuthApi = {
  prepare: prepareMobileAuth,
  complete: completeMobileAuth,
  revokeAppleSession,
};

export async function revokeAppleSession(
  body: { identifier: string },
  signal: AbortSignal,
): Promise<{ revoked: boolean }> {
  const data = await post('/auth/mobile/apple/session/revoke', body, signal);
  if (typeof data.revoked !== 'boolean') throw new AuthError('AUTH_INVALID_RESPONSE');
  return { revoked: data.revoked };
}
