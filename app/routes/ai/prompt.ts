import type { LoaderFunctionArgs } from 'react-router';

import { aiPromptLoader } from '~/.server/controllers/ai/ai.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(aiPromptLoader, args);
};
