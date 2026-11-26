import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { uiLanguage } from '~/lib/i18n/translate';

import { serviceResourcePath } from './paths';
export class ServiceApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public payload: unknown,
    public retryAfter: string | null = null,
  ) {
    super(code);
  }
}
export async function serviceRequest<T>(
  path: string,
  options: {
    body?: unknown;
    method?: string;
    signal?: AbortSignal;
    key?: string;
    query?: URLSearchParams;
    locale?: string;
  } = {},
): Promise<T> {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method === 'GET' && options.locale)
    headers[UI_LANGUAGE_HEADER] = uiLanguage(options.locale);
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.key) headers['Idempotency-Key'] = options.key;
  const response = await fetch(
    `${serviceResourcePath(path)}${options.query?.size ? `?${options.query}` : ''}`,
    {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    },
  );
  const value = await response.json().catch(() => null);
  if (!response.ok)
    throw new ServiceApiError(
      response.status,
      value?.error?.code ?? 'SERVICE_UNAVAILABLE',
      value,
      response.headers.get('Retry-After'),
    );
  return value as T;
}
