/** Feed cards: edge-to-edge on mobile, bordered tiles from tablet up. */
export const postFeedItemSurfaceClassName =
  'cursor-pointer shadow-xs t:shadow-none dark:shadow-none border-border-subtle bg-surface t:rounded-2xl t:border t:border-border-subtle t:bg-surface-raised has-[[data-post-detail-link]:focus-visible]:ring-2 has-[[data-post-detail-link]:focus-visible]:ring-ring';

/** Stretch image/video past card padding on mobile. Code, tables, and other figures stay inset. */
export const postFeedItemMediaBleedClassName =
  '[&_figure[data-post-media]]:-mx-5 [&_figure[data-post-media]]:w-[calc(100%+2.5rem)] [@media(max-width:799px)]:[&_figure[data-post-media]>div]:w-full! [@media(max-width:799px)]:[&_figure[data-post-media]>div]:max-w-none! [&_figure[data-post-media]_.rounded-xl]:rounded-none [&_figure[data-post-media]_figcaption]:px-5 t:[&_figure[data-post-media]]:mx-0 t:[&_figure[data-post-media]]:w-full t:[&_figure[data-post-media]_.rounded-xl]:rounded-xl t:[&_figure[data-post-media]_figcaption]:px-0';
