import type { VisitorSession } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

import { visitorSessionCookie } from './cookie.service';

// * 방문자 세션
export const visitorSession = async (request: Request) => {
  const sessionCookie = await visitorSessionCookie(request);
  let sessionKey = sessionCookie.sessionKey;
  let sessionValue: VisitorSession | null = sessionKey
    ? await prisma.visitorSession.findUnique({
        where: { sessionKey },
      })
    : null;

  if (sessionKey && !sessionValue) {
    sessionKey = null;
  }

  return {
    getSession: () => sessionValue,
  };
};
