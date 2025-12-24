import type { LoaderFunctionArgs } from 'react-router';

import { naverAuthCallback } from '~/.server/controllers/auth.controller';

export const loader = async (args: LoaderFunctionArgs) => {
  return naverAuthCallback(args);
};
