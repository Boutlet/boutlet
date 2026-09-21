import { create } from 'zustand';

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

/** Keep the choice across virtual rows, detail navigation and comment overlays. */
export function usePostOriginal(postId: string, language: string) {
  const key = JSON.stringify([postId, language.toLowerCase().split('-')[0]]);
  const showOriginal = usePostTranslationView((state) => state.originals.has(key));
  const setOriginal = usePostTranslationView((state) => state.setOriginal);
  return { showOriginal, setShowOriginal: (value: boolean) => setOriginal(key, value) };
}
