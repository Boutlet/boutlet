import { createContext, useContext } from 'react';

import type { SafePost } from '~/common/types/data.types';

export type PostMenuTarget = {
  id: string;
  boutContext?: SafePost['boutContext'];
  authorId: string;
  title?: string | null;
  previewText?: string | null;
  author?: { displayName?: string | null; handle?: string | null } | null;
};
export type PostMenuViewer = { id: string } | null;
export type PostMenuAction = 'delete' | 'report' | 'block';

export function postMenuPermissions(post: PostMenuTarget, viewer: PostMenuViewer) {
  const manage = !!viewer && viewer.id === post.authorId;
  return { manage, report: !manage, block: !manage && !!post.authorId };
}

export type PostMoreContextValue = {
  viewer: PostMenuViewer;
  canEdit: boolean;
  requestEdit: (post: PostMenuTarget) => void;
  requestAction: (
    kind: PostMenuAction,
    post: PostMenuTarget,
    trigger: HTMLElement | null,
  ) => boolean;
};
export const PostMoreContext = createContext<PostMoreContextValue | null>(null);
export const usePostMore = () => useContext(PostMoreContext);
