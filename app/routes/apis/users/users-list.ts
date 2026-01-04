import type { LoaderFunctionArgs } from 'react-router';

import { usersList } from '~/.server/controllers/users/users.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(usersList, args);
};
