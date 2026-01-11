import type { ActionFunctionArgs } from 'react-router';

import { socialDraftCreate } from '~/.server/controllers/socials/social.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(socialDraftCreate, args);
};
