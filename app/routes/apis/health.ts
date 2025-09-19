import type { ActionFunctionArgs } from 'react-router';

import { healthAction } from '~/.server/controllers/health.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(healthAction, args);
};
