import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';

export const channelPostsLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { channelSlug } = params;
  const t = await localize(request, 'home');
  return { t, channelSlug };
};
