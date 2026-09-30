import type { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

import {
  type NsfwResponseFile,
  type NsfwResponseReferences,
  sanitizeNsfwPayload as projectPayload,
} from './nsfw-response';

async function loadResponseFiles(references: NsfwResponseReferences) {
  const rows: NsfwResponseFile[] = [];
  // Bound SQL parameter counts even for large feeds/snapshots.
  const length = Math.max(references.fileIds.length, references.keys.length);
  for (let offset = 0; offset < length; offset += 500) {
    const fileIds = references.fileIds.slice(offset, offset + 500);
    const keys = references.keys.slice(offset, offset + 500);
    const clauses: Prisma.UserFileWhereInput[] = [];
    if (fileIds.length) clauses.push({ id: { in: fileIds } });
    if (keys.length)
      clauses.push(
        { key: { in: keys } },
        { derivatives: { some: { key: { in: keys } } } },
      );
    rows.push(
      ...(await prisma.userFile.findMany({
        where: { OR: clauses },
        select: {
          id: true,
          key: true,
          nsfwStatus: true,
          blurhash: true,
          width: true,
          height: true,
          dominantColorHex: true,
          derivatives: { select: { key: true } },
        },
      })),
    );
  }
  return rows;
}

/** Apply the Server response policy before local loader data or SEO is serialized. */
export function sanitizeNsfwPayload<T>(payload: T): Promise<T> {
  return projectPayload(payload, {
    loadFiles: loadResponseFiles,
    cloudfrontDomain:
      process.env.AWS_CF_DOMAIN_URL ?? process.env.AWS_CLOUDFRONT_DOMAIN_URL,
  });
}
