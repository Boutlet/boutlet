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
  } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.key) headers['Idempotency-Key'] = options.key;
  const response = await fetch(
    `${serviceResourcePath(path)}${options.query?.size ? `?${options.query}` : ''}`,
    {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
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
