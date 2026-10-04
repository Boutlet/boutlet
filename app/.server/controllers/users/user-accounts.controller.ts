import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import { searchUserAccountsList } from '~/.server/services/users/user-accounts-list.service';
import { loadUserProfile } from '~/.server/services/users/user-profile-route.service';
import type { UserAccountPreview } from '~/common/types/data.types';

const accountHeaders = { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie' };

export const userAccountsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'userAccountsLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const requestedKind = new URL(request.url).searchParams.get('kind');
    const kind: 'EOA' | 'SMART_ACCOUNT' | null =
      requestedKind === 'EOA' || requestedKind === 'SMART_ACCOUNT' ? requestedKind : null;
    const viewer = await getRequestContext(context).getUser();
    request.signal.throwIfAborted();
    if (!viewer)
      return data(
        {
          viewerId: null,
          accounts: { items: [] as UserAccountPreview[], cursor: null },
          kind,
        },
        { headers: accountHeaders },
      );
    const author = await loadUserProfile(request, params.handle);
    if (viewer.id !== author.id)
      throw new Response('Forbidden', { status: 403, headers: accountHeaders });
    request.signal.throwIfAborted();
    // Hydrate the first page only. Client pagination owns its cursor and shares
    // this exact kind/default ordering; URL cursors never replace that first page.
    const result = await searchUserAccountsList({
      userId: viewer.id,
      ...(kind && { kind }),
      limit: 40,
    });
    request.signal.throwIfAborted();
    const accounts = serializeListValue(result) as {
      items: UserAccountPreview[];
      cursor: string | null;
    };
    return data({ viewerId: viewer.id, accounts, kind }, { headers: accountHeaders });
  },
);
