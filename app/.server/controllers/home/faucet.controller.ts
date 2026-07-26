import { type LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { getUserPreview } from '~/.server/services/users/user.service';
import { getUserPrimaryAccount } from '~/.server/services/users/user-account.service';

export const faucetLoader = async ({ request }: LoaderFunctionArgs) => {
  const [t, user] = await Promise.all([
    localize(request, 'faucet'),
    getUserPreview(request),
  ]);

  const primaryAccount = user ? await getUserPrimaryAccount(user.id) : null;

  return {
    t,
    user,
    primaryAccount,
  };
};
