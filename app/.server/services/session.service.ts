import { nanoid } from 'nanoid';

import { DAY } from '~/common/constants';

import { getRedisJson, RedisDB, setRedisJson } from '../lib/redis';
import { visitorSessionCookie } from './cookie.service';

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
        expireTime: 30 * DAY,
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
