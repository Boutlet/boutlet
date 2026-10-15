import type { Prisma } from '@prisma/client';

/** Official and promoted content never exposes its internal operator as a public speaker. */
export function visibleSidebarAuthorWhere(): Prisma.PostWhereInput {
  return {
    authorId: { not: null },
    AND: [
      {
        OR: [
          { boutRoot: { is: null } },
          { boutRoot: { is: { publicationOrigin: 'USER_CREATED' } } },
        ],
      },
      {
        OR: [
          { mission: { is: null } },
          { mission: { is: { publicationOrigin: 'USER_CREATED' } } },
        ],
      },
    ],
  };
}
