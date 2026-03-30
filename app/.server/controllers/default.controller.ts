import { type LoaderFunctionArgs } from 'react-router';

import { toSafeJson } from '~/lib/utils';
// import { NOTIFICATIONS_PAGE_SIZE } from '~/common/config';
// import { OrderBy, SocialType } from '~/common/constants';
import { fetchErc8004Agent } from '~/lib/warehouse/warehouse-agents';

import { parseSearchParams } from '../lib/utils';
import { themeCookie } from '../services/cookies/cookie.service';
// import { languageCookie } from '../services/cookie.service';
import { userIdFromSession } from '../services/cookies/user-session.service';
import { findPostDetails } from '../services/posts/post-details.service';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';
// import {
//   findSocialById,
//   findSocialDraft,
//   searchNews,
//   searchSocials,
// } from '../services/socials/socials.service';
// import {
//   countUnreadNotifications,
//   findNotifications,
// } from '../services/users/notifications.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const { post, agent } = parseSearchParams<{
    post?: string;
    agent?: string;
  }>(request.url);
  // const { language } = await languageCookie(request);
  const [userId, { theme }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
  ]);
  // const posts = searchSocials({
  //   types: [SocialType.POST],
  //   lang: language,
  //   orderBy: OrderBy.DESC,
  //   limit: 20,
  //   withPaywallContents: true,
  //   userId,
  // });
  // const insights = searchNews({
  //   types: [SocialType.RESEARCH],
  //   lang: language,
  //   orderBy: OrderBy.DESC,
  //   limit: 20,
  // });
  // const news = searchNews({
  //   types: [SocialType.NEWS],
  //   lang: language,
  //   orderBy: OrderBy.DESC,
  //   limit: 20,
  // });
  // const notifications = userId
  //   ? findNotifications({
  //       recipientId: userId,
  //       limit: NOTIFICATIONS_PAGE_SIZE,
  //     })
  //   : null;
  // const unreadNotificationsCount = userId ? countUnreadNotifications(userId) : null;

  // 동기로 가져올 Promise들
  const promises = [
    agent ? fetchErc8004Agent(agent) : (null as ReturnType<typeof fetchErc8004Agent>),
    post
      ? findPostDetails({ postId: post, userId, theme })
      : (null as ReturnType<typeof findPostDetails>),
  ] as const;
  const [fetchedAgent, postDetails] = await Promise.all(promises);

  return {
    agent: fetchedAgent || null,
    postDetails: postDetails || null,
    postDraft: userId
      ? findLatestPostDraft(userId).then((data) => toSafeJson(data))
      : null,
    posts: searchPostsList({
      userId,
      theme,
      orderBy: 'desc',
      limit: 40,
    }).then((data) => toSafeJson(data)),
    // insights,
    // news,
    // notifications,
    // unreadNotificationsCount,
  };
};
