import { type LoaderFunctionArgs, redirect } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { loadUserProfile } from '~/.server/services/users/user-profile-route.service';

export async function legacyPurchasesRedirect({
  request,
  context,
  params,
}: LoaderFunctionArgs) {
  const viewer = await getRequestContext(context).getUser();
  if (!viewer)
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  if (params.handle) {
    const owner = await loadUserProfile(request, params.handle);
    if (owner.id !== viewer.id)
      throw new Response('Forbidden', { status: 403, headers: SERVICE_PRIVATE_HEADERS });
  }
  if (params.orderId && !/^[A-Za-z0-9_-]{1,64}$/.test(params.orderId))
    throw new Response('Not found', { status: 404, headers: SERVICE_PRIVATE_HEADERS });
  return redirect(
    params.orderId ? `/outlet/purchases/services/${params.orderId}` : '/outlet/purchases',
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}
