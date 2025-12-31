import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { toJson, validateJsonData } from '~/.server/lib/utils';
import { type CryptoTicker, cryptoTickerSchema } from '~/.server/schemas/cookie';
import { cryptoTickerCookie } from '~/.server/services/cookie.service';

export const cryptoTickerAction = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'POST': {
      const { exchanges, bookmarks } = await validateJsonData<CryptoTicker>(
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
};
