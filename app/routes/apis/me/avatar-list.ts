import type { LoaderFunctionArgs } from 'react-router';

import { avatarList } from '~/.server/controllers/users/me.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(avatarList, args);
};
