import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { type HomePostsScope, isSameHomePostsScope } from '~/lib/posts/home-posts.types';

export class MarketResourceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(`Market resource failed (${status})`);
    this.name = 'MarketResourceError';
  }
}

/** Same-origin route resources keep Warehouse credentials on the server. */
export async function requestMarketResource<T>(
  path: string,
  params: URLSearchParams,
  signal: AbortSignal,
  scope?: HomePostsScope,
): Promise<T> {
  const response = await fetch(`${path}?${params}`, {
    signal,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(scope && { [UI_LANGUAGE_HEADER]: scope.language }),
    },
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const code =
      body &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : undefined;
    throw new MarketResourceError(response.status, code);
  }
  const result = await response.json();
  if (scope && (!result.scope || !isSameHomePostsScope(scope, result.scope)))
    throw new ListScopeChangedError();
  return result as T;
}
