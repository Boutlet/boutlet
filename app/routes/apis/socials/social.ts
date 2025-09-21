import type { LoaderFunctionArgs } from 'react-router';

import { socialLoader } from '~/.server/controllers/social.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(socialLoader, args);
};
