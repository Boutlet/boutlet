import type { LoaderFunctionArgs } from 'react-router';

import { candleListLoader } from '~/.server/controllers/exchanges.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(candleListLoader, args);
};
