import { Currency, Language } from '~/common/config';

/** Even a queued theme write must release native controls after cancellation. */
export function waitForNativePreference<T>(
  operation: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const aborted = () => reject(new Error('PREFERENCE_CANCELLED'));
    if (signal.aborted) aborted();
    else signal.addEventListener('abort', aborted, { once: true });
    operation
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', aborted));
  });
}

/** The same cookie-only settings routes as the web menus. Native never receives cookies. */
export async function saveNativeShellPreference(
  setting: 'language' | 'currency',
  value: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
) {
  const allowed: string[] =
    setting === 'language' ? Object.values(Language) : Object.values(Currency);
  if (!allowed.includes(value)) throw new Error('INVALID_PREFERENCE');
  const response = await request(`/api/${setting}`, {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ [setting]: value }),
  });
  if (!response.ok) throw new Error('PREFERENCE_SAVE_FAILED');
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== 'object' ||
    (data as Record<string, unknown>)[setting] !== value
  )
    throw new Error('PREFERENCE_SAVE_FAILED');
}
