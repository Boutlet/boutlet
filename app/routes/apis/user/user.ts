import type { ActionFunctionArgs } from 'react-router';

import { userAction } from '~/.server/controllers/users/user.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(userAction, args);
};
