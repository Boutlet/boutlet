import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';

import { userSessionCookie } from './cookie.service';

export interface UserSessionValue {
  id: string;
  refreshedAt: number;
}

// * 유저 세션
export const userSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  let sessionKey = sessionCookie.sessionKey;
  let sessionValue: UserSessionValue | null = sessionKey
    ? await getRedisJson<UserSessionValue>(sessionKey, RedisDB.SESSION)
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
