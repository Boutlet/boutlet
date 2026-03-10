import { CredentialKind, Prisma } from '@prisma/client';

import type { RegisterInfo } from '~/.server/controllers/users/register.controller';
import { prisma } from '~/.server/db/prisma/prisma';
import { AlreadyExistsException } from '~/.server/lib/exceptions';

interface RegisterUserArgs {
  displayName: string;
  handle: string;
  registerInfo: RegisterInfo;
}

export const registerUser = async ({
  displayName,
  handle,
  registerInfo,
}: RegisterUserArgs) => {
  const normalizedEmail = registerInfo.email.trim().toLowerCase();
  const normalizedHandle = handle.trim().toLowerCase();
  const normalizedDisplayName = displayName.trim();

  try {
    return await prisma.$transaction(async (tx) => {
      const [emailUser, handleUser] = await Promise.all([
        tx.user.findUnique({
          where: { email: normalizedEmail },
          select: { id: true },
        }),
        tx.user.findUnique({
          where: { handle: normalizedHandle },
          select: { id: true },
        }),
      ]);

      if (emailUser) {
        throw new AlreadyExistsException('Email already registered', 'email');
      }

      if (handleUser) {
        throw new AlreadyExistsException('Handle already taken', 'handle');
      }

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          displayName: normalizedDisplayName,
          handle: normalizedHandle,
        },
      });

      const publicData: Record<string, any> = {
        profile: registerInfo.profile,
      };

      await tx.userCredential.create({
        data: {
          userId: user.id,
          kind: CredentialKind.OAUTH,
          provider: registerInfo.oauth,
          identifier: registerInfo.identifier,
          publicData,
        },
      });

      return user;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = Array.isArray(error.meta?.target) ? error.meta.target : [];
      if (target.includes('email')) {
        throw new AlreadyExistsException('Email already registered', 'email');
      }
      if (target.includes('handle')) {
        throw new AlreadyExistsException('Handle already taken', 'handle');
      }
      throw new AlreadyExistsException('User already exists');
    }

    throw error;
  }
};
