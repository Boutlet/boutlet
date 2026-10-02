import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ImagePlusIcon,
  LayoutListIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import { type CSSProperties, useRef, useState } from 'react';

import type { ImageCarouselItem } from '~/common/types/post-blocks-v1.types';
import {
  Button,
  type ButtonProps,
  ButtonSpinner,
} from '~/components/ui/primitives/button';
import {
  Carousel,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselTrack,
  CarouselViewport,
  useCarouselState,
} from '~/components/ui/primitives/carousel';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';
import { useUiTranslation } from '~/lib/i18n';

import { PostImageMedia } from '../../renderer/components/post-image-media';
import { resolvePostImage } from '../../renderer/utils/post-media';
import {
  EDITOR_IMAGE_CAROUSEL_LIMIT,
  parseCarouselItems,
} from '../media/image-carousel-editor-utils';
import {
  type PostEditorMedia,
  usePostEditorMediaContext,
} from '../media/post-editor-media-context';

function EditorCarouselImage({
  item,
  itemIndex,
  media,
  targetWidth,
}: {
  item: ImageCarouselItem;
  itemIndex: number;
  media: PostEditorMedia;
  targetWidth: number;
}) {
  const { index, visibleIndexes } = useCarouselState();
  const visible = visibleIndexes.includes(itemIndex);
  return (
    <PostImageMedia
      image={item}
      filesById={media.filesById}
      targetWidth={targetWidth}
      sizes={`(max-width: 768px) 88vw, ${targetWidth}px`}
      fit="contain"
      active={visible || itemIndex === index}
      load={visible || Math.abs(itemIndex - index) <= 1}
      allowFullscreen={false}
      onRefreshFile={media.refreshFile}
    />
  );
}

function ImageCarouselAction({
  label,
  disabled,
  tone = 'neutral',
  onClick,
  children,
}: Pick<ButtonProps, 'disabled' | 'tone' | 'onClick' | 'children'> & { label: string }) {
  return (
    <Button
      appearance="ghost"
      tone={tone}
      size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {label}
    </Button>
  );
}

function EditorCarouselAddPhoto({
  disabled,
  onClick,
}: Pick<ButtonProps, 'disabled' | 'onClick'>) {
  const ui = useUiTranslation();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            data-carousel-no-drag
            data-carousel-add-photo
            appearance="outline"
            tone="neutral"
            iconOnly
            aria-label={ui('editor.addPhotos')}
            disabled={disabled}
            className="size-12 rounded-xl border-dashed"
            onClick={onClick}
          />
        }
      >
        <ImagePlusIcon aria-hidden="true" className="size-5" />
      </TooltipTrigger>
      <TooltipContent side="top" size="sm">
        {ui('editor.addPhotos')}
      </TooltipContent>
    </Tooltip>
  );
}

export const ImageCarouselSpec = createReactBlockSpec(
  {
    type: 'imageCarousel',
    propSchema: {
      ...defaultProps,
      itemsJson: { default: '[]' },
      align: { default: '', values: ['', 'left', 'center', 'right', 'stretch'] as const },
      previewWidth: { default: 0 },
    },
    content: 'none',
  },
  {
    meta: { selectable: true, isolating: true },
    render: function EditorImageCarousel({ block, editor }) {
      const ui = useUiTranslation();
      const media = usePostEditorMediaContext();
      const [index, setIndex] = useState(0);
      const [error, setError] = useState<string | null>(null);
      const input = useRef<HTMLInputElement>(null);
      let items: ReturnType<typeof parseCarouselItems> = [];
      try {
        items = parseCarouselItems(block.props.itemsJson);
      } catch {
        /* Document validation exposes malformed props. */
      }
      const ratios = items.map((slide) => {
        const meta = resolvePostImage(media.filesById[slide.fileId]);
        return meta.width && meta.height ? meta.width / meta.height : 4 / 3;
      });
      const maxRatio = ratios.length ? Math.max(...ratios) : 4 / 3;
      const currentIndex = Math.min(index, Math.max(0, items.length - 1));
      const item = items[currentIndex];
      const upload = item ? media.uploads[`${block.id}:${item.id}`] : undefined;
      const editable = editor.isEditable;
      const imageWidthLimit =
        editable && items.length
          ? `min(${items.length > 1 ? 88 : 100}cqi, calc(100cqi - 4rem))`
          : `${items.length > 1 ? 88 : 100}cqi`;
      const act = (callback: () => void) => {
        try {
          callback();
          setError(null);
        } catch (cause) {
          setError(
            cause instanceof Error ? cause.message : ui('editor.finishPhotoUploads'),
          );
        }
      };
      return (
        <div
          contentEditable={false}
          className="w-full min-w-0 py-2"
          data-editor-image-carousel
        >
          {editable && (
            <div
              data-carousel-no-drag
              data-carousel-toolbar
              className="mb-2 flex flex-wrap items-center gap-1"
            >
              <input
                ref={input}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = '';
                  void media
                    .appendFiles(block.id, files)
                    .then(() => setError(null))
                    .catch((cause) =>
                      setError(
                        cause instanceof Error
                          ? cause.message
                          : ui('editor.photoUploadFailed'),
                      ),
                    );
                }}
              />
              <Button
                appearance="ghost"
                tone="neutral"
                size="sm"
                disabled={items.length >= EDITOR_IMAGE_CAROUSEL_LIMIT}
                onClick={() => input.current?.click()}
              >
                <ImagePlusIcon className="size-4" />
                {ui('editor.addPhotos')}
              </Button>
              <Button
                appearance="ghost"
                tone="neutral"
                size="sm"
                disabled={!items.length || items.some((photo) => !photo.fileId)}
                onClick={() => act(() => media.separateImages(block.id))}
              >
                <LayoutListIcon className="size-4" />
                {ui('editor.showAsSeparateImages')}
              </Button>
            </div>
          )}
          <Carousel
            count={items.length}
            index={currentIndex}
            onIndexChange={setIndex}
            label={ui('editor.imageSlider')}
            draggable
            align="center"
            edgeAligned={false}
            containScroll={false}
            navigationVisibility="hover"
            className="@container w-full min-w-0"
            style={
              {
                '--editor-carousel-height': `min(384px, calc(${imageWidthLimit} / ${maxRatio}))`,
              } as CSSProperties
            }
          >
            <div className="relative">
              <CarouselViewport className="overflow-hidden rounded-xl">
                <CarouselTrack className="items-center gap-2">
                  {items.map((slide, slideIndex) => {
                    const state = media.uploads[`${block.id}:${slide.id}`];
                    const ratio = ratios[slideIndex] ?? 4 / 3;
                    const targetWidth = Math.min(
                      1920,
                      Math.max(1, Math.round(384 * ratio)),
                    );
                    const showAddButton = editable && slideIndex === items.length - 1;
                    // The append action belongs to the last image's snap, not another slide.
                    return (
                      <CarouselItem
                        key={slide.id}
                        index={slideIndex}
                        className="basis-auto self-center"
                        style={{
                          width: showAddButton
                            ? `calc(var(--editor-carousel-height) * ${ratio} + 4rem)`
                            : `calc(var(--editor-carousel-height) * ${ratio})`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="relative shrink-0 overflow-hidden rounded-xl bg-muted"
                            style={{
                              width: `calc(var(--editor-carousel-height) * ${ratio})`,
                              aspectRatio: `${ratio}`,
                            }}
                          >
                            {slide.fileId ? (
                              <EditorCarouselImage
                                item={slide}
                                itemIndex={slideIndex}
                                media={media}
                                targetWidth={targetWidth}
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">
                                {state?.previewUrl && (
                                  <img
                                    src={state.previewUrl}
                                    alt={slide.alt ?? ''}
                                    draggable={false}
                                    className="absolute inset-0 h-full w-full object-contain opacity-50"
                                  />
                                )}
                                <div
                                  role="status"
                                  className="relative flex items-center gap-2 rounded-lg bg-background/90 px-3 py-2"
                                >
                                  {!state || state.status === 'failed' ? (
                                    <>{ui('editor.photoUploadFailed')}</>
                                  ) : (
                                    <>
                                      <ButtonSpinner className="size-4 animate-spin" />
                                      {ui('editor.uploadingPhotos')}
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                          {showAddButton && (
                            <EditorCarouselAddPhoto
                              disabled={items.length >= EDITOR_IMAGE_CAROUSEL_LIMIT}
                              onClick={(event) => {
                                event.stopPropagation();
                                input.current?.click();
                              }}
                            />
                          )}
                        </div>
                      </CarouselItem>
                    );
                  })}
                  {!items.length && (
                    <CarouselItem index={0} aria-label={ui('editor.addPhotos')}>
                      <div className="flex aspect-4/3 max-h-64 w-full items-center justify-center">
                        {editable && (
                          <EditorCarouselAddPhoto
                            onClick={(event) => {
                              event.stopPropagation();
                              input.current?.click();
                            }}
                          />
                        )}
                      </div>
                    </CarouselItem>
                  )}
                </CarouselTrack>
              </CarouselViewport>
              <CarouselPrevious
                size="sm"
                appearance="ghost"
                tone="neutral"
                className="size-9 bg-background/45 text-foreground shadow-sm backdrop-blur-sm hover:bg-background/65"
              />
              <CarouselNext
                size="sm"
                appearance="ghost"
                tone="neutral"
                className="size-9 bg-background/45 text-foreground shadow-sm backdrop-blur-sm hover:bg-background/65"
              />
            </div>
          </Carousel>
          {editable && item && (
            <div
              data-carousel-no-drag
              data-carousel-edit-controls
              className="mt-2 flex flex-col items-center gap-1"
            >
              <p data-carousel-position className="text-xs text-muted-foreground">
                {ui('posts.imagePosition', {
                  current: currentIndex + 1,
                  total: items.length,
                })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {upload?.status === 'failed' && !item.fileId && (
                  <ImageCarouselAction
                    label={ui('editor.retryUpload')}
                    onClick={() => void media.retryUpload(block.id, item.id)}
                  >
                    <RotateCcwIcon aria-hidden="true" className="size-4" />
                  </ImageCarouselAction>
                )}
                <ImageCarouselAction
                  disabled={currentIndex === 0}
                  label={ui('editor.movePhotoEarlier')}
                  onClick={() => {
                    media.moveItem(block.id, item.id, -1);
                    setIndex(currentIndex - 1);
                  }}
                >
                  <ArrowLeftIcon aria-hidden="true" className="size-4" />
                </ImageCarouselAction>
                <ImageCarouselAction
                  disabled={currentIndex === items.length - 1}
                  label={ui('editor.movePhotoLater')}
                  onClick={() => {
                    media.moveItem(block.id, item.id, 1);
                    setIndex(currentIndex + 1);
                  }}
                >
                  <ArrowRightIcon aria-hidden="true" className="size-4" />
                </ImageCarouselAction>
                <ImageCarouselAction
                  tone="danger"
                  label={ui('editor.removePhoto')}
                  onClick={() => {
                    media.removeItem(block.id, item.id);
                    setIndex(Math.max(0, currentIndex - 1));
                  }}
                >
                  <Trash2Icon aria-hidden="true" className="size-4" />
                </ImageCarouselAction>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-danger-text">
              {error}
            </p>
          )}
        </div>
      );
    },
    toExternalHTML: ({ block }) => (
      <div data-image-carousel data-items={block.props.itemsJson} />
    ),
  },
);
