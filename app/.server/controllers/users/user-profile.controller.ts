import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { loadUserProfile } from '~/.server/services/users/user-profile-route.service';

export const userProfileLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'userProfileLoader' },
  async ({ request, params }: LoaderFunctionArgs) => {
    const author = await loadUserProfile(request, params.handle);
    return data({ author }, { headers: PRIVATE_LIST_HEADERS });
  },
);

export const userBlockedUsersLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'userBlockedUsersLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const viewer = await getRequestContext(context).getUser();
    if (!viewer) return data({ viewerId: null }, { headers: PRIVATE_LIST_HEADERS });
    const author = await loadUserProfile(request, params.handle);
    if (viewer.id !== author.id)
      throw new Response('Forbidden', { status: 403, headers: PRIVATE_LIST_HEADERS });
    return data({ viewerId: viewer.id }, { headers: PRIVATE_LIST_HEADERS });
  },
);
