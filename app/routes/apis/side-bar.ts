import type { ActionFunctionArgs } from 'react-router';

import { sideBarAction } from '~/.server/controllers/settings/side-bar.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(sideBarAction, args);
};
