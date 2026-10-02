import { createContext, useContext } from 'react';

import type { usePostEditorMedia } from './use-post-editor-media';

export type PostEditorMedia = ReturnType<typeof usePostEditorMedia>;
export const PostEditorMediaContext = createContext<PostEditorMedia | null>(null);
export function usePostEditorMediaContext() {
  const media = useContext(PostEditorMediaContext);
  if (!media) throw new Error('Post editor media provider is missing');
  return media;
}
