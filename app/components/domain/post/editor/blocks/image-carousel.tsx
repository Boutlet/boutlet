import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ImagePlusIcon,
  ImagesIcon,
  LayoutListIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import { useRef, useState } from 'react';

import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
import {
  Carousel,
  CarouselCounter,
  CarouselIndicators,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselTrack,
  CarouselViewport,
} from '~/components/ui/primitives/carousel';
import { Input } from '~/components/ui/primitives/input';
import { useUiTranslation } from '~/lib/i18n';

import { PostImageMedia } from '../../renderer/components/post-image-media';
import {
  carouselCaptionText,
  EDITOR_IMAGE_CAROUSEL_LIMIT,
  parseCarouselItems,
  serializeCarouselItems,
} from '../media/image-carousel-editor-utils';
import { usePostEditorMediaContext } from '../media/post-editor-media-context';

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
      const currentIndex = Math.min(index, Math.max(0, items.length - 1));
      const item = items[currentIndex];
      const upload = item ? media.uploads[`${block.id}:${item.id}`] : undefined;
      const editable = editor.isEditable;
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
          <Carousel
            count={items.length}
            index={currentIndex}
            onIndexChange={setIndex}
            label={ui('editor.imageSlider')}
            draggable
            className="w-full min-w-0"
          >
            <CarouselViewport className="overflow-hidden rounded-xl bg-muted">
              <CarouselTrack>
                {items.map((slide, slideIndex) => {
                  const state = media.uploads[`${block.id}:${slide.id}`];
                  return (
                    <CarouselItem key={slide.id} index={slideIndex}>
                      <div className="relative aspect-[4/3] max-h-96 w-full overflow-hidden">
                        {slide.fileId ? (
                          <PostImageMedia
                            image={slide}
                            filesById={media.filesById}
                            targetWidth={768}
                            fit="contain"
                            active={slideIndex === currentIndex}
                            load={Math.abs(slideIndex - currentIndex) <= 1}
                            allowFullscreen={false}
                            onRefreshFile={media.refreshFile}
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
                    </CarouselItem>
                  );
                })}
                {!items.length && (
                  <CarouselItem index={0}>
                    <div className="flex aspect-[4/3] max-h-64 items-center justify-center text-muted-foreground">
                      <ImagesIcon className="size-8" />
                    </div>
                  </CarouselItem>
                )}
              </CarouselTrack>
            </CarouselViewport>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                <CarouselPrevious size="sm" appearance="ghost" />
                <CarouselCounter className="min-w-10 text-center text-xs text-muted-foreground" />
                <CarouselNext size="sm" appearance="ghost" />
              </div>
              <CarouselIndicators />
            </div>
          </Carousel>
          {item?.caption?.length && !editable && (
            <p className="mt-1 text-center text-xs text-muted-foreground">
              {carouselCaptionText(item.caption)}
            </p>
          )}
          {editable && item && (
            <Input
              aria-label={ui('editor.photoCaption')}
              placeholder={ui('editor.photoCaption')}
              value={carouselCaptionText(item.caption)}
              onChange={(event) => {
                const caption = event.currentTarget.value;
                editor.updateBlock(block.id, {
                  props: {
                    itemsJson: serializeCarouselItems(
                      items.map((photo) =>
                        photo.id === item.id
                          ? {
                              ...photo,
                              caption: caption ? [{ type: 'text', text: caption }] : [],
                            }
                          : photo,
                      ),
                    ),
                  },
                });
              }}
              className="mt-2"
            />
          )}
          {editable && (
            <div data-carousel-no-drag className="mt-2 flex flex-wrap items-center gap-1">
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
              {item && (
                <div className="ml-auto flex gap-1">
                  {upload?.status === 'failed' && !item.fileId && (
                    <Button
                      appearance="ghost"
                      tone="neutral"
                      size="sm"
                      aria-label={ui('editor.retryUpload')}
                      onClick={() => void media.retryUpload(block.id, item.id)}
                    >
                      <RotateCcwIcon className="size-4" />
                    </Button>
                  )}
                  <Button
                    appearance="ghost"
                    tone="neutral"
                    size="sm"
                    disabled={currentIndex === 0}
                    aria-label={ui('editor.movePhotoEarlier')}
                    onClick={() => {
                      media.moveItem(block.id, item.id, -1);
                      setIndex(currentIndex - 1);
                    }}
                  >
                    <ArrowLeftIcon className="size-4" />
                  </Button>
                  <Button
                    appearance="ghost"
                    tone="neutral"
                    size="sm"
                    disabled={currentIndex === items.length - 1}
                    aria-label={ui('editor.movePhotoLater')}
                    onClick={() => {
                      media.moveItem(block.id, item.id, 1);
                      setIndex(currentIndex + 1);
                    }}
                  >
                    <ArrowRightIcon className="size-4" />
                  </Button>
                  <Button
                    appearance="ghost"
                    tone="danger"
                    size="sm"
                    aria-label={ui('editor.removePhoto')}
                    onClick={() => {
                      media.removeItem(block.id, item.id);
                      setIndex(Math.max(0, currentIndex - 1));
                    }}
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              )}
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
