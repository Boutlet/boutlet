import { nanoid } from 'nanoid';

import { delRedis, getRedisJson, RedisDB, setRedisJson } from '../lib/redis';
import {
  USER_SESSION_REFRESH_MIN_SEC,
  USER_SESSION_TTL_SEC,
  userSessionCookie,
} from './cookie.service';

// * 유저 세션
export interface UserSessionValue {
  id: string;
  refreshedAt: number;
}

export const userSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  let sessionKey = sessionCookie.sessionKey;
  let sessionValue = sessionKey
    ? await getRedisJson<UserSessionValue>(sessionKey, RedisDB.SESSION)
    : null;
  if (sessionKey && !sessionValue) sessionKey = null; // 세션이 없으면 초기화

  // 세션 연장 로직
  let shouldSetCookie = false;
  if (sessionKey && sessionValue) {
    const now = Date.now();
    const refreshedAt = sessionValue.refreshedAt ?? 0;
    if (now - refreshedAt >= USER_SESSION_REFRESH_MIN_SEC * 1000) {
      sessionValue = { ...sessionValue, refreshedAt: now };
      await setRedisJson(sessionKey, sessionValue, {
        db: RedisDB.SESSION,
        expire: USER_SESSION_TTL_SEC,
      });
      shouldSetCookie = true;
    }
  }

  return {
    getSession: () => sessionValue,
    setSession: async (newUser: Omit<UserSessionValue, 'refreshedAt'>) => {
      if (!sessionKey) sessionKey = nanoid();
      const now = Date.now();
      const value: UserSessionValue = { ...newUser, refreshedAt: now };
      await setRedisJson(sessionKey, value, {
        db: RedisDB.SESSION,
        expire: USER_SESSION_TTL_SEC,
      });
      sessionValue = value;
      shouldSetCookie = true;
      return sessionValue;
    },
    commitSession: () =>
      shouldSetCookie && sessionKey ? sessionCookie.setSessionKey(sessionKey) : null,
  };
};

export const userIdFromSession = async (request: Request) => {
  const user = (await userSession(request))?.getSession();
  return user ? user.id : null;
};

export const clearUserSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  const sessionKey = sessionCookie.sessionKey;
  if (sessionKey) {
    // Redis 세션 삭제
    await delRedis(sessionKey, RedisDB.SESSION);
  }
  return sessionCookie.clearSessionKey();
};
