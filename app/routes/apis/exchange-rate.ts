import type { LoaderFunctionArgs } from 'react-router';

import { ExchangeRateLoader } from '~/.server/controllers/markets/exchange-rate.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(ExchangeRateLoader, args);
};
