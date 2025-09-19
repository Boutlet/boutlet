import type { LoaderFunctionArgs } from 'react-router';

import { assetStatsLoader } from '~/.server/controllers/markets.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(assetStatsLoader, args);
};
