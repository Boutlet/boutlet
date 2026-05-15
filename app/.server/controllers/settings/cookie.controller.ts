import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { handleServerError, toJson, validateJsonData } from '~/.server/lib/utils';
import { type CryptoTickerSchema, cryptoTickerSchema } from '~/.server/schemas/cookie';
import { cryptoTickerCookie } from '~/.server/services/cookies/cookie.service';

export const cryptoTickerAction = async ({ request }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const { exchanges, bookmarks } = await validateJsonData<CryptoTickerSchema>(
          request,
          cryptoTickerSchema,
        );
        const { setCryptoTicker } = await cryptoTickerCookie(request);
        return toJson(
          {
            ...(exchanges && { exchanges }),
            ...(bookmarks && { bookmarks }),
          },
          {
            headers: {
              'Set-Cookie': setCryptoTicker({
                ...(exchanges && { exchanges }),
                ...(bookmarks && { bookmarks }),
              }),
            },
          },
        );
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
