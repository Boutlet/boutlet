import { type LoaderFunctionArgs, redirect } from 'react-router';

import { UnauthorizedException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type PaywallPurchasesListQuery,
  paywallPurchasesListQuerySchema,
} from '~/.server/schemas/users';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { searchPaywallPurchasesList } from '~/.server/services/users/paywall-purchases-list.service';
import { getUserPreview } from '~/.server/services/users/user.service';
import type { PaywallPurchasesListResult } from '~/lib/api/purchases/types/purchase.types';
import { toSafeJson } from '~/lib/utils';

const getListQuery = (request: Request) =>
  validateSearchParams<PaywallPurchasesListQuery>(
    request,
    paywallPurchasesListQuerySchema,
  );

export const userPurchasesPageLoader = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const handle = params.handle?.replace('@', '');
  const [t, user] = await Promise.all([
    localize(request, 'purchase'),
    getUserPreview(request),
  ]);

  if (!user || user.handle !== handle) {
    return redirect('/');
  }

  const query = getListQuery(request);
  const purchases = await searchPaywallPurchasesList({
    userId: user.id,
    ...query,
  });
  const safePurchases = toSafeJson(purchases as unknown) as PaywallPurchasesListResult;

  return {
    t,
    user,
    query,
    purchases: safePurchases,
  };
};

export const paywallPurchasesListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const userId = await userIdFromSession(request);
    if (!userId) {
      throw new UnauthorizedException();
    }

    const query = getListQuery(request);
    const purchases = await searchPaywallPurchasesList({
      userId,
      ...query,
    });
    return toSafeJson(purchases as unknown) as PaywallPurchasesListResult;
  } catch (error) {
    return handleServerError(error);
  }
};
