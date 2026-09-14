import { createContext, useContext } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
export type OpenPostComments = (
  post: SafePost,
  resources: HomePostsPage['resources'],
  intent: 'read' | 'write',
  trigger: HTMLElement,
) => void;
export const PostCommentsOverlayContext = createContext<OpenPostComments | null>(null);
export function useOpenPostComments() {
  const open = useContext(PostCommentsOverlayContext);
  if (!open) throw new Error('PostCommentsOverlayProvider is missing');
  return open;
}
