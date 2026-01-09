import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import {
  socialCreate,
  socialListLoader,
} from '~/.server/controllers/socials/social.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(socialListLoader, args);
};

export const action = async (args: ActionFunctionArgs) => {
  return control(socialCreate, args);
};
