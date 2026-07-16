import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import {
  type UserAccountsLoader,
  userAccountsLoaderSchema,
} from '~/.server/schemas/users';
import { getUserPreview } from '~/.server/services/users/user.service';
import { searchUserAccountsList } from '~/.server/services/users/user-accounts-list.service';
import { toSafeJson } from '~/lib/utils';

export const userAccountsLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { handle: handleParam } = params;
  const handle = handleParam.replace('@', '');
  const [t, user] = await Promise.all([
    localize(request, 'account'),
    getUserPreview(request),
  ]);

  if (!user || user.handle !== handle) {
    return redirect('/');
  }

  const { kind, keyword, orderBy } = validateSearchParams<UserAccountsLoader>(
    request,
    userAccountsLoaderSchema,
  );

  return {
    t,
    user,
    accounts: searchUserAccountsList({
      userId: user.id,
      kind,
      keyword,
      orderBy,
      limit: 40,
    }).then((data) => toSafeJson(data)),
  };
};
