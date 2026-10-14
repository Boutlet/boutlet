import * as cookie from 'cookie';
import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { findWritableComposeChannel } from '~/.server/services/channels/compose-channel.service';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { isQuoteComposeContext } from '~/lib/api/compose/quote-compose.api';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
const safeErrorCodes = new Set([
  'quote-compose-target-unavailable',
  'quote-source-unavailable',
  'quote-compose-channel-unavailable',
  'quote-compose-private-channel-required',
  'quote-compose-private-channel-unwritable',
  'quote-compose-conflict',
  'quote-compose-idempotency-mismatch',
  'quote-compose-draft-not-found',
  'quote-compose-published-post-unavailable',
  'quote-compose-invalid-context',
]);
/** Do not expose arbitrary upstream error text or private source metadata. */
export async function quoteComposeFailure(response: Response): Promise<Response> {
  const status = response.status >= 500 ? 503 : response.status;
  let code = status >= 500 ? 'quote-compose-unavailable' : 'quote-compose-action-failed';
  try {
    const body = await response.json();
    const message = body?.error?.message ?? body?.message;
    if (status < 500 && typeof message === 'string' && safeErrorCodes.has(message))
      code = message;
  } catch {
    // The status still produces an appropriate localized fallback.
  }
  return new Response(code, { status, headers });
}
/** Fixed trusted origin; request host, return URLs and user input never select upstream. */
export function quoteComposeApiEndpoint(environment: NodeJS.ProcessEnv): URL {
  const production = ['production', 'staging'].includes(environment.NODE_ENV ?? '');
  const origin = new URL(
    environment.BOUTLET_PUBLIC_API_ORIGIN ??
      (production ? 'https://www.boutlet.io' : 'http://localhost:3000'),
  );
  if (
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/' ||
    (origin.protocol !== 'https:' &&
      !(
        origin.protocol === 'http:' &&
        !production &&
        ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
      ))
  )
    throw new Response('Service unavailable', { status: 503, headers });
  return new URL('/api/posts/quote-compose/context', origin);
}
export const quoteComposeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'quoteComposeLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const viewer = await ctx.getUser();
    const query = new URL(request.url).searchParams;
    const quotePostId = query.get('quotePostId') ?? '';
    const ids = /^[A-Za-z0-9_-]{1,32}$/;
    if (!ids.test(quotePostId))
      throw new Response('Invalid quote target', { status: 400, headers });
    if (!viewer)
      return data({ viewerId: null, context: null, channel: null }, { headers });
    request.signal.throwIfAborted();
    const endpoint = quoteComposeApiEndpoint(process.env);
    endpoint.searchParams.set('quotePostId', quotePostId);
    const cookies = cookie.parse(request.headers.get('Cookie') ?? '');
    const signed = cookies.user;
    if (!signed) throw new Response('Unauthorized', { status: 401, headers });
    // Forward the signed session and language only; never all request cookies or headers.
    const cookieHeader = [
      cookie.serialize('user', signed),
      ...(cookies.language ? [cookie.serialize('language', cookies.language)] : []),
    ].join('; ');
    const response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      headers: { Cookie: cookieHeader, Accept: 'application/json' },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
    });
    if (!response.ok) throw await quoteComposeFailure(response);
    const result: unknown = await response.json();
    if (
      !isQuoteComposeContext(result) ||
      result.quotePostId !== quotePostId ||
      !result.quote?.id ||
      !result.bundle ||
      !Number.isSafeInteger(result.slot?.revision)
    )
      throw new Response('Invalid quote editor response', {
        status: 502,
        headers,
      });
    if (
      result.requiredChannelId &&
      query.has('channelSlug') &&
      query.get('channelSlug') !== result.initialChannel?.slug
    )
      throw new Response('quote-compose-private-channel-required', {
        status: 403,
        headers,
      });
    const channel = result.requiredChannelId
      ? result.initialChannel
      : query.has('channelSlug')
        ? query.get('channelSlug')
          ? await findWritableComposeChannel(
              query.get('channelSlug')!,
              viewer.id,
              request.signal,
              true,
            )
          : null
        : result.initialChannel;
    request.signal.throwIfAborted();
    return data({ viewerId: viewer.id, context: result, channel }, { headers });
  },
);
