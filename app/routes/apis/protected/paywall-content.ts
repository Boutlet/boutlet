import type { ActionFunctionArgs } from 'react-router';

import { paywallContentLoader } from '~/.server/controllers/protected/paywall-contents.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: ActionFunctionArgs) => {
  return control(paywallContentLoader, args);
};
