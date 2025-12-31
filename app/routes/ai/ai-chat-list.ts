import type { LoaderFunctionArgs } from 'react-router';

import { aiChatListLoader } from '~/.server/controllers/ai/ai.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(aiChatListLoader, args);
};
