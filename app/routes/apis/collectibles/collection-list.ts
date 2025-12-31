import type { LoaderFunctionArgs } from 'react-router';

import { collectionListLoader } from '~/.server/controllers/collectibles/collections.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(collectionListLoader, args);
};
