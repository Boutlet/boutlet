import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';

export const channelPostsLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'home');
  return { t };
};
