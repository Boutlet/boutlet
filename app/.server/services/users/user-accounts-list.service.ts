import { type UserAccountKind } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';

export const userAccountListSelect = {
  id: true,
  caip: true,
  address: true,
  kind: true,
  isPrimary: true,
  label: true,
  walletProvider: true,
  verifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface SearchUserAccountsListArgs {
  userId: string;
  kind?: UserAccountKind;
  keyword?: string;
  orderBy?: 'asc' | 'desc';
  limit?: number;
  cursor?: string | null;
}

export const searchUserAccountsList = async ({
  userId,
  kind,
  keyword,
  orderBy = 'desc',
  limit = 40,
  cursor,
}: SearchUserAccountsListArgs) => {
  const keywordTrimmed = keyword?.trim();

  let orderByValue: Array<Record<string, 'asc' | 'desc'>>;
  switch (orderBy) {
    case 'asc':
      orderByValue = [{ createdAt: 'asc' }, { id: 'asc' }];
      break;
    case 'desc':
    default:
      orderByValue = [{ createdAt: 'desc' }, { id: 'asc' }];
      break;
  }

  return searchPrisma(prisma.userAccount, {
    where: {
      userId,
      revokedAt: null,
      ...(kind && { kind }),
      ...(keywordTrimmed && {
        OR: [
          { label: { contains: keywordTrimmed, mode: 'insensitive' } },
          { address: { contains: keywordTrimmed, mode: 'insensitive' } },
        ],
      }),
    },
    select: userAccountListSelect,
    orderBy: orderByValue,
    limit,
    cursor,
  });
};
