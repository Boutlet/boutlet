import { type LoaderFunctionArgs } from 'react-router';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import {
  FEED_MAIN_BANNED_CHANNEL_SLUGS,
  FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
} from '~/common/config';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';
import { fetchNews, fetchNewsList } from '~/lib/warehouse/warehouse-news';

import { parseSearchParams } from '../lib/utils';
import { findChannelsByJoinedMember } from '../services/channels/channels.service';
import { sideBarCookie, themeCookie } from '../services/cookies/cookie.service';
import { userIdFromSession } from '../services/cookies/user-session.service';
import {
  countUnreadNotifications,
  searchNotificationsList,
} from '../services/notifications/notifications-list.service';
import { findPostDetails } from '../services/posts/post-details.service';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const { post, news } = parseSearchParams<{
    post?: string;
    news?: string;
  }>(request.url);
  const [userId, { theme }, { sideBar }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
    sideBarCookie(request),
  ]);

  // 동기로 가져올 Promise들
  const promises = [
    userId ? findChannelsByJoinedMember(userId) : null,
    post
      ? findPostDetails({ postId: post, userId, theme })
      : (null as ReturnType<typeof findPostDetails>),
    news ? fetchNews(news) : (null as ReturnType<typeof fetchNews>),
  ] as const;
  const [joinedChannels, postDetails, newsDetails] = await Promise.all(promises);

  return {
    joinedChannels,

    postDetails: postDetails || null,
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

    newsDetails: newsDetails || null,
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
