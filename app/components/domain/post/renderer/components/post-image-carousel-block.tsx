import { type CSSProperties, type RefObject, useEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import type {
  ImageCarouselBlock,
  ImageCarouselItem,
  InlineNode,
} from '~/common/types/post-blocks-v1.types';
import {
  Carousel,
  CarouselCounter,
  CarouselIndicators,
  type CarouselIndicatorsProps,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselTrack,
  CarouselViewport,
  useCarouselState,
} from '~/components/ui/primitives/carousel';
import { Dialog, DialogContent } from '~/components/ui/primitives/dialog';
import { useUiTranslation } from '~/lib/i18n';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
  RenderFilesById,
} from '../types/post-renderer.types';
import { useResolveInlineI18n } from '../utils/post-inline-i18n';
import { resolvePostImage } from '../utils/post-media';
import { PostImageMedia } from './post-image-media';
import { PostInlineRenderer } from './post-inline-renderer';

const EMPTY_INLINE_NODES: InlineNode[] = [];
// Selection belongs to presentation, so swipes do not alter a document or a draft.
// Bound this session-only cache to avoid retaining every post visited in a long feed.
const rememberedSlides = new Map<string, string>();
const MAX_REMEMBERED_SLIDES = 256;

export type PostImageCarouselBlockProps = {
  block: ImageCarouselBlock;
  filesById?: RenderFilesById;
  maxHeight?: number;
  /** Kept for renderer compatibility; carousel images always preserve their aspect ratio. */
  fitWithinMaxHeight?: boolean;
  /** Show the visual image position label in both inline and fullscreen views. */
  showCounter?: boolean;
  paginationPosition?: CarouselIndicatorsProps['position'];
  className?: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  userPostsType?: 'link' | 'none';
  onImageFullscreen?: (image: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
};

function ImageCarouselCaption({
  blockId,
  item,
  i18nByBlockId,
  i18nLocale,
  userPostsType,
  style,
}: Pick<PostImageCarouselBlockProps, 'i18nByBlockId' | 'i18nLocale' | 'userPostsType'> & {
  blockId: string;
  item: ImageCarouselItem;
  style?: CSSProperties;
}) {
  const caption = item.caption ?? EMPTY_INLINE_NODES;
  const { localizedNodes, plainText } = useResolveInlineI18n({
    i18nByBlockId,
    blockId,
    key: `item:${item.id}:caption`,
    locale: i18nLocale,
    sourceNodes: caption,
  });
  if (!caption.length && !localizedNodes?.length && !plainText) return null;
  return (
    <figcaption
      style={style}
      className="mt-1.5 min-w-0 text-center text-xs leading-relaxed wrap-break-word text-muted-foreground"
    >
      <PostInlineRenderer
        nodes={caption}
        localizedNodes={localizedNodes}
        plainText={plainText}
        userPostsType={userPostsType}
      />
    </figcaption>
  );
}

function ImageCarouselNavigation({
  fullscreen = false,
  position = 'bottom-center',
}: {
  fullscreen?: boolean;
  position?: CarouselIndicatorsProps['position'];
}) {
  const ui = useUiTranslation();
  const buttonClassName = fullscreen
    ? 'size-11 rounded-full bg-black/45 text-white/90 shadow-sm hover:bg-black/65 hover:text-white focus-visible:ring-white [&_svg]:size-5'
    : 'size-9 rounded-full bg-background/85 text-foreground shadow-sm backdrop-blur-sm hover:bg-background';
  return (
    <>
      <CarouselPrevious
        appearance="ghost"
        tone="neutral"
        aria-label={ui('posts.previousImage')}
        className={buttonClassName}
      />
      <CarouselIndicators
        position={fullscreen ? 'bottom-center' : position}
        getLabel={(index) => ui('posts.goToImage', { number: index + 1 })}
        className={cn(
          'rounded-full bg-black/45 px-1.5 py-0.5 text-white shadow-sm backdrop-blur-sm',
          fullscreen && 'bg-black/55 text-white [&_button]:focus-visible:ring-white',
        )}
      />
      <CarouselNext
        appearance="ghost"
        tone="neutral"
        aria-label={ui('posts.nextImage')}
        className={buttonClassName}
      />
    </>
  );
}

function InlineImageCarouselSlide({
  item,
  itemIndex,
  selectedIndex,
  filesById,
  maxHeight,
  fullscreenOpen,
  onRefreshFile,
  onImageFullscreen,
}: Pick<PostImageCarouselBlockProps, 'filesById' | 'onRefreshFile'> & {
  item: ImageCarouselItem;
  itemIndex: number;
  selectedIndex: number;
  maxHeight: number;
  fullscreenOpen: boolean;
  onImageFullscreen: NonNullable<
    Parameters<typeof PostImageMedia>[0]['onImageFullscreen']
  >;
}) {
  const { visibleIndexes } = useCarouselState();
  const meta = resolvePostImage(filesById?.[item.fileId]);
  const width = meta.width ?? 4;
  const height = meta.height ?? 3;
  const ratio = width / height;
  const visible = visibleIndexes.includes(itemIndex);
  const selected = itemIndex === selectedIndex;
  const targetWidth = Math.min(1920, Math.max(1, Math.round(maxHeight * ratio)));
  return (
    <CarouselItem
      index={itemIndex}
      className="basis-auto self-center overflow-hidden rounded-xl bg-muted"
      style={{
        // A shared height preserves each image ratio and keeps the track free of letterboxing.
        width: `calc(var(--post-carousel-height) * ${ratio})`,
        aspectRatio: `${width}/${height}`,
      }}
    >
      <PostImageMedia
        image={item}
        filesById={filesById}
        targetWidth={targetWidth}
        sizes={`(max-width: 768px) 88vw, ${targetWidth}px`}
        fit="contain"
        load={visible || Math.abs(itemIndex - selectedIndex) <= 1}
        active={!fullscreenOpen && (selected || visible)}
        onRefreshFile={onRefreshFile}
        onImageFullscreen={onImageFullscreen}
      />
    </CarouselItem>
  );
}

function ImageCarouselLightbox({
  block,
  filesById,
  onRefreshFile,
  index,
  onIndexChange,
  open,
  onOpenChange,
  returnFocus,
  showCounter,
}: Pick<PostImageCarouselBlockProps, 'block' | 'filesById' | 'onRefreshFile'> & {
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: RefObject<HTMLElement | null>;
  showCounter: boolean;
}) {
  const ui = useUiTranslation();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-label={ui('posts.imageCarousel')}
        initialFocus={closeButtonRef}
        finalFocus={returnFocus}
        backdropProps={{ className: 'bg-black/90 backdrop-blur-none dark:bg-black/90' }}
        viewportProps={{ className: 'p-0 t:p-0' }}
        closeButtonProps={{
          ref: closeButtonRef,
          label: ui('posts.closeImage_b8403'),
          className:
            'top-4 right-4 size-14 rounded-full text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white [&_svg]:size-8',
        }}
        className="m-0 h-dvh max-w-none items-center justify-center gap-0 rounded-none border-0 bg-transparent p-0 px-0 shadow-none data-ending-style:scale-100 data-starting-style:scale-100 t:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <Carousel
          count={block.items.length}
          index={index}
          onIndexChange={onIndexChange}
          label={ui('posts.imageCarousel')}
          navigationVisibility="always"
          className="w-full min-w-0"
        >
          <CarouselViewport className="h-[calc(100dvh-8rem)]">
            <CarouselTrack className="h-full">
              {block.items.map((item, itemIndex) => (
                <CarouselItem key={item.id} index={itemIndex} className="h-full">
                  <PostImageMedia
                    image={item}
                    filesById={filesById}
                    targetWidth={1920}
                    sizes="100vw"
                    fit="contain"
                    fullResolution
                    lazy={false}
                    load={itemIndex === index}
                    active={itemIndex === index}
                    allowFullscreen={false}
                    onRefreshFile={onRefreshFile}
                  />
                </CarouselItem>
              ))}
            </CarouselTrack>
          </CarouselViewport>
          {block.items.length > 1 && <ImageCarouselNavigation fullscreen />}
          <CarouselCounter
            show={showCounter}
            className="pointer-events-none absolute top-2 right-16 rounded-full bg-black/55 px-2 py-1 text-[11px] leading-none text-white"
            render={(position, count) =>
              ui('posts.imagePosition', { current: position + 1, total: count })
            }
          />
        </Carousel>
      </DialogContent>
    </Dialog>
  );
}

export function PostImageCarouselBlock({
  block,
  filesById,
  maxHeight = 560,
  showCounter = false,
  paginationPosition = 'bottom-center',
  className,
  i18nByBlockId,
  i18nLocale,
  userPostsType = 'link',
  onImageFullscreen,
  onRefreshFile,
}: PostImageCarouselBlockProps) {
  const ui = useUiTranslation();
  const [index, setIndex] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const figureRef = useRef<HTMLElement | null>(null);
  const itemIds = block.items.map((item) => item.id).join('|');
  useEffect(() => {
    const selectedId = rememberedSlides.get(block.id);
    const nextIndex = block.items.findIndex((item) => item.id === selectedId);
    setIndex(Math.max(0, nextIndex));
    // IDs are the selection identity; file URL and caption updates must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id, itemIds]);

  function changeIndex(nextIndex: number) {
    const normalized = Math.max(0, Math.min(block.items.length - 1, nextIndex));
    setIndex(normalized);
    const item = block.items[normalized];
    if (!item) return;
    rememberedSlides.delete(block.id);
    rememberedSlides.set(block.id, item.id);
    if (rememberedSlides.size > MAX_REMEMBERED_SLIDES) {
      rememberedSlides.delete(rememberedSlides.keys().next().value!);
    }
  }

  const firstItem = block.items[0];
  const selectedIndex = Math.min(index, Math.max(0, block.items.length - 1));
  const selectedItem = block.items[selectedIndex];
  useEffect(() => {
    if (!fullscreenOpen) return;
    const trigger =
      figureRef.current?.querySelector<HTMLElement>(
        '[data-slot="carousel-item"][data-active] button',
      ) ?? figureRef.current?.querySelector<HTMLElement>('[data-slot="carousel"]');
    if (trigger) returnFocusRef.current = trigger;
  }, [fullscreenOpen, selectedIndex]);
  const heightLimit = Number.isFinite(maxHeight) && maxHeight > 0 ? maxHeight : 560;
  const widestRatio = Math.max(
    ...block.items.map((item) => {
      const image = resolvePostImage(filesById?.[item.fileId]);
      return image.width && image.height ? image.width / image.height : 4 / 3;
    }),
    block.items.length ? 0 : 4 / 3,
  );
  const requestedWidth = block.props?.width;
  const containerStyle: CSSProperties = {
    width:
      requestedWidth && Number.isFinite(requestedWidth) && requestedWidth > 0
        ? requestedWidth
        : '100%',
    maxWidth: '100%',
  };
  if (!firstItem || !selectedItem) return null;

  return (
    <figure
      ref={figureRef}
      data-post-media="image-carousel"
      className={cn(
        'my-3 flex w-full flex-col',
        block.align === 'center' && 'items-center',
        block.align === 'right' && 'items-end',
        className,
      )}
    >
      <Carousel
        count={block.items.length}
        index={selectedIndex}
        onIndexChange={changeIndex}
        label={ui('posts.imageCarousel')}
        align="center"
        containScroll={false}
        className="@container/post-carousel min-w-0"
        style={
          {
            ...containerStyle,
            '--post-carousel-height': `min(${heightLimit}px, calc(${block.items.length > 1 ? 88 : 100}cqi / ${widestRatio}))`,
          } as CSSProperties
        }
      >
        <CarouselViewport className="relative overflow-hidden">
          <CarouselTrack className="items-center gap-3">
            {block.items.map((item, itemIndex) => (
              <InlineImageCarouselSlide
                key={item.id}
                item={item}
                itemIndex={itemIndex}
                selectedIndex={selectedIndex}
                filesById={filesById}
                maxHeight={heightLimit}
                fullscreenOpen={fullscreenOpen}
                onRefreshFile={onRefreshFile}
                onImageFullscreen={(image, trigger) => {
                  if (onImageFullscreen) onImageFullscreen(image);
                  else {
                    returnFocusRef.current = trigger;
                    setFullscreenOpen(true);
                  }
                }}
              />
            ))}
          </CarouselTrack>
        </CarouselViewport>
        <CarouselCounter
          show={showCounter}
          className={cn(
            'pointer-events-none absolute right-2 rounded-full bg-black/55 px-2 py-1 text-[11px] leading-none text-white',
            paginationPosition?.startsWith('top-') ? 'bottom-2' : 'top-2',
          )}
          render={(position, count) =>
            ui('posts.imagePosition', { current: position + 1, total: count })
          }
        />
        {block.items.length > 1 && (
          <ImageCarouselNavigation position={paginationPosition} />
        )}
      </Carousel>
      <ImageCarouselCaption
        key={selectedItem.id}
        blockId={block.id}
        item={selectedItem}
        i18nByBlockId={i18nByBlockId}
        i18nLocale={i18nLocale}
        userPostsType={userPostsType}
        style={containerStyle}
      />
      {!onImageFullscreen && (
        <ImageCarouselLightbox
          block={block}
          filesById={filesById}
          onRefreshFile={onRefreshFile}
          index={selectedIndex}
          onIndexChange={changeIndex}
          open={fullscreenOpen}
          onOpenChange={setFullscreenOpen}
          returnFocus={returnFocusRef}
          showCounter={showCounter}
        />
      )}
    </figure>
  );
}
