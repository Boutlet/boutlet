import { createContext, useContext } from 'react';

import { useUiTranslation } from '~/lib/i18n';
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
  const ui = useUiTranslation();
  const context = useContext(CommentModerationContext);
  if (!context)
    throw new Error(ui('comments.commentMenusMustBeUsedWithinPostcommentslist_b31fd'));
  return context;
}
