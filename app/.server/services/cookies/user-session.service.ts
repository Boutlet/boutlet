import { createHash } from 'node:crypto';

import { prisma } from '~/.server/db/prisma/prisma';
import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';

import { userSessionCookie } from './cookie.service';

export interface UserSessionValue {
  id: string;
  refreshedAt: number;
  /** Actual sign-in time; session refresh must never extend this timestamp. */
  authenticatedAt?: number;
  authProvider?: string;
  credentialId?: string;
  appleAuthenticatedAt?: number;
}

// The caller has already verified the session cookie. No cookie parsing here.
export const readUserSession = async (sessionKey: string) => {
  const session = await getRedisJson<UserSessionValue>(sessionKey, RedisDB.SESSION);
  if (!session || session.authProvider !== 'apple') return session;
  if (
    !session.credentialId ||
    !Number.isSafeInteger(session.appleAuthenticatedAt) ||
    !Number.isSafeInteger(session.authenticatedAt) ||
    session.appleAuthenticatedAt! <= 0 ||
    session.authenticatedAt! <= 0
  )
    return null;
  const credential = await prisma.userCredential.findUnique({
    where: { id: session.credentialId },
    select: {
      userId: true,
      provider: true,
      identifier: true,
      isActive: true,
      extra: true,
    },
  });
  if (
    !credential ||
    credential.userId !== session.id ||
    credential.provider !== 'apple' ||
    !credential.isActive
  )
    return null;
  const extra = credential.extra as {
    appleRevokedAt?: unknown;
    appleClientId?: string;
  } | null;
  if (
    extra?.appleRevokedAt !== undefined &&
    (!Number.isSafeInteger(extra.appleRevokedAt) || (extra.appleRevokedAt as number) < 0)
  )
    return null;
  if (
    typeof extra?.appleRevokedAt === 'number' &&
    (session.authenticatedAt <= extra.appleRevokedAt ||
      session.appleAuthenticatedAt <= extra.appleRevokedAt)
  )
    return null;
  if (
    typeof extra?.appleClientId !== 'string' ||
    !extra.appleClientId ||
    !credential.identifier
  )
    return null;
  {
    const key =
      'apple-auth-revocation:' +
      createHash('sha256')
        .update(JSON.stringify([extra.appleClientId, credential.identifier]))
        .digest('hex');
    const cutoff = await getRedisJson<number>(key, RedisDB.SESSION);
    if (
      cutoff !== null &&
      (!Number.isSafeInteger(cutoff) ||
        cutoff < 0 ||
        session.appleAuthenticatedAt! <= cutoff)
    )
      return null;
  }
  return session;
};

// * 유저 세션
export const userSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  let sessionKey = sessionCookie.sessionKey;
  let sessionValue: UserSessionValue | null = sessionKey
    ? await readUserSession(sessionKey)
    : null;

  if (sessionKey && !sessionValue) {
    sessionKey = null;
  }

  return {
    getSession: () => sessionValue,
  };
};

// * 유저 세션에서 유저 ID 가져오기
export const userIdFromSession = async (request: Request) => {
  const session = (await userSession(request)).getSession();
  return session ? session.id : null;
};
