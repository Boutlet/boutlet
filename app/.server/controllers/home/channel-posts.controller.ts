import { ChannelStatus } from '@prisma/client';
import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { findChannelBySlug } from '~/.server/services/channels/channel.service';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

export const channelPostsLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { channelSlug } = params;
  const [t, userId, { theme }] = await Promise.all([
    localize(request, 'channel'),
    userIdFromSession(request),
    themeCookie(request),
  ]);
  const [channel, pinnedPosts] = await Promise.all([
    findChannelBySlug(channelSlug, userId),
    searchPostsList({
      userId,
      channelSlug,
      theme,
      onlyPinned: true,
      pinScope: 'channel',
      orderBy: OrderBy.DESC,
      limit: 5,
    })
      .then((data) => toSafeJson(data))
      .catch((error) => {
        console.error(error);
        if (error?.message.indexOf('Private channel posts are not accessible') !== -1) {
          return {
            items: [],
            cursor: 'NOT_ACCESSIBLE',
          };
        }
        return null;
      }),
  ]);
  if (channel.status === ChannelStatus.DELETED) {
    return redirect('/');
  }

  return { t, channel, pinnedPosts };
};
