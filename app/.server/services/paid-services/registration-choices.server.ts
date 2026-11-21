import { prisma } from '~/.server/db/prisma/prisma';

export async function loadVerifiedServiceWallets(viewerId: string) {
  return prisma.userAccount.findMany({
    where: {
      userId: viewerId,
      kind: 'EOA',
      verifiedAt: { not: null },
      revokedAt: null,
    },
    select: { id: true, address: true, label: true },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function loadServiceRegistrationChoices(viewerId: string) {
  const accounts = await loadVerifiedServiceWallets(viewerId);
  return {
    wallets: accounts.map(({ address, label }) => ({
      value: address,
      label: label ? `${label} · ${address}` : address,
    })),
  };
}
