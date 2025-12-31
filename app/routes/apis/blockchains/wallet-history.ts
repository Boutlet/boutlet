import type { LoaderFunctionArgs } from 'react-router';

import { evmWalletHistoryLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmWalletHistoryLoader, args);
};
