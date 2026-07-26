import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type {
  PaywallPurchasesListArgs,
  PaywallPurchasesListResult,
} from './types/purchase.types';

export async function paywallPurchasesList(args: PaywallPurchasesListArgs) {
  const query = formatQuery(args);
  return safeFetch<PaywallPurchasesListResult, HandledError>(
    `/api/users/me/paywall-purchases?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
}
