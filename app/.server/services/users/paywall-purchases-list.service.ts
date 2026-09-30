import { PostPaywallPurchaseStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';

interface SearchPaywallPurchasesListArgs {
  userId: string;
  network?: string;
  tokenSymbol?: string;
  tokenAddress?: string;
  payTo?: string;
  beneficiary?: string;
  scheme?: string;
  status?: PostPaywallPurchaseStatus;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export const searchPaywallPurchasesList = async ({
  userId,
  network,
  tokenSymbol,
  tokenAddress,
  payTo,
  beneficiary,
  scheme,
  status = PostPaywallPurchaseStatus.COMPLETED,
  orderBy = 'desc',
  limit = 40,
  cursor,
}: SearchPaywallPurchasesListArgs) => {
  const orderByValue = [{ createdAt: orderBy }, { id: 'asc' as const }];

  const result = await searchPrisma(prisma.postPaywallPurchase, {
    where: {
      userId,
      ...(network && { network }),
      ...(tokenSymbol && { tokenSymbol }),
      ...(tokenAddress && { tokenAddress: tokenAddress.toLowerCase() }),
      ...(payTo && { payTo: payTo.toLowerCase() }),
      ...(beneficiary && { beneficiary: beneficiary.toLowerCase() }),
      ...(scheme && { scheme }),
      status,
    },
    include: {
      paywall: {
        select: {
          id: true,
          scope: true,
          title: true,
          description: true,
          preview: true,
          post: {
            select: {
              id: true,
              authorId: true,
              channelId: true,
              type: true,
              accessMode: true,
              title: true,
              previewText: true,
            },
          },
        },
      },
    },
    orderBy: orderByValue,
    limit,
    cursor,
  });
  return sanitizeNsfwPayload(result);
};
