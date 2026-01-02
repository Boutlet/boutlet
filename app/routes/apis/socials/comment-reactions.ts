import type { ActionFunctionArgs } from 'react-router';

import { commentReactionsAction } from '~/.server/controllers/socials/comment-reactions.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(commentReactionsAction, args);
};
