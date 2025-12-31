import type { LoaderFunctionArgs } from 'react-router';

import { assetStatLoader } from '~/.server/controllers/markets/markets.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(assetStatLoader, args);
};
