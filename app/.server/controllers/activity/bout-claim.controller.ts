import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';

export const BOUT_CLAIM_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
};
/** Authentication only. Eligibility and all chain mutations belong to the Fastify Server. */
export async function boutClaimLoader({ request, context }: LoaderFunctionArgs) {
  request.signal.throwIfAborted();
  const viewer = await getRequestContext(context).getUser();
  request.signal.throwIfAborted();
  return data({ viewerId: viewer?.id ?? null }, { headers: BOUT_CLAIM_HEADERS });
}
