import { Prisma, PrismaClient } from '@prisma/client';
import type { DefaultArgs } from '@prisma/client/runtime/client';

export type PrismaTx = Omit<
  PrismaClient<Prisma.PrismaClientOptions, Prisma.LogLevel, DefaultArgs>,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
>;

let prismaClient: PrismaClient;

export const setPrisma = (client: PrismaClient) => {
  prismaClient = client;
};

export const prisma = () => {
  if (!prismaClient) throw new Error('Prisma not initialized');
  return prismaClient;
};
