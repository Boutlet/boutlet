import type { Prisma } from '@prisma/client';

/** Include exact classification labels without weakening the feed access filters. */
export function buildPostKeywordFilter(keyword?: string): Prisma.PostWhereInput {
  const text = keyword?.trim();
  if (!text) return {};
  const bare = text.replace(/^#+/, '').trim();
  const labels = [
    ...new Set([text, bare, text.toLowerCase(), bare.toLowerCase()].filter(Boolean)),
  ];
  return {
    OR: [
      { title: { contains: text, mode: 'insensitive' } },
      { contentText: { contains: text, mode: 'insensitive' } },
      { categories: { hasSome: labels } },
      { tags: { hasSome: labels } },
    ],
  };
}
