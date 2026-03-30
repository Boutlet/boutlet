import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { handleServerError, toJson, validateFormData } from '~/.server/lib/utils';
import { type UpdateCurrency, updateCurrencySchema } from '~/.server/schemas/currency';
import { currencyCookie } from '~/.server/services/cookies/cookie.service';
import type { Currency } from '~/common/config';

export const currencyAction = async ({ request }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const payload = await validateFormData<UpdateCurrency>(
          request,
          updateCurrencySchema,
        );
        const { setCurrency } = await currencyCookie(request);
        return toJson(
          { currency: payload.currency },
          { headers: { 'Set-Cookie': setCurrency(payload.currency as Currency) } },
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
