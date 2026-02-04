import type { LoaderFunctionArgs } from 'react-router';

import { InvalidException, UnauthorizedException } from '~/.server/lib/exceptions';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type PaywallContentSchema,
  paywallContentSchema,
} from '~/.server/schemas/payments';
import { protectedPaywallContent } from '~/.server/services/protected/social-paywall-contents.service';
import { userIdFromSession } from '~/.server/services/session.service';

export const paywallContentLoader = async ({ request, params }: LoaderFunctionArgs) => {
  try {
    const userId = await userIdFromSession(request);
    if (!userId) {
      throw new UnauthorizedException();
    }
    const { id } = params;
    if (!id) throw new InvalidException('Social ID is required');
    const { key } = validateSearchParams<PaywallContentSchema>(
      request,
      paywallContentSchema,
    );
    const paymentHeader = request.headers.get('PAYMENT-SIGNATURE') || undefined;
    return protectedPaywallContent({ userId, socialDocId: id, key, paymentHeader });
  } catch (error) {
    return handleServerError(error);
  }
};
