import { safeFetch, throwIfAborted, withTimeoutSignal } from '~/lib/fetch';

export type AuthLanguage = 'ko' | 'en' | 'ja';
export type OAuthProvider = 'google' | 'naver';
export type EmailCodeChallenge = {
  ok: true;
  mode: 'code';
  email: string;
  requestId: string;
  expiresIn: number;
  resendAfter: number;
};
export class AuthError extends Error {
  constructor(
    public code: string,
    public retryAfter = 0,
  ) {
    super(code);
    this.name = 'AuthError';
  }
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const AUTH_REQUEST_TIMEOUT_MS = 15_000;
const EMAIL_SEND_TIMEOUT_MS = 90_000;

async function request(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  timeoutMs = AUTH_REQUEST_TIMEOUT_MS,
) {
  throwIfAborted(signal);
  const timeout = withTimeoutSignal(timeoutMs, signal);
  try {
    const response = await safeFetch<unknown>(path, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'include',
      cache: 'no-store',
      signal: timeout.signal,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    // Closing the login UI invalidates the result even if the deadline also elapsed.
    throwIfAborted(signal);
    // Includes aborts during response.text(), which safeFetch returns as a failure.
    // Do not accept a late 200 response from a transport that ignored cancellation.
    if (timeout.timedOut) throw new AuthError('AUTH_REQUEST_TIMEOUT');
    if (!response.ok) {
      const data = response.data;
      const message = isRecord(data) && isRecord(data.error) ? data.error.message : null;
      const retryAfter = Number(response.headers?.get('Retry-After'));
      throw new AuthError(
        response.status === 429
          ? 'EMAIL_CODE_RATE_LIMITED'
          : typeof message === 'string' &&
              /^EMAIL_CODE_(INVALID|EXPIRED|LOCKED|SEND_FAILED)$/.test(message)
            ? message
            : response.status === 403
              ? 'AUTH_FORBIDDEN'
              : response.status === 400
                ? 'AUTH_INVALID_INPUT'
                : 'AUTH_REQUEST_FAILED',
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.ceil(retryAfter)
          : response.status === 429
            ? 60
            : 0,
      );
    }
    if (!isRecord(response.data)) throw new AuthError('AUTH_INVALID_RESPONSE');
    return response.data;
  } finally {
    timeout.cancel();
  }
}

export async function sendEmailCode(
  input: {
    email: string;
    finalRedirect?: string;
    lang?: AuthLanguage;
  },
  signal?: AbortSignal,
): Promise<EmailCodeChallenge> {
  const data = await request(
    '/auth/email',
    {
      ...input,
      email: input.email.trim().toLowerCase(),
      client: 'web',
    },
    signal,
    EMAIL_SEND_TIMEOUT_MS,
  );
  if (
    data.ok !== true ||
    data.mode !== 'code' ||
    typeof data.email !== 'string' ||
    typeof data.requestId !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(data.requestId) ||
    typeof data.expiresIn !== 'number' ||
    !Number.isInteger(data.expiresIn) ||
    data.expiresIn < 0 ||
    typeof data.resendAfter !== 'number' ||
    !Number.isInteger(data.resendAfter) ||
    data.resendAfter < 0
  )
    throw new AuthError('AUTH_INVALID_RESPONSE');
  return data as EmailCodeChallenge;
}

/** Only same-origin application paths may be used after email verification. */
export function authReturnPath(value: string, origin: string) {
  const url = new URL(value, origin);
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    /^\/(auth|api|app\/auth)(\/|$)/.test(url.pathname)
  )
    throw new AuthError('AUTH_INVALID_RESPONSE');
  return `${url.pathname}${url.search}${url.hash}`;
}

export async function verifyEmailCode(
  input: {
    email: string;
    requestId: string;
    code: string;
  },
  signal?: AbortSignal,
): Promise<{ redirect: string }> {
  if (!/^[0-9]{6}$/.test(input.code)) throw new AuthError('EMAIL_CODE_INVALID');
  const data = await request('/auth/email/code/verify', input, signal);
  if (typeof data.redirect !== 'string') throw new AuthError('AUTH_INVALID_RESPONSE');
  return { redirect: data.redirect };
}

export async function startOAuth(
  provider: OAuthProvider,
  finalRedirect: string,
  signal?: AbortSignal,
) {
  const data = await request(
    `/auth/${provider}?${new URLSearchParams({ finalRedirect })}`,
    undefined,
    signal,
  );
  if (typeof data.redirect !== 'string') throw new AuthError('AUTH_INVALID_RESPONSE');
  const url = new URL(data.redirect);
  const host = provider === 'google' ? 'accounts.google.com' : 'nid.naver.com';
  if (url.protocol !== 'https:' || url.hostname !== host || url.username || url.password)
    throw new AuthError('AUTH_INVALID_RESPONSE');
  return url.href;
}

/** Invalidate the server session; only an explicit JSON success completes logout. */
export async function logout() {
  const timeout = withTimeoutSignal(AUTH_REQUEST_TIMEOUT_MS);
  try {
    const response = await safeFetch<unknown>('/auth/me', {
      method: 'DELETE',
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal: timeout.signal,
    });
    if (timeout.timedOut) throw new AuthError('AUTH_REQUEST_TIMEOUT');
    if (!response.ok) throw new AuthError('AUTH_REQUEST_FAILED');
    if (!isRecord(response.data) || response.data.ok !== true)
      throw new AuthError('AUTH_INVALID_RESPONSE');
  } finally {
    timeout.cancel();
  }
}
