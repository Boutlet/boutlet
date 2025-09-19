import type { ActionFunctionArgs } from 'react-router';

import { currencyAction } from '~/.server/controllers/currency.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(currencyAction, args);
};
