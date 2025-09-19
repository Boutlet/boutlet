import type { LoaderFunctionArgs } from 'react-router';

import { globalSearchLoader } from '~/.server/controllers/global-search.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(globalSearchLoader, args);
};
