/* eslint-disable react-hooks/rules-of-hooks */
import { defaultProps } from '@blocknote/core';
import { createReactBlockSpec, ToggleWrapper } from '@blocknote/react';
import { Loader2, Trash2Icon, View } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';

import ImageUp from '~/components/svg/image-up.svg?react';
import SettingsAdjust from '~/components/svg/settings-adjust.svg?react';
import { Label } from '~/components/ui/label';
import LazyImage from '~/components/ui/lazy-image';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { interpolate } from '~/lib/utils';

import PaywallPreview from '../../../renderer/components/post-locked-paywall/components/paywall-preview';
import PaywallThumbnail from '../../../renderer/components/post-locked-paywall/components/paywall-thumbnail';
import { useImageUpload } from '../../hooks/use-image-upload';
import type {
  PaywallOptionItem,
  PaywallThumbnailValue,
} from '../../types/paywall-block.types';
import {
  createDefaultOption,
  createStablePaywallKey,
  parseOptionsJson,
  parseThumbnailJson,
  stringifyOptions,
  stringifyThumbnailJson,
  toStringValue,
} from '../../utils/paywall-utils';
import EditorButton from '../editor-button';
import EditorInput from '../editor-input';
import PaywallOptionsDialog from './paywall-options-dialog';

export type PaywallBlockProps = {
  key: string;
  title: string;
  description: string;
  optionsJson: string;
  thumbnailJson: string;
};

export const PaywallBlockSpec = createReactBlockSpec(
  {
    type: 'paywall',
    propSchema: {
      ...defaultProps,
      key: {
        default: createStablePaywallKey(),
      },
      title: {
        default: '',
      },
      description: {
        default: '',
      },
      optionsJson: {
        default: stringifyOptions([createDefaultOption()]),
      },
      thumbnailJson: {
        default: '',
      },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => {
      const { t } = useRootLoaderData();
      const [optionsDialogOpen, setOptionsDialogOpen] = useState(false);
      const [isThumbnailUploading, setIsThumbnailUploading] = useState(false);
      const fileInputRef = useRef<HTMLInputElement | null>(null);

      // 썸네일 업로드 함수
      const { uploadPaywallThumbnail } = useImageUpload();

      // 블록 props 파싱
      const title = toStringValue(block.props.title);
      const description = toStringValue(block.props.description);
      const options = useMemo(
        () => parseOptionsJson(block.props.optionsJson),
        [block.props.optionsJson],
      );
      const thumbnail = useMemo(
        () => parseThumbnailJson(block.props.thumbnailJson),
        [block.props.thumbnailJson],
      );

      const handleSaveOptions = (nextOptions: PaywallOptionItem[]) => {
        editor.updateBlock(block, {
          props: {
            ...block.props,
            optionsJson: stringifyOptions(nextOptions),
          },
        });
      };

      const handleThumbnailRemove = () => {
        editor.updateBlock(block, {
          props: {
            ...block.props,
            thumbnailJson: '',
          },
        });
      };

      const handleThumbnailFileChange = async (
        e: React.ChangeEvent<HTMLInputElement>,
      ) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
          setIsThumbnailUploading(true);
          const uploaded = await uploadPaywallThumbnail(file, {
            paywallKey: String(block.props.key ?? ''),
          });
          const nextThumbnail: PaywallThumbnailValue = {
            fileId: uploaded.fileId ?? '',
            key: uploaded.key,
            url: uploaded.url,
            width: uploaded.width ?? null,
            height: uploaded.height ?? null,
            blurhash: uploaded.blurhash ?? null,
            dominantColorHex: uploaded.dominantColorHex ?? null,
            status: uploaded.status ?? 'processing',
          };
          editor.updateBlock(block, {
            props: {
              ...block.props,
              thumbnailJson: stringifyThumbnailJson(nextThumbnail),
            },
          });
        } finally {
          setIsThumbnailUploading(false);
        }
      };

      // 결제 카드 미리보기
      const [preview, setPreview] = useState(false);
      const previewData = useMemo(() => {
        const lockedPaywall = {
          id: '',
          key: String(block.props.key ?? ''),
          title,
          description,
          preview: {
            version: 1,
            totalTextLength: 10,
            items: [],
          },
          thumbnailFileId: thumbnail?.fileId ?? null,
          options: options.map((option) => ({
            ...option,
            tokenSymbol: option.token,
            priceDisplay: option.price,
            isDefault: option.isDefault === 'true',
          })),
        };
        return {
          lockedPaywall,
          thumbnail: thumbnail
            ? {
                id: thumbnail.fileId,
                mimeType: 'image/*',
                publicUrl: thumbnail.url,
                renderCache: {
                  original: {
                    url: thumbnail.url,
                    width: thumbnail.width,
                    height: thumbnail.height,
                    blurhash: thumbnail.blurhash,
                    dominantColorHex: thumbnail.dominantColorHex,
                  },
                },
                width: thumbnail.width,
                height: thumbnail.height,
                blurhash: thumbnail.blurhash,
                dominantColorHex: thumbnail.dominantColorHex,
              }
            : null,
        };
      }, [block.props.key, title, description, options, thumbnail]);

      const defaultOption =
        options.find((option) => option.isDefault === 'true') ?? options[0];

      const invalidOptions = options.some(
        (option) =>
          option.price === '' || option.payTo === '' || !option.network || !option.token,
      );

      const isInitialOpenedOptionsDialog = useRef(false);
      useLayoutEffect(() => {
        if (
          !isInitialOpenedOptionsDialog.current &&
          (options.length === 0 || invalidOptions)
        ) {
          setOptionsDialogOpen(true);
          isInitialOpenedOptionsDialog.current = true;
        }
      }, [options, invalidOptions]);

      return (
        <ToggleWrapper block={block} editor={editor}>
          <div className="w-full rounded-xl border border-(--bn-colors-border) bg-(--bn-colors-bg-option-card) p-3">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col items-start justify-between gap-3 md:flex-row">
                <div className="min-w-0">
                  {invalidOptions ? (
                    <div className="text-[15px] text-warning">
                      {t.sideBar.feed.paywall.noPaymentOptions}
                    </div>
                  ) : (
                    <div className="text-[15px] font-semibold text-(--bn-colors-foreground)">
                      <span>{defaultOption.price}</span>
                      <span className="ml-1">{defaultOption.token}</span>
                      {options.length > 1 && (
                        <span className="ml-2 text-xs font-medium text-(--bn-colors-muted-foreground)">
                          (
                          {interpolate(t.sideBar.feed.paywall.optionsCount, {
                            count: options.length,
                          })}
                          )
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs text-(--bn-colors-muted-foreground)">
                    {invalidOptions
                      ? t.sideBar.feed.paywall.clickPaymentOption
                      : t.sideBar.feed.paywall.paywallDescription}
                  </div>
                </div>

                {/* 결제 옵션 설정 버튼 */}
                <EditorButton
                  size="md"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOptionsDialogOpen(true);
                  }}
                >
                  <SettingsAdjust className="size-4" />
                  {t.sideBar.feed.paywall.paymentOptions}
                </EditorButton>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col gap-2 md:flex-row">
                  <Label htmlFor={`${block.id}-title`} className="min-w-16 shrink-0">
                    {t.words.thumbnail}
                  </Label>
                  <div className="flex items-start gap-6">
                    {thumbnail ? (
                      <div className="flex items-start gap-1">
                        <div className="relative aspect-video h-32 overflow-hidden rounded-lg border bg-muted">
                          <LazyImage
                            src={thumbnail.url}
                            alt={thumbnail.fileId}
                            className="aspect-video"
                            fallback={
                              thumbnail.blurhash ? (
                                <Blurhash
                                  hash={thumbnail.blurhash}
                                  width="100%"
                                  height="100%"
                                  punch={1}
                                />
                              ) : null
                            }
                          />
                        </div>
                        <div className="flex h-32 flex-col gap-1">
                          <Tooltip>
                            <TooltipTrigger
                              render={(props) => (
                                <EditorButton
                                  {...props}
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    fileInputRef.current?.click();
                                  }}
                                  disabled={isThumbnailUploading}
                                >
                                  {isThumbnailUploading ? (
                                    <Loader2 className="animate-spin" />
                                  ) : (
                                    <ImageUp className="" />
                                  )}
                                </EditorButton>
                              )}
                            />
                            <TooltipContent side="top">{t.words.change}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              render={(props) => (
                                <EditorButton
                                  {...props}
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="text-(--bn-colors-destructive)! hover:bg-(--bn-colors-destructive-10)! hover:text-(--bn-colors-destructive)!"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleThumbnailRemove();
                                  }}
                                  disabled={isThumbnailUploading}
                                >
                                  <Trash2Icon />
                                </EditorButton>
                              )}
                            />
                            <TooltipContent side="bottom">
                              {t.words.delete}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    ) : (
                      <EditorButton
                        type="button"
                        variant="outline"
                        className="bg-(--bn-colors-input)!"
                        size="md"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        disabled={isThumbnailUploading}
                      >
                        {isThumbnailUploading ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <ImageUp className="size-4" />
                        )}
                        {t.sideBar.feed.paywall.uploadThumbnail}
                      </EditorButton>
                    )}

                    {/* 결제 화면 미리보기 */}
                    <div className="hidden t:block">
                      <PreviewCard open={preview} onOpenChange={setPreview}>
                        <PreviewCardTrigger
                          delay={200}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreview((v) => !v);
                          }}
                          render={(props) => (
                            <EditorButton
                              {...props}
                              type="button"
                              variant="ghost"
                              size="md"
                              className="text-(--bn-colors-foreground-75)!"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setPreview((v) => !v);
                              }}
                              disabled={isThumbnailUploading}
                            >
                              <View />
                              {t.sideBar.feed.paywall.previewButton}
                            </EditorButton>
                          )}
                        />
                        <PreviewCardContent
                          side="bottom"
                          align="start"
                          className="max-w-full min-w-110"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="@container my-4 min-h-55 overflow-hidden rounded-xl border shadow-sm dark:shadow-none">
                            {previewData.thumbnail ? (
                              <PaywallThumbnail
                                lockedPaywall={previewData.lockedPaywall as any}
                                thumbnail={previewData.thumbnail}
                                onPayClick={() => null}
                              />
                            ) : (
                              <PaywallPreview
                                lockedPaywall={previewData.lockedPaywall as any}
                                onPayClick={() => null}
                              />
                            )}
                          </div>
                          <p className="text-center text-xs text-muted-foreground!">
                            {t.sideBar.feed.paywall.previewDescription}
                          </p>
                        </PreviewCardContent>
                      </PreviewCard>
                    </div>
                  </div>

                  {/* 썸네일 파일 업로드 히든 input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    className="hidden"
                    onChange={handleThumbnailFileChange}
                  />
                </div>

                <div className="flex flex-col gap-2 md:flex-row">
                  <Label htmlFor={`${block.id}-title`} className="min-w-16 shrink-0">
                    {t.sideBar.feed.paywall.paywallTitle}
                  </Label>
                  <EditorInput
                    id={`${block.id}-title`}
                    value={title}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: {
                          ...block.props,
                          title: e.target.value,
                        },
                      })
                    }
                    placeholder={t.sideBar.feed.paywall.paywallTitlePlaceholder}
                  />
                </div>

                <div className="flex flex-col gap-2 md:flex-row">
                  <Label
                    htmlFor={`${block.id}-description`}
                    className="min-w-16 shrink-0"
                  >
                    {t.sideBar.feed.paywall.contentDescription}
                  </Label>
                  <EditorInput
                    id={`${block.id}-description`}
                    value={description}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: {
                          ...block.props,
                          description: e.target.value,
                        },
                      })
                    }
                    placeholder={t.sideBar.feed.paywall.contentDescriptionPlaceholder}
                  />
                </div>
              </div>
            </div>
          </div>

          <PaywallOptionsDialog
            open={optionsDialogOpen}
            onOpenChange={setOptionsDialogOpen}
            value={options}
            onSave={handleSaveOptions}
          />
        </ToggleWrapper>
      );
    },
  },
);
