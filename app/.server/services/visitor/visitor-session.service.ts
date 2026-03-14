import type { VisitorSession } from '@prisma/client';
import { nanoid } from 'nanoid';

import { prisma } from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import type { UserPreview } from '~/common/types/data.types';

import { visitorSessionCookie } from '../cookie.service';
import { userSession } from '../session.service';
import {
  extractVisitorSessionRequestData,
  isSameVisitorContext,
  SESSION_IDLE_TIMEOUT_MS,
} from './utils';

const nowMinusIdleTimeout = () => new Date(Date.now() - SESSION_IDLE_TIMEOUT_MS);

const createSessionKey = () => nanoid(32);

const findActiveVisitorSessionBySessionKey = async (sessionKey: string) => {
  return prisma.visitorSession.findFirst({
    where: {
      sessionKey,
      lastActivityAt: {
        gte: nowMinusIdleTimeout(),
      },
    },
  });
};

const closeVisitorSession = async (id: string, endedAt = new Date()) => {
  return prisma.visitorSession.update({
    where: { id },
    data: {
      endedAt,
    },
  });
};

const createVisitorSession = async ({
  request,
  userId,
  sessionKey,
}: {
  request: Request;
  userId?: string | null;
  sessionKey: string;
}) => {
  const data = await extractVisitorSessionRequestData(request);
  const now = new Date();

  return prisma.visitorSession.create({
    data: {
      userId: userId ?? null,
      sessionKey,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      countryCode: data.countryCode ?? null,
      region: data.region ?? null,
      city: data.city ?? null,
      deviceType: data.deviceType ?? 'unknown',
      browserName: data.browserName ?? null,
      browserVersion: data.browserVersion ?? null,
      osName: data.osName ?? null,
      osVersion: data.osVersion ?? null,
      acceptLanguage: data.acceptLanguage ?? null,
      screenResolution: data.screenResolution ?? null,
      referrer: data.referrer ?? null,
      landingPath: data.path,
      landingSearch: data.search ?? null,
      lastPath: data.path,
      lastSearch: data.search ?? null,
      pageViews: 1,
      startedAt: now,
      lastActivityAt: now,
      endedAt: null,
    },
  });
};

const touchVisitorSession = async ({
  session,
  request,
  userId,
}: {
  session: VisitorSession;
  request: Request;
  userId?: string | null;
}) => {
  const data = await extractVisitorSessionRequestData(request);
  const now = new Date();

  return prisma.visitorSession.update({
    where: { id: session.id },
    data: {
      userId: userId ?? session.userId ?? null,
      // 필요 시 최신 값으로 보정
      countryCode: data.countryCode ?? session.countryCode,
      region: data.region ?? session.region,
      city: data.city ?? session.city,
      deviceType: data.deviceType ?? session.deviceType,
      browserName: data.browserName ?? session.browserName,
      browserVersion: data.browserVersion ?? session.browserVersion,
      osName: data.osName ?? session.osName,
      osVersion: data.osVersion ?? session.osVersion,
      acceptLanguage: data.acceptLanguage ?? session.acceptLanguage,
      screenResolution: data.screenResolution ?? session.screenResolution,
      // referrer는 최초 유입 referrer를 보존하고 싶으면 session.referrer 유지
      // 여기선 새로운 referrer가 들어오면 보정 가능하게 처리
      referrer: session.referrer ?? data.referrer ?? null,
      lastPath: data.path,
      lastSearch: data.search ?? null,
      lastActivityAt: now,
      pageViews: {
        increment: 1,
      },
    },
  });
};

/**
 * 요청마다 VisitorSession을 보장
 * - 활성 세션 있으면 갱신
 * - 없거나 만료되었으면 새 세션 생성
 */
export const visit = async (request: Request) => {
  const { getSession, commitSession } = await userSession(request);
  const loggedIn = getSession();

  let user: UserPreview | null = null;
  let userId: string | null = null;
  let extendUserSessionCookie: string | null = null;

  if (loggedIn?.id) {
    user = (await prisma.user.findUnique({
      where: { id: loggedIn.id },
      select: {
        id: true,
        kind: true,
        email: true,
        displayName: true,
        handle: true,
        bio: true,
        currentAvatar: {
          select: {
            id: true,
            renderCache: true,
          },
        },
      },
    })) as any as UserPreview | null;

    if (user) {
      userId = user.id;
      extendUserSessionCookie = commitSession();
    }
  }

  const visitorCookie = await visitorSessionCookie(request);
  const existingSessionKey = visitorCookie.sessionKey;

  let session: VisitorSession | null = null;
  let nextSessionKey = existingSessionKey;

  if (existingSessionKey) {
    const activeSession = await findActiveVisitorSessionBySessionKey(existingSessionKey);

    if (activeSession) {
      const requestData = await extractVisitorSessionRequestData(request);

      // 같은 쿠키라도 IP/UA 컨텍스트가 크게 달라지면 새 세션 발급
      if (isSameVisitorContext(activeSession, requestData)) {
        session = await touchVisitorSession({
          session: activeSession,
          request,
          userId,
        });
      } else {
        await closeVisitorSession(activeSession.id);
        nextSessionKey = createSessionKey();
        session = await createVisitorSession({
          request,
          userId,
          sessionKey: nextSessionKey,
        });
      }
    } else {
      // 만료된 세션일 수 있으므로 기존 세션Key로 남아있는 row가 있으면 endedAt 보정
      const staleSession = await prisma.visitorSession.findUnique({
        where: { sessionKey: existingSessionKey },
      });

      if (staleSession && !staleSession.endedAt) {
        await closeVisitorSession(staleSession.id);
      }

      nextSessionKey = createSessionKey();
      session = await createVisitorSession({
        request,
        userId,
        sessionKey: nextSessionKey,
      });
    }
  } else {
    nextSessionKey = createSessionKey();
    session = await createVisitorSession({
      request,
      userId,
      sessionKey: nextSessionKey,
    });
  }

  const headers = new Headers();

  if (extendUserSessionCookie) {
    headers.append('Set-Cookie', extendUserSessionCookie);
  }

  headers.append('Set-Cookie', visitorCookie.setSessionKey(nextSessionKey));

  return {
    visitorSession: session,
    user,
    headers,
  };
};

export const getVisitorSession = async (request: Request) => {
  const visitorCookie = await visitorSessionCookie(request);
  const sessionKey = visitorCookie.sessionKey;
  if (!sessionKey) {
    throw new NotFoundException('Visitor session not found');
  }
  const session = await prisma.visitorSession.findUnique({
    where: { sessionKey },
  });
  if (!session) {
    throw new NotFoundException('Visitor session not found');
  }
  return session;
};
