import { type LoaderFunctionArgs, redirect } from 'react-router';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import {
  FEED_MAIN_BANNED_CHANNEL_SLUGS,
  FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
} from '~/common/config';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';
import { fetchNews, fetchNewsList } from '~/lib/warehouse/warehouse-news';

import { localize } from '../lib/localization';
import { parseSearchParams } from '../lib/utils';
import { findChannelBySlug } from '../services/channels/channel.service';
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

export const feedLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { postId, channelSlug, handle } = params;
  const { post, news } = parseSearchParams<{
    post?: string;
    news?: string;
  }>(request.url);
  const isRootPath = new URL(request.url).pathname === '/';
  const [userId, { theme }, { sideBar }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
    sideBarCookie(request),
  ]);

  // 동기로 가져올 Promise들
  const promises = [
    localize(request, 'channel'),
    userId ? findChannelsByJoinedMember(userId) : null,
    postId || post
      ? findPostDetails({
          postId: postId || post,
          userId,
          authorSlug: handle?.replace('@', ''),
          theme,
        })
      : (null as ReturnType<typeof findPostDetails>),
    news ? fetchNews(news) : (null as ReturnType<typeof fetchNews>),
    channelSlug ? findChannelBySlug(channelSlug, userId) : null,
  ] as const;
  const [t, joinedChannels, postDetails, newsDetails, channel] =
    await Promise.all(promises);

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
          bannedChannelSlugs: FEED_MAIN_BANNED_CHANNEL_SLUGS,
          onlyArticleChannelSlugs: FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
        }).then((data) => toSafeJson(data))
      : null,

    channelSlug,
    channel,
    channelPosts: channelSlug
      ? searchPostsList({
          userId,
          channelSlug,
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
