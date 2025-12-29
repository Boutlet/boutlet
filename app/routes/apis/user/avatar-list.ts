import type { LoaderFunctionArgs } from 'react-router';

import { userAvatarList } from '~/.server/controllers/user.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(userAvatarList, args);
};
