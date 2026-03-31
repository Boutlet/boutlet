import { prisma } from '~/.server/db/prisma/prisma';

import { signProtectedFilesById } from './sign-protected-files-by-id';

export async function buildSignedFilesById(
  fileIds: string[],
  ttlSeconds = 120,
): Promise<
  Record<
    string,
    {
      id: string;
      mimeType: string | null;
      publicUrl: string | null;
      renderCache: any | null;
    }
  >
> {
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
    },
  });

  const rawFilesById = Object.fromEntries(files.map((file) => [file.id, file]));
  return signProtectedFilesById(rawFilesById as any, ttlSeconds);
}
