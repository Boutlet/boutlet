import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import type { DefaultArgs } from '@prisma/client/runtime/client';

import { env } from '~/.server/lib/utils';

export type PrismaTx = Omit<
  PrismaClient<Prisma.PrismaClientOptions, Prisma.LogLevel, DefaultArgs>,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
>;

const adapter = new PrismaPg({ connectionString: env('POSTGRESQL_URL') });
export const prisma = new PrismaClient({ adapter });
