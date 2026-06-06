import { type LoaderFunctionArgs, redirect } from 'react-router';

import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

import { localize } from '../lib/localization';
import { findChannelsByJoinedMember } from '../services/channels/channels.service';
import { themeCookie } from '../services/cookies/cookie.service';
import { userIdFromSession } from '../services/cookies/user-session.service';
import {
  countUnreadNotifications,
  searchNotificationsList,
} from '../services/notifications/notifications-list.service';
import { findPostDetails } from '../services/posts/post-details.service';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';

export const feedLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { postId, channelSlug } = params;
  const isRootPath = new URL(request.url).pathname === '/';
  const [userId, { theme }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
  ]);

  // 동기로 가져올 Promise들
  const promises = [
    localize(request, 'channel'),
    userId ? findChannelsByJoinedMember(userId) : null,
    postId
      ? findPostDetails({ postId, userId, theme })
      : (null as ReturnType<typeof findPostDetails>),
  ] as const;
  const [t, joinedChannels, postDetails] = await Promise.all(promises);

  if (postId && !postDetails?.post) {
    return redirect('/');
  }

  return {
    t,
    joinedChannels,

    postDetails: postDetails || null,
    postDraft: userId
      ? findLatestPostDraft(userId).then((data) => toSafeJson(data))
      : null,
    posts: isRootPath
      ? searchPostsList({
          userId,
          theme,
          orderBy: OrderBy.DESC,
          limit: 40,
        }).then((data) => toSafeJson(data))
      : null,

    channelSlug,
    channelPosts: channelSlug
      ? searchPostsList({
          userId,
          channelSlug,
          theme,
          orderBy: OrderBy.DESC,
          limit: 40,
        })
          .then((data) => toSafeJson(data))
          // TODO: 권한 없는 경우 에러 발생 시 처리
          .catch((error) => {
            console.error(error);
            if (
              error?.message.indexOf('Private channel posts are not accessible') !== -1
            ) {
              return {
                items: [],
                cursor: 'NOT_ACCESSIBLE',
              };
            }
            return null;
          })
      : null,

    notifications: userId
      ? searchNotificationsList({
          recipientId: userId,
          orderBy: OrderBy.DESC,
          limit: 20,
        }).then((data) => toSafeJson(data))
      : null,
    unreadNotificationsCount: userId ? countUnreadNotifications(userId) : null,
  };
};
