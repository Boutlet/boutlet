import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import { aiChatAction, aiChatLoader } from '~/.server/controllers/ai/ai.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(aiChatLoader, args);
};

export const action = async (args: ActionFunctionArgs) => {
  return control(aiChatAction, args);
};
