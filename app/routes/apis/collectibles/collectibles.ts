import type { LoaderFunctionArgs } from 'react-router';

import { collectiblesLoader } from '~/.server/controllers/collectibles/collectibles.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(collectiblesLoader, args);
};
