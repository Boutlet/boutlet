import { create } from 'zustand';

import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';

// Presentation state only; list data remains exclusively in TanStack Query.
// Memory survives SPA navigation, while SSR/new documents start with Masonry.
export const usePostFeedView = create<{
  layout: PostFeedLayout;
  setLayout: (layout: PostFeedLayout) => void;
  expandedPosts: ReadonlySet<string>;
  setPostExpanded: (key: string, expanded: boolean) => void;
}>((set) => ({
  layout: 'masonry',
  setLayout: (layout) => set({ layout }),
  expandedPosts: new Set(),
  setPostExpanded: (key, expanded) =>
    set((state) => {
      if (state.expandedPosts.has(key) === expanded) return state;
      const entries = new Set(state.expandedPosts);
      if (expanded) entries.add(key);
      else entries.delete(key);
      // Retain card expansion across virtual unmounts without unbounded history.
      while (entries.size > 500) entries.delete(entries.values().next().value!);
      return { expandedPosts: entries };
    }),
}));
