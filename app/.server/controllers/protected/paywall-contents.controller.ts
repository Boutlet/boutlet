import type { LoaderFunctionArgs } from 'react-router';

import { handleServerError } from '~/.server/lib/utils';

export const paywallContentLoader = async ({
  request: _,
  params: __,
}: LoaderFunctionArgs) => {
  try {
    // const userId = await userIdFromSession(request);
    // if (!userId) {
    //   throw new UnauthorizedException();
    // }
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const { key } = validateSearchParams<PaywallContentSchema>(
    //   request,
    //   paywallContentSchema,
    // );
    // const paymentHeader = request.headers.get('PAYMENT-SIGNATURE') || undefined;
    // return protectedPaywallContent({ userId, socialDocId: id, key, paymentHeader });
  } catch (error) {
    return handleServerError(error);
  }
};
