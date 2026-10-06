import { useContext } from 'react';
import { create } from 'zustand';

import { PostDetailTranslationViewContext } from './post-detail-translation-view';

// Presentation only: never rewrite the shared post or its translation data.
export const usePostTranslationView = create<{
  originals: Set<string>;
  setOriginal: (key: string, original: boolean) => void;
}>((set) => ({
  originals: new Set(),
  setOriginal: (key, original) =>
    set((state) => {
      const originals = new Set(state.originals);
      if (original) originals.add(key);
      else originals.delete(key);
      return { originals };
    }),
}));

/** Feed choices survive virtual rows and comment overlays; details own their view. */
export function usePostOriginal(postId: string, language: string) {
  const detailView = useContext(PostDetailTranslationViewContext);
  const isDetailPost = detailView?.postId === postId;
  const key = JSON.stringify([postId, language.toLowerCase().split('-')[0]]);
  const showOriginal = usePostTranslationView(
    (state) => !isDetailPost && state.originals.has(key),
  );
  const setOriginal = usePostTranslationView((state) => state.setOriginal);
  if (isDetailPost)
    return {
      showOriginal: detailView.showOriginal,
      setShowOriginal: detailView.setShowOriginal,
    };
  return { showOriginal, setShowOriginal: (value: boolean) => setOriginal(key, value) };
}
