import * as cookie from 'cookie';
import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { findWritableComposeChannel } from '~/.server/services/channels/compose-channel.service';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { isSignalComposeContext } from '~/lib/api/compose/signal-compose.api';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
/** Fixed trusted origin; request host, return URLs and user input never select upstream. */
export function signalComposeApiEndpoint(environment: NodeJS.ProcessEnv): URL {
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
  return new URL('/api/signals/compose/context', origin);
}
export const signalComposeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'signalComposeLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const viewer = await ctx.getUser();
    const query = new URL(request.url).searchParams;
    const boutId = query.get('boutId') ?? '';
    const missionId = query.get('missionId');
    const ids = /^[A-Za-z0-9_-]{1,32}$/;
    if (!ids.test(boutId) || (missionId !== null && !ids.test(missionId)))
      throw new Response('Invalid participation target', { status: 400, headers });
    if (!viewer)
      return data({ viewerId: null, context: null, channel: null }, { headers });
    request.signal.throwIfAborted();
    const endpoint = signalComposeApiEndpoint(process.env);
    endpoint.searchParams.set('boutId', boutId);
    if (missionId) endpoint.searchParams.set('missionId', missionId);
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
    if (!response.ok)
      throw new Response('Participation editor unavailable', {
        status: response.status >= 500 ? 503 : response.status,
        headers,
      });
    const result: unknown = await response.json();
    if (
      !isSignalComposeContext(result) ||
      result.boutId !== boutId ||
      result.missionId !== missionId ||
      !result.quote?.id ||
      !result.bundle ||
      !Number.isSafeInteger(result.slot?.revision)
    )
      throw new Response('Invalid participation editor response', {
        status: 502,
        headers,
      });
    const channel = query.has('channelSlug')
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
