import type { ActionFunctionArgs } from 'react-router';

import { userLogout } from '~/.server/controllers/users/user.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(userLogout, args);
};
