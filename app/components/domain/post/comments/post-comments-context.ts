import { createContext, useContext } from 'react';

import { useUiTranslation } from '~/lib/i18n';
import type {
  CommentAuthor,
  CommentDTO,
  PostCommentsController,
} from '~/lib/posts/comments';

export type CommentViewer = CommentAuthor;

// Keep these instances outside the React Refresh component boundary so a hot
// update to the provider or its children cannot split their context identity.
export type CommentsData = PostCommentsController;
export type CommentsContextValue = {
  data: CommentsData;
  viewer: CommentViewer | null;
  postId: string;
  postAuthorId?: string | null;
  language: string;
  mode: CommentsData['mode'];
  draft: string;
  setDraft: (value: string) => void;
  target: CommentDTO | null;
  isFocused: boolean;
  setFocused: (value: boolean) => void;
  focusRequest: number;
  handledFocusRequest: number;
  acknowledgeFocus: (request: number) => void;
  submitting: boolean;
  notice: string | null;
  setNotice: (notice: string | null) => void;
  requireLogin: () => boolean;
  requestCompose: () => void;
  requestReply: (comment: CommentDTO) => void;
  requestEdit: (comment: CommentDTO) => void;
  cancelMode: () => void;
  submit: () => Promise<void>;
  mentionSearch?: (query: string, signal?: AbortSignal) => Promise<CommentAuthor[]>;
};
export const CommentsContext = createContext<CommentsContextValue | null>(null);
type ContentContextValue = Pick<
  CommentsContextValue,
  'viewer' | 'postAuthorId' | 'language' | 'requestReply' | 'requestEdit' | 'requireLogin'
> & {
  data: Omit<CommentsData, 'draft' | 'mode' | 'setDraft' | 'setMode'>;
  expandedThreads: ReadonlySet<string>;
  expandThread: (parentId: string) => void;
};
export const ContentContext = createContext<ContentContextValue | null>(null);

export function usePostCommentsUI() {
  const ui = useUiTranslation();
  const context = useContext(CommentsContext);
  if (!context)
    throw new Error(
      ui('comments.commentComponentsMustBeUsedWithinPostcommentsprovider_4158e'),
    );
  return context;
}

/** List consumers do not subscribe to draft, focus or composer mode changes. */
export function usePostCommentsContent() {
  const ui = useUiTranslation();
  const context = useContext(ContentContext);
  if (!context)
    throw new Error(
      ui('comments.commentListsMustBeUsedWithinPostcommentsprovider_ad300'),
    );
  return context;
}
