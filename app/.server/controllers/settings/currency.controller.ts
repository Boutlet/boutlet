import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { getRequestContext } from '~/.server/lib/request-context';
import { toJson, validateFormData } from '~/.server/lib/utils';
import { type UpdateCurrency, updateCurrencySchema } from '~/.server/schemas/currency';
import { handleControllerError } from '~/.server/services/logs/error-log.service';
import type { Currency } from '~/common/config';

export const currencyAction = async ({ request, context }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const payload = await validateFormData<UpdateCurrency>(
          request,
          updateCurrencySchema,
        );
        const { setCurrency } = getRequestContext(context);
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
    return handleControllerError(error, {
      request,
      context,
      kind: 'action',
      operation: 'settings.currencyAction',
    });
  }
};
