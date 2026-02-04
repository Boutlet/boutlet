import { CredentialKind } from '@prisma/client';

import type { RegisterInfo } from '~/.server/controllers/users/register.controller';
import { prisma } from '~/.server/db/prisma/prisma';
import { AlreadyExistsException, NotFoundException } from '~/.server/lib/exceptions';

interface RegisterUserArgs {
  visitorId: string;
  name: string;
  handle: string;
  registerInfo: RegisterInfo;
}

export const registerUser = async ({
  visitorId,
  name,
  handle,
  registerInfo,
}: RegisterUserArgs) => {
  const normalizedEmail = registerInfo.email.trim().toLowerCase();
  const normalizedHandle = handle.toLowerCase();

  return prisma().$transaction(async (tx) => {
    const visitor = await tx.visitor.findUnique({
      where: { id: visitorId },
      select: { id: true },
    });
    if (!visitor) {
      throw new NotFoundException('Visitor not found');
    }

    const [emailUser, handleUser] = await Promise.all([
      tx.user.findFirst({
        where: { email: normalizedEmail },
        select: { id: true },
      }),
      tx.user.findFirst({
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
        name,
        handle: normalizedHandle,
      },
    });

    const publicData: Record<string, string> = {
      email: registerInfo.profile.email,
    };
    if (registerInfo.profile.avatarImage) {
      publicData.avatarImage = registerInfo.profile.avatarImage;
    }

    await tx.userCredential.create({
      data: {
        userId: user.id,
        kind: CredentialKind.oauth,
        provider: registerInfo.oauth,
        identifier: registerInfo.profile.email ?? normalizedEmail,
        publicData,
      },
    });

    await tx.visitor.update({
      where: { id: visitorId },
      data: { userId: user.id },
    });

    return user;
  });
};
