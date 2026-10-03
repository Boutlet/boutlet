import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

export type LinkPreviewApiResult = {
  id: string;
  url: string;
  normalizedUrl: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  status: 'SUCCESS' | 'BLOCKED' | 'FAILED';
  cached: boolean;
};

export async function fetchLinkPreviewMetadata(url: string, signal?: AbortSignal) {
  return safeFetch<LinkPreviewApiResult, HandledError>(
    `/api/posts/link/metadata?${new URLSearchParams({ url })}`,
    {
      method: 'GET',
      credentials: 'include',
      signal,
    },
  );
}
