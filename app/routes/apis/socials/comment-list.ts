import type { ActionFunctionArgs } from 'react-router';

import {
  commentsListAction,
  commentsListLoader,
} from '~/.server/controllers/socials/comments.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: ActionFunctionArgs) => {
  return control(commentsListLoader, args);
};

export const action = async (args: ActionFunctionArgs) => {
  return control(commentsListAction, args);
};
