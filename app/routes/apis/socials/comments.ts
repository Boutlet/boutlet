import type { ActionFunctionArgs } from 'react-router';

import {
  commentsAction,
  commentsLoader,
} from '~/.server/controllers/socials/comments.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: ActionFunctionArgs) => {
  return control(commentsLoader, args);
};

export const action = async (args: ActionFunctionArgs) => {
  return control(commentsAction, args);
};
