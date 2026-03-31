import { useCallback, useRef } from 'react';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { useFeedStore } from '~/stores/use-feed-store';

import type { RenderFilesById } from '../types/post-renderer.types';

export function useRefreshSignedFiles() {
  const addFilesById = useFeedStore((state) => state.addFilesById);
  const inflightRef = useRef<Map<string, Promise<void>>>(new Map());

  const fetchRefreshedFiles = (fileIds: string[]) => {
    return safeFetch<{ filesById: RenderFilesById }, HandledError>(
      '/files/refresh-signed-urls',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ fileIds }),
      },
    );
  };

  const refreshFiles = useCallback(
    async (fileIds: string[]) => {
      const uniqueIds = [...new Set(fileIds.filter(Boolean))];
      if (uniqueIds.length === 0) return;

      const pending = uniqueIds.map((fileId) => {
        const existing = inflightRef.current.get(fileId);
        if (existing) return existing;

        const task = (async () => {
          try {
            const { ok, data } = await fetchRefreshedFiles([fileId]);
            if (ok === false) {
              console.error(data.error?.message || 'Failed to refresh signed file urls');
              return;
            }

            if (data.filesById) {
              addFilesById(data.filesById);
            }

            console.warn('refreshFiles API is not connected yet:', fileId);
          } finally {
            inflightRef.current.delete(fileId);
          }
        })();

        inflightRef.current.set(fileId, task);
        return task;
      });

      await Promise.all(pending);
    },
    [addFilesById],
  );

  const refreshFile = useCallback(
    async (fileId: string) => {
      await refreshFiles([fileId]);
    },
    [refreshFiles],
  );

  return {
    fetchRefreshedFiles,
    refreshFile,
    refreshFiles,
  };
}
