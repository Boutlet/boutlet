import type { ActionFunctionArgs } from 'react-router';

import { cryptoTickerAction } from '~/.server/controllers/settings/cookie.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(cryptoTickerAction, args);
};
