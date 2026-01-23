import {
  PaymentMethod,
  PaymentStatus,
  PaymentTargetType,
  PaywallAccessStatus,
} from '@prisma/client';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel from '~/.server/db/mongoose/models/social';
import SocialPaywallContentModel, {
  type SocialPaywallContent,
} from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import { toJson } from '~/.server/lib/utils';
import { PROTECTED_RESOURCE_TTL_SEC } from '~/common/config';
import type { Lean } from '~/common/types';
import type { PaywallBlock } from '~/lib/social-note/types/social-block';

import { signProtectedImagesInPaywallContents } from '../socials/utils/paywall-signed-url';
import {
  makeRequirements,
  makeRequirementsHeader,
  settlePayment,
} from '../x402/x402.service';

interface ProtectedPaywallContentArgs {
  userId: string;
  socialDocId: string;
  key: string;
  paymentHeader?: string;
}

export const protectedPaywallContent = async ({
  userId,
  socialDocId,
  key,
  paymentHeader,
}: ProtectedPaywallContentArgs) => {
  const [user, socialDoc, socialPost, paywallContentExists] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
    SocialModel().findById(socialDocId),
    prisma.social.findFirst({
      where: { docId: socialDocId },
    }),
    SocialPaywallContentModel().exists({
      socialDocId,
      key,
    }),
  ]);
  if (!user) {
    throw new NotFoundException('User not found');
  }
  if (!socialDoc) {
    throw new NotFoundException('Social document not found');
  }
  if (!socialPost) {
    throw new NotFoundException('Social post not found');
  }
  if (!paywallContentExists) {
    throw new NotFoundException('Paywall content not found');
  }

  const paywall = (socialDoc.structure as SocialStructure).blocks.find(
    (b) => b.type === 'paywall' && b.key === key,
  ) as PaywallBlock;
  if (!paywall) {
    throw new NotFoundException('Paywall block not found in social structure');
  }

  const paywallContent = await SocialPaywallContentModel()
    .findOne({
      socialDocId,
      key,
    })
    .lean<Lean<SocialPaywallContent>>();
  if (!paywallContent) {
    throw new NotFoundException('Paywall content not found after payment');
  }

  // * Paywall Access 체크해서 있으면 바로 컨텐츠 반환
  const paywallAccess = await prisma.socialPaywallAccess.findFirst({
    where: {
      userId,
      socialDocId,
      paywallKey: key,
      status: PaywallAccessStatus.active,
      grantedAt: { lte: new Date() },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  if (paywallAccess) {
    await signProtectedImagesInPaywallContents(
      [paywallContent],
      PROTECTED_RESOURCE_TTL_SEC,
    );
    return toJson(paywallContent);
  }

  // 결제 요구사항
  const { requirement, config } = await makeRequirements({
    network: paywall.config.network,
    price: paywall.config.price.toString(),
    payTo: paywall.config.payTo,
  });

  // * 결제 헤더가 없는 경우 402 Payment Required 응답
  if (!paymentHeader) {
    console.info('💳 No payment provided, returning 402 Payment Required');
    const requirementsHeader = await makeRequirementsHeader(requirement, config);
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

  // * 결제 서명 헤더 있는 경우
  const paymentPayload = JSON.parse(
    Buffer.from(paymentHeader, 'base64').toString('utf-8'),
  );
  const { result, settlementHeader } = await settlePayment({
    payload: paymentPayload,
    requirement,
  });

  // paywall access 생성
  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        userId,
        method: PaymentMethod.x402,
        status: PaymentStatus.succeeded,
        targetType: PaymentTargetType.socialPaywallContent,
        targetId: paywallContent._id.toString(),
        socialId: socialPost.id,
        socialDocId,
        paywallKey: key,
        amount: paywall.config.price,
        token: 'USDC',
        network: paywall.config.network,
        payTo: paywall.config.payTo,
        sellerUserId: socialPost.authorId,
      },
    });
    await tx.socialPaywallAccess.create({
      data: {
        userId,
        socialId: socialPost.id,
        socialDocId,
        paywallContentDocId: paywallContent._id.toString(),
        paywallKey: key,
        paymentId: payment.id,
        status: PaywallAccessStatus.active,
        metadata: result,
      },
    });
  });

  await signProtectedImagesInPaywallContents(
    [paywallContent],
    PROTECTED_RESOURCE_TTL_SEC,
  );
  return toJson(paywallContent, {
    status: 200,
    headers: { 'PAYMENT-RESPONSE': settlementHeader },
  });
};
