import { type LoaderFunctionArgs } from 'react-router';

import { OrderBy, SocialType } from '~/common/constants';

import { parseSearchParams } from '../lib/utils';
import { languageCookie } from '../services/cookie.service';
import { findSocialById, searchSocials } from '../services/socials/socials.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const { feed } = parseSearchParams<{ feed?: string }>(request.url);
  const { language } = await languageCookie(request);
  const news = searchSocials({
    types: [SocialType.NEWS],
    lang: language,
    orderBy: OrderBy.DESC,
    limit: 20,
  });

  return {
    social: feed ? findSocialById(feed) : (null as ReturnType<typeof findSocialById>),
    news,
  };
};
