import { type LoaderFunctionArgs } from 'react-router';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import {
  FEED_MAIN_BANNED_CHANNEL_SLUGS,
  FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
} from '~/common/config';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';
import { fetchNewsList } from '~/lib/warehouse/warehouse-news';

import { findChannelsByJoinedMember } from '../services/channels/channels.service';
import { sideBarCookie, themeCookie } from '../services/cookies/cookie.service';
import { userIdFromSession } from '../services/cookies/user-session.service';
import {
  countUnreadNotifications,
  searchNotificationsList,
} from '../services/notifications/notifications-list.service';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const [userId, { theme }, { sideBar }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
    sideBarCookie(request),
  ]);

  const joinedChannels = userId ? await findChannelsByJoinedMember(userId) : null;

  return {
    joinedChannels,

    postDraft: userId
      ? findLatestPostDraft(userId).then((data) => toSafeJson(data))
      : null,
    posts: searchPostsList({
      userId,
      theme,
      bannedChannelSlugs: FEED_MAIN_BANNED_CHANNEL_SLUGS,
      onlyArticleChannelSlugs: FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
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
    selectedChannelPinnedPosts: sideBar.selectedFeedChannel
      ? searchPostsList({
          userId,
          channelSlug: sideBar.selectedFeedChannel,
          theme,
          onlyPinned: true,
          pinScope: 'channel',
          orderBy: OrderBy.DESC,
          limit: 5,
        })
          .then((data) => toSafeJson(data))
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

    newsList: sideBar?.feedChannels?.includes(CRYPTO_NEWS_SLUG)
      ? fetchNewsList({
          orderBy: OrderBy.DESC,
          limit: 40,
        }).then((data) => toSafeJson(data))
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
