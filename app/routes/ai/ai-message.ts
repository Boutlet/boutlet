import type { ActionFunctionArgs } from 'react-router';

import { aiMessageAction } from '~/.server/controllers/ai/ai.controller';
import { control } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  return control(aiMessageAction, args);
};
