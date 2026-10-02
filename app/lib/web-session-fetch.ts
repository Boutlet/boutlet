import { type FetchJsonErr, type FetchJsonResult, safeFetch } from './fetch';

type WebSessionGetOptions = Omit<RequestInit, 'method' | 'body'>;

let completedRenewals = 0;
let renewalInFlight: Promise<FetchJsonResult<void>> | undefined;

function requiresWebSession(result: FetchJsonResult<unknown>): boolean {
  if (result.ok || result.status !== 401) return false;
  const data = result.data;
  if (typeof data !== 'object' || data === null || !('error' in data)) return false;
  const error = data.error;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'WEB_SESSION_REQUIRED'
  );
}

function cancelled<E>(signal: AbortSignal): FetchJsonErr<E> {
  return {
    ok: false,
    cause: signal.reason ?? new DOMException('The request was aborted.', 'AbortError'),
  };
}

function renewWebSession() {
  if (!renewalInFlight) {
    // Request cancellation must not abort a renewal used by other callers.
    const pending = safeFetch<void>('/web/session', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    })
      .then((result) => {
        if (result.ok) completedRenewals += 1;
        return result;
      })
      .finally(() => {
        if (renewalInFlight === pending) renewalInFlight = undefined;
      });
    renewalInFlight = pending;
  }
  return renewalInFlight;
}

function waitForRenewal(
  renewal: Promise<FetchJsonResult<void>>,
  signal?: AbortSignal | null,
): Promise<FetchJsonResult<void>> {
  if (!signal) return renewal;
  if (signal.aborted) return Promise.resolve(cancelled(signal));

  return new Promise((resolve) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      resolve(cancelled(signal));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    renewal.then((result) => {
      signal.removeEventListener('abort', onAbort);
      resolve(signal.aborted ? cancelled(signal) : result);
    });
  });
}

/** Recover the web visitor session only for explicitly protected, read-only APIs. */
export async function webSessionGet<T = unknown, E = unknown>(
  url: string,
  options: WebSessionGetOptions = {},
): Promise<FetchJsonResult<T, E>> {
  const { signal } = options;
  if (signal?.aborted) return cancelled<E>(signal);

  const generation = completedRenewals;
  const getOptions: RequestInit = {
    ...options,
    method: 'GET',
    body: undefined,
    credentials: 'include',
  };
  const response = await safeFetch<T, E>(url, getOptions);
  if (signal?.aborted) return cancelled<E>(signal);
  if (!requiresWebSession(response)) return response;

  // A late 401 may belong to a request sent before another caller renewed the cookie.
  if (generation === completedRenewals) {
    const renewed = await waitForRenewal(renewWebSession(), signal);
    if (!renewed.ok) return renewed as FetchJsonErr<E>;
  }
  if (signal?.aborted) return cancelled<E>(signal);

  const retry = await safeFetch<T, E>(url, getOptions);
  return signal?.aborted ? cancelled<E>(signal) : retry;
}
