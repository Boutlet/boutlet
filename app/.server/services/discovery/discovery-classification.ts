import type { Prisma, PrismaClient } from '@prisma/client';

import type { DiscoveryPostsArgs } from './discovery.types';
import { DISCOVERY_TOPIC_DEFINITIONS, discoveryTopicKeys } from './discovery-topics';

type Classification = {
  categories: string[];
  tags: string[];
  relatedAssets: string[];
  channel: { slug: string } | null;
};
const classificationSelect = {
  categories: true,
  tags: true,
  relatedAssets: true,
  channel: { select: { slug: true } },
} as const satisfies Prisma.PostSelect;
const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase();
const classified = (value: Classification) =>
  value.categories.length > 0 || value.tags.length > 0;
export function currentDiscoveryTopics(
  source: Classification,
  parents: Classification[],
) {
  const direct = (value: Classification) => {
    const categories = new Set(value.categories.map(normalize));
    const tags = new Set(value.tags.map((tag) => normalize(tag).replace(/^#+/, '')));
    return Object.entries(DISCOVERY_TOPIC_DEFINITIONS)
      .filter(
        ([, definition]) =>
          definition.categories.some((item) => categories.has(normalize(item))) ||
          definition.tags.some((item) => tags.has(normalize(item))) ||
          (!classified(value) &&
            (definition.channelSlugs as readonly string[]).includes(
              value.channel?.slug ?? '',
            )),
      )
      .map(([key]) => key);
  };
  return new Set([
    ...direct(source),
    ...(!classified(source)
      ? parents.flatMap((parent, index) =>
          index > 0 && classified(parents[0]) ? [] : direct(parent),
        )
      : []),
  ]);
}

/** Recheck only the small authorized candidate batch against current content/parents. */
export async function filterCurrentDiscoveryClassification(
  ids: string[],
  args: DiscoveryPostsArgs,
  reader: Pick<PrismaClient, 'post'>,
): Promise<string[]> {
  const requiredTopics = discoveryTopicKeys(args.topic);
  if (
    !ids.length ||
    (!requiredTopics.length && !args.relatedAssets?.length && !args.hasAssets)
  )
    return ids;
  const rows = await reader.post.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      ...classificationSelect,
      mission: {
        select: { bout: { select: { rootPost: { select: classificationSelect } } } },
      },
      signal: {
        select: {
          mission: { select: { post: { select: classificationSelect } } },
          bout: { select: { rootPost: { select: classificationSelect } } },
        },
      },
    },
  });
  const requiredAssets =
    args.relatedAssets?.map((value) => value.trim().toUpperCase()) ?? [];
  return rows
    .filter((row) => {
      const parents = (
        row.signal
          ? [row.signal.mission?.post, row.signal.bout.rootPost]
          : [row.mission?.bout.rootPost]
      ).filter((value): value is Classification => !!value);
      if (requiredTopics.length) {
        const topics = currentDiscoveryTopics(row, parents);
        if (!requiredTopics.some((topic) => topics.has(topic))) return false;
      }
      const assets = new Set(
        [row, ...parents].flatMap((item) =>
          item.relatedAssets.map((value) => value.trim().toUpperCase()),
        ),
      );
      if (args.hasAssets && !assets.size) return false;
      return !requiredAssets.length || requiredAssets.some((value) => assets.has(value));
    })
    .map((row) => row.id);
}
