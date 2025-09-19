import { type ActionFunctionArgs } from 'react-router';

import type { Currency } from '~/common/config';

import { MethodNotAllowedException } from '../lib/exceptions';
import { toJson, validateFormData } from '../lib/utils';
import { type UpdateCurrency, updateCurrencySchema } from '../schemas/currency';
import { currencyCookie } from '../services/cookie.service';

export const currencyAction = async ({ request }: ActionFunctionArgs) => {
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
};
