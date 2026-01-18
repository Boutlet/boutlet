import type { LoaderFunctionArgs } from 'react-router';

import { socialPaywallAccessLoader } from '~/.server/controllers/socials/social.controller';
import { control } from '~/.server/lib/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(socialPaywallAccessLoader, args);
};
