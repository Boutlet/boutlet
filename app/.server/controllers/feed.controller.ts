import { type LoaderFunctionArgs } from 'react-router';

import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

import { findChannelsByJoinedMember } from '../services/channels/channels.service';
import { sideBarCookie, themeCookie } from '../services/cookies/cookie.service';
// import { languageCookie } from '../services/cookie.service';
import { userIdFromSession } from '../services/cookies/user-session.service';
import {
  countUnreadNotifications,
  searchNotificationsList,
} from '../services/notifications/notifications-list.service';
import { findPostDetails } from '../services/posts/post-details.service';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';

export const feedLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { postId } = params;
  const [userId, { theme }, { sideBar }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
    sideBarCookie(request),
  ]);

  // 동기로 가져올 Promise들
  const promises = [
    userId ? findChannelsByJoinedMember(userId) : null,
    postId
      ? findPostDetails({ postId, userId, theme })
      : (null as ReturnType<typeof findPostDetails>),
  ] as const;
  const [joinedChannels, postDetails] = await Promise.all(promises);

  return {
    joinedChannels,

    postDetails: postDetails || null,
    postDraft: userId
      ? findLatestPostDraft(userId).then((data) => toSafeJson(data))
      : null,
    posts: searchPostsList({
      userId,
      theme,
      orderBy: OrderBy.DESC,
      limit: 40,
    }).then((data) => toSafeJson(data)),

    selectedChannelPosts: sideBar.selectedFeedChannel
      ? searchPostsList({
          userId,
          channelSlug: sideBar.selectedFeedChannel,
          theme,
          orderBy: OrderBy.DESC,
          limit: 40,
        })
          .then((data) => toSafeJson(data))
          // TODO: 권한 없는 경우 에러 발생 시 처리
          .catch((error) => {
            console.error(error);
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
