import type { ActionFunctionArgs } from 'react-router';

import { InvalidException, MethodNotAllowedException } from '~/.server/lib/exceptions';
import { localizedError } from '~/.server/lib/localization';
import { handleServerError } from '~/.server/lib/utils';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { isTheme, Theme } from '~/hooks/use-theme';
import { interpolate } from '~/lib/utils';

export const themeAction = async ({ request }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const { theme } = (await request.json()) as { theme: Theme };
        if (!isTheme(theme)) {
          const t = await localizedError(request);
          throw new InvalidException(
            interpolate(t.error.validation.invalid, {
              path: t.fields.theme,
              value: theme,
            }),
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
  } catch (error) {
    return handleServerError(error);
  }
};
