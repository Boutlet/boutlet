import { prisma } from '~/.server/db/prisma/prisma';

export const getUserPrimaryAccount = async (userId: string) => {
  return prisma.userAccount.findFirst({
    where: {
      userId,
      isPrimary: true,
    },
  });
};
