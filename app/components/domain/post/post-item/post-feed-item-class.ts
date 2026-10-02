/** Feed cards: edge-to-edge on mobile, bordered tiles from tablet up. */
export const postFeedItemSurfaceClassName =
  'cursor-pointer shadow-xs t:shadow-none dark:shadow-none border-border-subtle bg-surface t:rounded-2xl t:border t:border-border-subtle t:bg-surface-raised has-[[data-post-detail-link]:focus-visible]:ring-2 has-[[data-post-detail-link]:focus-visible]:ring-ring';

/** Feed media: full-width image/video blocks on mobile, wider carousel viewports above it. */
export const postFeedItemMediaBleedClassName = [
  // Body padding is 20px; ARTICLE thumbnails use 8px. Track padding keeps the end images at 20px.
  't:[--post-carousel-edge-gap:0.75rem]',
  '[&_figure[data-post-media]:not([data-post-media=image-carousel])]:-mx-5',
  '[&_figure[data-post-media]:not([data-post-media=image-carousel])]:w-[calc(100%+2.5rem)]',
  '[@media(max-width:799px)]:[&_figure[data-post-media]:not([data-post-media=image-carousel])>div]:w-full!',
  '[@media(max-width:799px)]:[&_figure[data-post-media]:not([data-post-media=image-carousel])>div]:max-w-none!',
  '[&_figure[data-post-media]:not([data-post-media=image-carousel])_.rounded-xl]:rounded-none',
  '[&_figure[data-post-media]:not([data-post-media=image-carousel])_figcaption]:px-5',
  't:[&_figure[data-post-media]:not([data-post-media=image-carousel])]:mx-0',
  't:[&_figure[data-post-media]:not([data-post-media=image-carousel])]:w-full',
  't:[&_figure[data-post-media]:not([data-post-media=image-carousel])_.rounded-xl]:rounded-xl',
  't:[&_figure[data-post-media]:not([data-post-media=image-carousel])_figcaption]:px-0',
].join(' ');

/** Match PostItem's mobile body padding at the ends of its full-width carousel track. */
export const postItemCarouselGutterClassName =
  '[--post-carousel-edge-gap:1.25rem] t:[--post-carousel-edge-gap:0px]';
