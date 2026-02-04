import type { Avatar, User, Visitor } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';

import { findAiChatList } from '../ai/ai-chat.service';
import { visitedCookie } from '../cookie.service';
import { userSession, visitorSession } from '../session.service';
import { extractVisitorData, extractVisitorPageData, generateRandomName } from './utils';

export const createOrFindVisitor = async (request: Request) => {
  const visitorData = await extractVisitorData(request);
  const visitor: Visitor = await prisma().visitor.findUnique({
    where: { fingerprint: visitorData.fingerprint },
  });
  if (visitor) return visitor;
  return await prisma().visitor.create({
    data: {
      name: generateRandomName(),
      ...visitorData,
    },
  });
};

export const visit = async (request: Request) => {
  const { visited, setVisited } = await visitedCookie(request);
  const { getVisitor, setVisitor, commitVisitor } = await visitorSession(request);
  const existingVisitor = getVisitor();
  let visitor: Visitor = null;
  if (existingVisitor) {
    const { currentPage, currentSearch } = extractVisitorPageData(request);
    visitor = await prisma().visitor.findUnique({
      where: { id: existingVisitor.id },
    });
    if (!visitor) {
      visitor = await createOrFindVisitor(request);
      setVisitor({ id: visitor.id });
    } else {
      visitor = await prisma().visitor.update({
        where: { id: existingVisitor.id },
        data: {
          currentPage,
          currentSearch,
          ...(!visited && { visitCount: { increment: 1 } }),
          pageViews: { increment: 1 },
          ...(!visited && { lastVisitAt: new Date() }),
          lastActivityAt: new Date(),
        },
      });
    }
  } else {
    visitor = await createOrFindVisitor(request);
    setVisitor({ id: visitor.id });
  }

  // 유저 세션 체크 및 연장
  const { getUser, commitUser } = await userSession(request);
  const ExistingUser = getUser();
  let user: User & { currentAvatar: Avatar } = null;
  let extendUserSessionCookie = null;
  if (ExistingUser) {
    user = await prisma().user.findUnique({
      where: { id: ExistingUser.id },
      include: { currentAvatar: true },
    });
    extendUserSessionCookie = commitUser();
  }

  const headers = new Headers();
  if (!visited) headers.append('Set-Cookie', setVisited(true));
  if (extendUserSessionCookie) headers.append('Set-Cookie', extendUserSessionCookie);
  headers.append('Set-Cookie', commitVisitor());

  // AI 챗 최근 세션
  // TODO: 유저 로그인한 경우
  const recentlyAiChats = findAiChatList({
    visitorId: visitor.id,
    take: 8,
    skip: 0,
  });

  return {
    visitor,
    user,
    headers,
    recentlyAiChats,
  };
};

export const getVisitor = async (request: Request) => {
  const { getVisitor } = await visitorSession(request);
  const existingVisitor = getVisitor();
  if (existingVisitor) {
    return prisma().visitor.findUnique({
      where: { id: existingVisitor.id },
    });
  }
  throw new NotFoundException('Visitor not found');
};
