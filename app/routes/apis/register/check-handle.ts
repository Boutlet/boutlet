import type { ActionFunctionArgs } from 'react-router';

import { checkHandleLoader } from '~/.server/controllers/users/register.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: ActionFunctionArgs) => {
  return control(checkHandleLoader, args);
};
