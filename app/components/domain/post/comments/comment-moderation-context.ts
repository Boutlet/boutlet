import { createContext, useContext } from 'react';

import type { CommentDTO } from '~/lib/posts/comments';

type CommentModeration = {
  requestModeration: (
    kind: 'delete' | 'report',
    comment: CommentDTO,
    trigger: HTMLElement | null,
  ) => boolean;
};
export const CommentModerationContext = createContext<CommentModeration | null>(null);

export function useCommentModeration() {
  const context = useContext(CommentModerationContext);
  if (!context) throw new Error('댓글 메뉴는 PostCommentsList 안에서 사용해야 합니다.');
  return context;
}
