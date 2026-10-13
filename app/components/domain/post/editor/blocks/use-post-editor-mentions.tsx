import type { DefaultReactSuggestionItem } from '@boutlet/blocknote-react';
import { useCallback, useEffect, useRef } from 'react';

import { findMentionUsers } from '~/lib/posts/comments';

import { CommentAvatar } from '../../comments/comment-avatar';
import type { PostEditorInstance } from '../schema/post-editor-schema';

export function usePostEditorMentions(
  editor: PostEditorInstance,
  findUsers = findMentionUsers,
) {
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [editor]);
  return useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      request.current?.abort();
      if (!query.trim() || query.length > 32) return [];
      const controller = new AbortController();
      request.current = controller;
      try {
        const users = await findUsers(query, controller.signal);
        if (controller.signal.aborted) return [];
        return users
          .filter((user) => user.handle)
          .map((user) => ({
            title: user.displayName || user.handle!,
            subtext: `@${user.handle}`,
            icon: <CommentAvatar author={user} small />,
            onItemClick: () => {
              editor.insertInlineContent([
                {
                  type: 'mention',
                  props: {
                    id: user.id,
                    handle: user.handle!,
                    displayName: user.displayName ?? '',
                  },
                },
                ' ',
              ]);
            },
          }));
      } catch {
        return [];
      }
    },
    [editor, findUsers],
  );
}
