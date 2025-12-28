import { nanoid } from 'nanoid';

import { DAY } from '~/common/constants';

import { delRedis, getRedisJson, RedisDB, setRedisJson } from '../lib/redis';
import {
  USER_SESSION_REFRESH_MIN_SEC,
  USER_SESSION_TTL_SEC,
  userSessionCookie,
  visitorSessionCookie,
} from './cookie.service';

// * 접속자 세션
export interface VisitorSessionValue {
  id: string;
}

export const visitorSession = async (request: Request) => {
  const sessionCookie = await visitorSessionCookie(request);
  let sessionId = sessionCookie.sessionId;
  let visitor = sessionId
    ? await getRedisJson<VisitorSessionValue>(sessionId, RedisDB.SESSION)
    : null;
  if (sessionId && !visitor) sessionId = null; // 세션이 없으면 초기화

  return {
    getVisitor: () => visitor,
    setVisitor: async (newVisitor: VisitorSessionValue) => {
      if (!sessionId) sessionId = nanoid();
      await setRedisJson(sessionId, newVisitor, {
        db: RedisDB.SESSION,
        expire: 30 * DAY,
      });
      visitor = newVisitor;
      return visitor;
    },
    commitVisitor: () => sessionCookie.setSessionId(sessionId),
  };
};

export const visitorIdFromSession = async (request: Request) => {
  const visitor = (await visitorSession(request))?.getVisitor();
  return visitor ? visitor.id : null;
};

// * 유저 세션
export interface UserSessionValue {
  id: string;
  visitorId: string;
  extendedAt: number;
}

export const userSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  let sessionId = sessionCookie.sessionId;
  let user = sessionId
    ? await getRedisJson<UserSessionValue>(sessionId, RedisDB.SESSION)
    : null;
  if (sessionId && !user) sessionId = null; // 세션이 없으면 초기화

  // 세션 연장 로직
  let shouldSetCookie = false;
  if (sessionId && user) {
    const now = Date.now();
    const extendedAt = user.extendedAt ?? 0;
    if (now - extendedAt >= USER_SESSION_REFRESH_MIN_SEC * 1000) {
      user = { ...user, extendedAt: now };
      await setRedisJson(sessionId, user, {
        db: RedisDB.SESSION,
        expire: USER_SESSION_TTL_SEC,
      });
      shouldSetCookie = true;
    }
  }

  return {
    getUser: () => user,
    setUser: async (newUser: Omit<UserSessionValue, 'extendedAt'>) => {
      if (!sessionId) sessionId = nanoid();
      const now = Date.now();
      const value: UserSessionValue = { ...newUser, extendedAt: now };
      await setRedisJson(sessionId, value, {
        db: RedisDB.SESSION,
        expire: USER_SESSION_TTL_SEC,
      });
      user = value;
      shouldSetCookie = true;
      return user;
    },
    commitUser: () =>
      shouldSetCookie && sessionId ? sessionCookie.setSessionId(sessionId) : null,
  };
};

export const userIdFromSession = async (request: Request) => {
  const user = (await userSession(request))?.getUser();
  return user ? user.id : null;
};

export const clearUserSession = async (request: Request) => {
  const sessionCookie = await userSessionCookie(request);
  const sessionId = sessionCookie.sessionId;
  if (sessionId) {
    // Redis 세션 삭제
    await delRedis(sessionId, RedisDB.SESSION);
  }
  return sessionCookie.clearSessionId();
};
