import { data, type LoaderFunctionArgs } from 'react-router';

import { parseSearchParams } from '../lib/utils';
import { findSocialById } from '../services/socials/socials.service';

export const defaultLoader = async ({ request }: LoaderFunctionArgs) => {
  const { feed } = parseSearchParams<{ feed?: string }>(request.url);

  return data({
    social: feed ? findSocialById(feed) : null,
  });
};
