import type { ActionFunctionArgs } from 'react-router';

import { themeAction } from '~/.server/controllers/settings/theme.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(themeAction, args);
};
