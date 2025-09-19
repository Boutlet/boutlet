import type { LoaderFunctionArgs } from 'react-router';

import { rankingsLoader } from '~/.server/controllers/rankings.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(rankingsLoader, args);
};
