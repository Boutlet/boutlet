import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import {
  notificationsAction,
  notificationsLoader,
} from '~/.server/controllers/users/me.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(notificationsLoader, args);
};

export const action = async (args: ActionFunctionArgs) => {
  return control(notificationsAction, args);
};
