import type { ActionFunctionArgs } from 'react-router';

import { commentAction } from '~/.server/controllers/socials/comments.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(commentAction, args);
};
