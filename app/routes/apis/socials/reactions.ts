import type { ActionFunctionArgs } from 'react-router';

import { reactionsAction } from '~/.server/controllers/socials/reactions.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(reactionsAction, args);
};
