import type { ActionFunctionArgs } from 'react-router';

import { commentFlagsAction } from '~/.server/controllers/socials/comment-flags.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(commentFlagsAction, args);
};
