import type { ActionFunctionArgs } from 'react-router';

import { InvalidException, MethodNotAllowedException } from '~/.server/lib/exceptions';
import { getRequestContext } from '~/.server/lib/request-context';
import { handleControllerError } from '~/.server/services/logs/error-log.service';
import { isTheme, Theme } from '~/hooks/use-theme';
import { interpolate } from '~/lib/utils';

export const themeAction = async ({ request, context }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const ctx = getRequestContext(context);
        const { theme } = (await request.json()) as { theme: Theme };
        if (!isTheme(theme)) {
          const t = await ctx.localize('error');
          throw new InvalidException(
            interpolate(t.error.validation.invalid, {
              path: t.fields.theme,
              value: theme,
            }),
          );
        }
        return new Response(null, {
          status: 204,
          headers: { 'Set-Cookie': ctx.setTheme(theme) },
        });
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleControllerError(error, {
      request,
      context,
      kind: 'action',
      operation: 'settings.themeAction',
    });
  }
};
