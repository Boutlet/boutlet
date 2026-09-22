import { createContext, useContext } from 'react';

/** A single server snapshot keeps scheduled unlock markup consistent during hydration. */
export const PostPublicAccessContext = createContext<{
  snapshotAt: number;
  insidePaidRegion: boolean;
} | null>(null);

export function usePostPublicAccessContext() {
  return useContext(PostPublicAccessContext);
}
