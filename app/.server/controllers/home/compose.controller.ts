import { type LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { getUserPreview } from '~/.server/services/users/user.service';
import { getUserPrimaryAccount } from '~/.server/services/users/user-account.service';

export const composePageLoader = async ({ request }: LoaderFunctionArgs) => {
  const [t, user] = await Promise.all([
    localize(request, 'compose'),
    getUserPreview(request),
  ]);

  const primaryAccount = await getUserPrimaryAccount(user.id);

  return {
    t,
    user,
    primaryAccount,
  };
};
