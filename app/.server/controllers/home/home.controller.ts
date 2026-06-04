import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';

export const homePageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'home');
  return { t };
};

export const postPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'channel');
  return { t };
};

export const notificationsPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'notifications');
  return { t };
};
