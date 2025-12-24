import type { ActionFunctionArgs } from 'react-router';

import { naverAuthAction } from '~/.server/controllers/auth.controller';

export const action = async (args: ActionFunctionArgs) => {
  return naverAuthAction(args);
};
