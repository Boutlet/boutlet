import type { PrismaTx } from '~/.server/db/prisma/prisma';
import prisma from '~/.server/db/prisma/prisma';
import { InvalidException } from '~/.server/lib/exceptions';

// * AI 사용량 찾기 또는 생성
interface FindOrCreateAiUsageArgs {
  tx?: PrismaTx;
  visitorId?: string;
  userId?: string;
}

export const findOrCreateAiUsage = async ({
  tx,
  visitorId,
  userId,
}: FindOrCreateAiUsageArgs) => {
  if (!visitorId && !userId) {
    throw new InvalidException('Either visitorId or userId must be provided');
  }

  let aiUsage = await (tx || prisma).aiUsage.findFirst({
    where: {
      ...(visitorId && { visitorId }),
      ...(userId && { userId }),
    },
  });

  if (!aiUsage) {
    aiUsage = await (tx || prisma).aiUsage.create({
      data: {
        ...(visitorId && { visitorId }),
        ...(userId && { userId }),
      },
    });
  }

  return aiUsage;
};
