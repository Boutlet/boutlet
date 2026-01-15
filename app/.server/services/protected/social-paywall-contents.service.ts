import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel from '~/.server/db/mongoose/models/social';
import SocialPaywallContentModel from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import { toJson } from '~/.server/lib/utils';
import type { PaywallBlock } from '~/lib/social-note/types/social-block';

import { makeRequirements, makeRequirementsHeader, settlePayment } from '../x402/tmp';

// const TMP_PAID: Record<string, boolean> = {
//   // 'userId:socialId:paywallKey': true
// };

interface FindCommentListArgs {
  userId: string;
  socialId: string;
  key: string;
  paymentHeader?: string;
}

export const protectedPaywallContent = async ({
  userId,
  socialId,
  key,
  paymentHeader,
}: FindCommentListArgs) => {
  const [user, socialDoc, paywallContentExists] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
    SocialModel().findById(socialId),
    SocialPaywallContentModel().exists({
      socialDocId: socialId,
      key,
    }),
  ]);
  if (!user) {
    throw new NotFoundException('User not found');
  }
  if (!socialDoc) {
    throw new NotFoundException('Social document not found');
  }
  if (!paywallContentExists) {
    throw new NotFoundException('Paywall content not found');
  }

  // if (TMP_PAID[`${userId}:${socialId}:${key}`]) {
  //   const paywallContent = await SocialPaywallContentModel().findOne({
  //     socialDocId: socialId,
  //     key,
  //   });
  //   return toJson(paywallContent);
  // }

  const paywall = (socialDoc.structure as SocialStructure).blocks.find(
    (b) => b.type === 'paywall' && b.key === key,
  ) as PaywallBlock;
  if (!paywall) {
    throw new NotFoundException('Paywall block not found in social structure');
  }

  // 결제 헤더가 없는 경우 402 Payment Required 응답
  if (!paymentHeader) {
    console.info('💳 No payment provided, returning 402 Payment Required');
    const requirementsHeader = await makeRequirementsHeader({
      price: paywall.config.price.toString(),
      payTo: paywall.config.payTo,
    });
    return toJson(
      {
        error: 'Payment Required',
        message: 'This endpoint requires payment',
      },
      {
        status: 402,
        headers: { 'PAYMENT-REQUIRED': requirementsHeader },
      },
    );
  }

  // 결제 서명 헤더 있는 경우
  const paymentPayload = JSON.parse(
    Buffer.from(paymentHeader, 'base64').toString('utf-8'),
  );
  const requirement = await makeRequirements({
    price: paywall.config.price.toString(),
    payTo: paywall.config.payTo,
  });
  const settlementHeader = await settlePayment({ payload: paymentPayload, requirement });

  // if (!TMP_PAID[`${userId}:${socialId}:${key}`]) {
  //   TMP_PAID[`${userId}:${socialId}:${key}`] = true;
  // }

  const paywallContent = await SocialPaywallContentModel().findOne({
    socialDocId: socialId,
    key,
  });

  return toJson(paywallContent, {
    status: 200,
    headers: { 'PAYMENT-RESPONSE': settlementHeader },
  });
};
