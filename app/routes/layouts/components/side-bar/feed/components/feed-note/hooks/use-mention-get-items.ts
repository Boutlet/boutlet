import { useMemo } from 'react';

import { debounce, fetchJson, formatQuery } from '~/lib/utils';

type ClientUser = {
  handle: string;
  name: string;
  currentAvatar?: { largeUrl?: string; blurhash?: string };
};

export type MentionCandidate = {
  id: string;
  display: string;
  avatar?: ClientUser['currentAvatar'];
};

// BlockNote suggestion item (너가 커스텀 메뉴 쓸 거라면 이 타입으로)
export type MentionItem = {
  title: string;
  user: MentionCandidate;
  onItemClick: () => void;
  // key 옵션(있으면 좋음)
  key?: string;
};

export function useMentionGetItems(opts: {
  editor: any; // typeof schema.BlockNoteEditor 로 바꿔도 됨
  minLength?: number;
  limit?: number;
  debounceMs?: number;
}) {
  const { editor, minLength = 1, limit = 10, debounceMs = 250 } = opts;

  const getItems = useMemo(() => {
    let abort: AbortController | null = null;

    // ✅ debounce 된 함수는 "Promise resolve"를 직접 처리해야 함
    const run = debounce(
      async (query: string, resolve: (items: MentionItem[]) => void) => {
        if (!query || query.length < minLength) {
          resolve([]);
          return;
        }

        abort?.abort();
        // eslint-disable-next-line react-hooks/immutability
        abort = new AbortController();

        try {
          const data = await fetchJson<{ items: ClientUser[] }>(
            `/api/users?${formatQuery({ handle: query, limit })}`,
            { signal: abort.signal },
          );

          const candidates: MentionCandidate[] = data.items.map((u) => ({
            id: u.handle,
            display: u.name,
            avatar: u.currentAvatar,
          }));

          const items: MentionItem[] = candidates.map((u) => ({
            key: u.id,
            title: u.display,
            user: u,
            onItemClick: () => {
              editor.insertInlineContent([
                { type: 'mention', props: { id: u.id, name: u.display } } as any,
                ' ',
              ]);
            },
          }));

          resolve(items);
        } catch (err: any) {
          if (err?.name !== 'AbortError') {
            console.error(err);
          }
          resolve([]);
        }
      },
      debounceMs,
    );

    // ✅ SuggestionMenuController.getItems 형태로 래핑
    return (query: string) =>
      new Promise<MentionItem[]>((resolve) => run(query, resolve));
  }, [editor, minLength, limit, debounceMs]);

  return getItems;
}
