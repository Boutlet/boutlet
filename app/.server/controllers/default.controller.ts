import { type LoaderFunctionArgs } from 'react-router';

import { OrderBy, SocialType } from '~/common/constants';

import { parseSearchParams } from '../lib/utils';
import { languageCookie } from '../services/cookie.service';
import {
  findSocialById,
  searchNews,
  searchSocials,
} from '../services/socials/socials.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const { feed } = parseSearchParams<{ feed?: string }>(request.url);
  const { language } = await languageCookie(request);
  const posts = searchSocials({
    types: [SocialType.POST],
    lang: language,
    orderBy: OrderBy.DESC,
    limit: 20,
  });
  const insights = searchNews({
    types: [SocialType.RESEARCH],
    lang: language,
    orderBy: OrderBy.DESC,
    limit: 20,
  });
  const news = searchNews({
    types: [SocialType.NEWS],
    lang: language,
    orderBy: OrderBy.DESC,
    limit: 20,
  });

  return {
    social: feed ? await findSocialById(feed) : null,
    posts,
    insights,
    news,
  };
};
