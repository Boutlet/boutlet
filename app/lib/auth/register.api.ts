import { ValidityStatus } from '~/common/constants';
import {
  CONTAINS_HANGUL_JAMO_REGEX,
  NO_CONSECUTIVE_UNDERSCORES,
  START_LETTER_REGEX,
  START_WITH_EN_LETTER,
  USER_HANDLE_REGEX,
  USER_NAME_REGEX,
} from '~/common/regex';
import { safeFetch, throwIfAborted, withTimeoutSignal } from '~/lib/fetch';

export const HANDLE_NOT_ALLOWED = 'this handle is not allowed';

export type RegisterProvider = 'google' | 'apple' | 'naver' | 'email';
export type RegisterSession = {
  email: string;
  provider: RegisterProvider;
};

export class RegisterError extends Error {
  constructor(public code: 'not-allowed' | 'invalid') {
    super(code);
    this.name = 'RegisterError';
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export function normalizeHandle(value: unknown) {
  return text(value).trim().toLowerCase();
}

export function nameError(value: unknown) {
  const name = text(value).trim();
  if (!name) return ValidityStatus.VALUE_MISSING;
  if (name.length < 2) return ValidityStatus.TOO_SHORT;
  if (name.length > 20) return ValidityStatus.TOO_LONG;
  if (START_LETTER_REGEX.test(name) === false) return ValidityStatus.START_WITH_LETTER;
  if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) return ValidityStatus.PATTERN_MISMATCH;
  if (USER_NAME_REGEX.test(name) === false) return ValidityStatus.PATTERN_MISMATCH;
  return null;
}

export function handleFormatError(value: unknown) {
  const handle = normalizeHandle(value);
  if (!handle) return ValidityStatus.VALUE_MISSING;
  if (handle.length < 3) return ValidityStatus.TOO_SHORT;
  if (handle.length > 20) return ValidityStatus.TOO_LONG;
  if (START_WITH_EN_LETTER.test(handle) === false)
    return ValidityStatus.START_WITH_LETTER;
  if (NO_CONSECUTIVE_UNDERSCORES.test(handle))
    return ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES;
  if (USER_HANDLE_REGEX.test(handle) === false) return ValidityStatus.PATTERN_MISMATCH;
  return null;
}

export function errorMessage(data: unknown) {
  if (!isRecord(data) || !isRecord(data.error)) return null;
  return typeof data.error.message === 'string' ? data.error.message : null;
}

/** Map auth-server handle validation text onto the field error codes. */
export function mapHandleError(message: string | null) {
  if (!message) return ValidityStatus.UNKNOWN_ERROR;
  if (message.includes('must NOT have fewer than')) return ValidityStatus.TOO_SHORT;
  if (message.includes('must NOT have more than')) return ValidityStatus.TOO_LONG;
  if (message.includes('must match pattern')) return ValidityStatus.PATTERN_MISMATCH;
  if (
    message === ValidityStatus.START_WITH_LETTER ||
    message === ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES ||
    message === HANDLE_NOT_ALLOWED
  )
    return message;
  return message;
}

async function authFetch(path: string, init: RequestInit, signal?: AbortSignal) {
  throwIfAborted(signal);
  const timeout = withTimeoutSignal(15_000, signal);
  try {
    const response = await safeFetch<unknown>(path, {
      credentials: 'include',
      cache: 'no-store',
      ...init,
      signal: timeout.signal,
    });
    throwIfAborted(signal);
    if (timeout.timedOut) return { ok: false as const };
    return response;
  } finally {
    timeout.cancel();
  }
}

export async function checkHandle(value: unknown, signal?: AbortSignal) {
  const handle = normalizeHandle(value);
  const format = handleFormatError(handle);
  if (format) return format;
  const query = new URLSearchParams({ handle });
  const response = await authFetch(
    `/auth/register/check-handle?${query}`,
    { method: 'GET' },
    signal,
  );
  if (!response.ok) return mapHandleError(errorMessage(response.data));
  if (!isRecord(response.data) || typeof response.data.available !== 'boolean')
    return ValidityStatus.UNKNOWN_ERROR;
  return response.data.available ? null : ValidityStatus.ALREADY_TAKEN;
}

export async function registerAccount(
  input: { name: string; handle: string },
  signal?: AbortSignal,
) {
  const response = await authFetch(
    '/auth/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: input.name.trim(),
        handle: normalizeHandle(input.handle),
        agreeTermsAndPrivacy: true,
      }),
    },
    signal,
  );
  if (!response.ok) {
    throw new RegisterError(
      errorMessage(response.data) === HANDLE_NOT_ALLOWED ? 'not-allowed' : 'invalid',
    );
  }
  if (!isRecord(response.data) || typeof response.data.redirect !== 'string')
    throw new RegisterError('invalid');
  return { redirect: response.data.redirect };
}
