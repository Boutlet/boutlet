import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { searchPaywallPurchasesList } from '~/.server/services/users/paywall-purchases-list.service';
import { loadUserProfile } from '~/.server/services/users/user-profile-route.service';

export const PURCHASE_HISTORY_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
  'X-Robots-Tag': 'noindex, nofollow',
};

export const userPurchasesLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'userPurchasesLoader' },
  async ({ request, context, params, url }: LoaderFunctionArgs) => {
    const viewer = await getRequestContext(context).getUser();
    request.signal.throwIfAborted();
    if (!viewer) {
      return data(
        { viewerId: null, purchases: { items: [], cursor: null } },
        { headers: PURCHASE_HISTORY_HEADERS },
      );
    }

    const author = await loadUserProfile(request, params.handle);
    if (viewer.id !== author.id)
      throw new Response('Forbidden', { status: 403, headers: PURCHASE_HISTORY_HEADERS });

    request.signal.throwIfAborted();
    const cursor = url.searchParams.get('cursor');
    const purchases = await searchPaywallPurchasesList({ userId: viewer.id, cursor });
    request.signal.throwIfAborted();

    return data(
      { viewerId: viewer.id, purchases },
      { headers: PURCHASE_HISTORY_HEADERS },
    );
  },
);
