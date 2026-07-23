import { type LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { findLatestPostDraft } from '~/.server/services/posts/post-draft.service';
import { getUserPreview } from '~/.server/services/users/user.service';
import { getUserPrimaryAccount } from '~/.server/services/users/user-account.service';
import { toSafeJson } from '~/lib/utils';

export const composePageLoader = async ({ request }: LoaderFunctionArgs) => {
  const [t, user] = await Promise.all([
    localize(request, 'compose'),
    getUserPreview(request),
  ]);

  const primaryAccount = user ? await getUserPrimaryAccount(user.id) : null;

  return {
    t,
    user,
    primaryAccount,
    postDraft: user
      ? findLatestPostDraft(user.id).then((draft) => toSafeJson(draft))
      : null,
  };
};
