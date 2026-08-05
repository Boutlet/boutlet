import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { getUserPreview } from '~/.server/services/users/user.service';

export const userCurationsPageLoader = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const handle = params.handle?.replace('@', '');
  const [t, user] = await Promise.all([
    localize(request, 'curation'),
    getUserPreview(request),
  ]);

  if (!user || user.handle !== handle) {
    return redirect('/');
  }

  return { t, user };
};
