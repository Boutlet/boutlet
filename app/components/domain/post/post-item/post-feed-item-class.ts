/** Feed cards: edge-to-edge on mobile, bordered tiles from tablet up. */
export const postFeedItemSurfaceClassName =
  'cursor-pointer shadow-xs t:shadow-none dark:shadow-none border-border-subtle bg-surface t:rounded-2xl t:border t:border-border-subtle t:bg-surface-raised has-[[data-post-detail-link]:focus-visible]:ring-2 has-[[data-post-detail-link]:focus-visible]:ring-ring';

/** Stretch media past the card padding so images/videos meet the viewport on mobile. */
export const postFeedItemMediaBleedClassName =
  '[&_figure]:-mx-5 [&_figure]:w-[calc(100%+2.5rem)] [&_figure_.rounded-xl]:rounded-none t:[&_figure]:mx-0 t:[&_figure]:w-full t:[&_figure_.rounded-xl]:rounded-xl';
