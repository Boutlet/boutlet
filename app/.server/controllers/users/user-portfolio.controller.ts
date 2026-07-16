import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { findPostPortfolioDetails } from '~/.server/services/posts/post-portfolio.service';
import { findUserPostsDataByHandle } from '~/.server/services/users/user.service';

export const userPortfolioLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { handle: handleParam } = params;
  const handle = handleParam.replace('@', '');
  const [t, userId, authorData, { theme }] = await Promise.all([
    localize(request, 'channel'),
    userIdFromSession(request),
    findUserPostsDataByHandle(handle),
    themeCookie(request),
  ]);
  if (!authorData) {
    return redirect('/');
  }

  const postDetails = await findPostPortfolioDetails({
    userId,
    theme,
  });

  if (!postDetails || !postDetails.post) {
    return redirect(`/@${handle}`);
  }

  return {
    t,
    handle,
    authorData,
    postDetails,
  };
};
