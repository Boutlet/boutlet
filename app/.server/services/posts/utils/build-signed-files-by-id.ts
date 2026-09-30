import { prisma } from '~/.server/db/prisma/prisma';
import type { SignedFile } from '~/lib/api/posts/types/post.types';

import { signProtectedFilesById } from './sign-protected-files-by-id';

export async function buildSignedFilesById(
  fileIds: string[],
  ttlSeconds = 120,
): Promise<Record<string, SignedFile>> {
  if (fileIds.length === 0) {
    return {};
  }

  const files = await prisma.userFile.findMany({
    where: {
      id: { in: fileIds },
      deletedAt: null,
    },
    select: {
      id: true,
      mimeType: true,
      publicUrl: true,
      renderCache: true,
      nsfwStatus: true,
      blurhash: true,
      width: true,
      height: true,
      dominantColorHex: true,
    },
  });

  const rawFilesById = Object.fromEntries(
    files.map((file) => [
      file.id,
      { ...file, renderCache: file.renderCache as SignedFile['renderCache'] },
    ]),
  );
  return signProtectedFilesById(rawFilesById, ttlSeconds);
}
