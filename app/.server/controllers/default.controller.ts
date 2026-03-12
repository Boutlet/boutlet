import { type LoaderFunctionArgs } from 'react-router';

import { toSafeJson } from '~/lib/utils';
// import { NOTIFICATIONS_PAGE_SIZE } from '~/common/config';
// import { OrderBy, SocialType } from '~/common/constants';
import { fetchErc8004Agent } from '~/lib/warehouse/warehouse-agents';

import { parseSearchParams } from '../lib/utils';
import { findLatestPostDraft } from '../services/posts/post-draft.service';
import { searchPostsList } from '../services/posts/posts-list.service';
// import { languageCookie } from '../services/cookie.service';
import { userIdFromSession } from '../services/session.service';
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
  const { /* feed,  */ agent } = parseSearchParams<{
    feed?: string;
    agent?: string;
    // tool?: AgentTool;
  }>(request.url);
  // const { language } = await languageCookie(request);
  const userId = await userIdFromSession(request);
  const posts = searchPostsList({
    orderBy: 'desc',
    limit: 40,
  });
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

  return {
    agent: agent ? await fetchErc8004Agent(agent) : null,
    socialDetails:
      /* feed ? await findSocialById({ socialDocId: feed, userId }) : */ null,
    postDraft: userId
      ? findLatestPostDraft(userId).then((data) => toSafeJson(data))
      : null,
    posts: posts.then((data) => toSafeJson(data)),
    // insights,
    // news,
    // notifications,
    // unreadNotificationsCount,
  };
};
