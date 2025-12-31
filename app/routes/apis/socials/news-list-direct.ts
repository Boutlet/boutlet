import type { LoaderFunctionArgs } from 'react-router';

import { newsListByIdsLoader } from '~/.server/controllers/socials/social.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(newsListByIdsLoader, args);
};
