import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';

import { userSessionCookie } from './cookie.service';

export interface UserSessionValue {
  id: string;
  refreshedAt: number;
  /** Actual sign-in time; session refresh must never extend this timestamp. */
  authenticatedAt?: number;
}

// The caller has already verified the session cookie. No cookie parsing here.
export const readUserSession = (sessionKey: string) =>
  getRedisJson<UserSessionValue>(sessionKey, RedisDB.SESSION);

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
