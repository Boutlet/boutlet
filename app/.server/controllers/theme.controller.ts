import type { ActionFunctionArgs } from 'react-router';

import { isTheme, Theme } from '~/hooks/use-theme';
import { replaceT } from '~/lib/utils';

import { InvalidException, MethodNotAllowedException } from '../lib/exceptions';
import { localizedError } from '../lib/localization';
import { themeCookie } from '../services/cookie.service';

export const themeAction = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'POST': {
      const { theme } = (await request.json()) as { theme: Theme };
      if (!isTheme(theme)) {
        const t = await localizedError(request);
        throw new InvalidException(
          replaceT(t.invalid, { path: t.words.theme, value: theme }),
        );
      }
      const { setTheme } = await themeCookie(request);
      return new Response(null, {
        status: 204,
        headers: { 'Set-Cookie': setTheme(theme) },
      });
    }

    default: {
      throw new MethodNotAllowedException();
    }
  }
};
