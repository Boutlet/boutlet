import type { LoaderFunctionArgs } from 'react-router';

import { newsListLoader } from '~/.server/controllers/socials/social.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(newsListLoader, args);
};
