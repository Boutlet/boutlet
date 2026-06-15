import type { LinkPreview, LinkPreviewStatus, Prisma } from '@prisma/client';

import type { DraftBundleLinkPreview } from '~/lib/api/posts/types/post.types';

type LinkPreviewRecord = Pick<
  LinkPreview,
  | 'id'
  | 'url'
  | 'normalizedUrl'
  | 'title'
  | 'description'
  | 'imageUrl'
  | 'siteName'
  | 'faviconUrl'
  | 'status'
  | 'fetchedAt'
>;

const linkPreviewSelect = {
  id: true,
  url: true,
  normalizedUrl: true,
  title: true,
  description: true,
  imageUrl: true,
  siteName: true,
  faviconUrl: true,
  status: true,
  fetchedAt: true,
} as const;

export function mapLinkPreviewToBundleItem(
  record: LinkPreviewRecord,
): DraftBundleLinkPreview {
  return {
    id: record.id,
    url: record.url,
    normalizedUrl: record.normalizedUrl,
    title: record.title,
    description: record.description,
    image: record.imageUrl,
    siteName: record.siteName,
    favicon: record.faviconUrl,
    status: record.status as LinkPreviewStatus,
    fetchedAt: record.fetchedAt ? record.fetchedAt.toISOString() : null,
  };
}

export function buildLinkPreviewsById(
  records: LinkPreviewRecord[],
): Record<string, DraftBundleLinkPreview> {
  return Object.fromEntries(
    records.map((record) => [record.id, mapLinkPreviewToBundleItem(record)]),
  );
}

export async function fetchLinkPreviewsByIds(
  db: Prisma.TransactionClient | { linkPreview: Prisma.TransactionClient['linkPreview'] },
  ids: string[],
): Promise<Record<string, DraftBundleLinkPreview>> {
  if (ids.length === 0) {
    return {};
  }

  const records = await db.linkPreview.findMany({
    where: {
      id: { in: ids },
    },
    select: linkPreviewSelect,
  });

  return buildLinkPreviewsById(records);
}
