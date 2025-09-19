import type { LoaderFunctionArgs } from 'react-router';

import { collectionActivityListLoader } from '~/.server/controllers/collections.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(collectionActivityListLoader, args);
};
