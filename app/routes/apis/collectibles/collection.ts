import type { LoaderFunctionArgs } from 'react-router';

import { collectionLoader } from '~/.server/controllers/collections.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(collectionLoader, args);
};
