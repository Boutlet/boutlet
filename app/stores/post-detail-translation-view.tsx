import { createContext, type ReactNode, useMemo, useState } from 'react';

type PostDetailTranslationView = {
  postId: string;
  showOriginal: boolean;
  setShowOriginal: (value: boolean) => void;
};

export const PostDetailTranslationViewContext =
  createContext<PostDetailTranslationView | null>(null);

/** A detail route starts in its requested language, independent of feed choices. */
export function PostDetailTranslationViewProvider({
  postId,
  children,
}: {
  postId: string;
  children: ReactNode;
}) {
  const [showOriginal, setShowOriginal] = useState(false);
  const value = useMemo(
    () => ({ postId, showOriginal, setShowOriginal }),
    [postId, showOriginal],
  );
  return (
    <PostDetailTranslationViewContext.Provider value={value}>
      {children}
    </PostDetailTranslationViewContext.Provider>
  );
}
