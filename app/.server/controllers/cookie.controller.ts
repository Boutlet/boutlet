import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '../lib/exceptions';
import { toJson, validateJsonData } from '../lib/utils';
import { type CryptoTicker, cryptoTickerSchema } from '../schemas/cookie';
import { cryptoTickerCookie } from '../services/cookie.service';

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
