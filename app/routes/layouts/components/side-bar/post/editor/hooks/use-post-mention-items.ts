import { useMemo } from 'react';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { debounce } from '~/lib/utils';

import type {
  MentionSuggestionItem,
  MentionUserCandidate,
} from '../types/post-editor.types';

function buildQuery(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue;
    q.set(k, String(v));
  }
  return q.toString();
}

export function usePostMentionItems(opts: {
  editor: any;
  minLength?: number;
  limit?: number;
  debounceMs?: number;
}) {
  const { editor, minLength = 1, limit = 10, debounceMs = 200 } = opts;

  return useMemo(() => {
    let abort: AbortController | null = null;

    const run = debounce(
      async (query: string, resolve: (items: MentionSuggestionItem[]) => void) => {
        if (!query || query.trim().length < minLength) {
          resolve([]);
          return;
        }

        abort?.abort();
        // eslint-disable-next-line react-hooks/immutability
        abort = new AbortController();

        const response = await safeFetch<{ items: MentionUserCandidate[] }, HandledError>(
          `/api/users/mentions?${buildQuery({ q: query.trim(), limit })}`,
          {
            method: 'GET',
            credentials: 'include',
            signal: abort.signal,
          },
        );

        if (response.ok === false) {
          if (response.cause && (response.cause as any)?.name !== 'AbortError') {
            console.error(
              response.data?.error?.message || 'Failed to fetch mention items',
            );
          }
          resolve([]);
          return;
        }

        const items: MentionSuggestionItem[] = (response.data.items ?? []).map((u) => ({
          key: u.id,
          title: u.displayName,
          user: u,
          onItemClick: () => {
            editor.insertInlineContent([
              {
                type: 'mention',
                props: {
                  id: u.id,
                  handle: u.handle,
                  displayName: u.displayName,
                },
              } as any,
              ' ',
            ]);
          },
        }));

        resolve(items);
      },
      debounceMs,
    );

    return (query: string) =>
      new Promise<MentionSuggestionItem[]>((resolve) => run(query, resolve));
  }, [debounceMs, editor, limit, minLength]);
}
