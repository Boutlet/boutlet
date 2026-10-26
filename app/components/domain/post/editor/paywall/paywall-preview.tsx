import { BlockNoteViewRaw, useCreateBlockNote } from '@boutlet/blocknote-react';
import { useId, useState } from 'react';

import { LockIcon } from '~/components/icons/lock-icon';
import { Button } from '~/components/ui/primitives/button';
import { useTheme } from '~/hooks/use-theme';

import { resolvePostImage } from '../../renderer/utils/post-media';
import {
  type PostEditorMedia,
  PostEditorMediaContext,
} from '../media/post-editor-media-context';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { resolveEditorFileUrl } from '../serialization/initial-editor-blocks';
import { PaywallEditorContext } from './paywall-context';
import { usePaywallCopy } from './paywall-copy';
import { parsePaywallOptions } from './paywall-document';
import { PaywallOverlay } from './paywall-overlay';
import { PaywallSelect } from './paywall-settings';
import { parsePaywallThumbnail } from './paywall-thumbnail';

export type PaywallEditorBlock = Extract<
  PostEditorInstance['document'][number],
  { type: 'paywall' }
>;

/** An isolated, read-only snapshot in the preview overlay. It never replaces the
 * author's live document or triggers a payment, upload, or autosave operation. */
export function PaywallPreview({
  open,
  onOpenChange,
  block,
  editor,
  media,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  block: PaywallEditorBlock;
  editor: PostEditorInstance;
  media: PostEditorMedia;
}) {
  const copy = usePaywallCopy();
  const [theme] = useTheme();
  const id = useId();
  const [purchased, setPurchased] = useState(false);
  const options = (() => {
    try {
      return parsePaywallOptions(block.props.optionsJson);
    } catch {
      return [];
    }
  })();
  const [optionId, setOptionId] = useState(
    options.find((option) => option.isDefault === 'true')?.id ?? options[0]?.id ?? '',
  );
  const option = options.find((option) => option.id === optionId) ?? options[0];
  const previewEditor = useCreateBlockNote(
    {
      schema: editor.schema,
      initialContent: block.children.length
        ? structuredClone(block.children)
        : [{ type: 'paragraph' }],
    },
    [block.id],
  );
  const thumbnail = parsePaywallThumbnail(block.props.thumbnailJson);
  const thumbnailFile = thumbnail.fileId ? media.filesById[thumbnail.fileId] : undefined;
  const thumbnailUrl = resolvePostImage(thumbnailFile).isNsfwBlocked
    ? undefined
    : resolveEditorFileUrl(thumbnailFile) || thumbnail.url;
  return (
    <PaywallOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={copy.previewTitle}
      description={copy.previewHint}
      size="lg"
      footer={
        <Button appearance="outline" tone="neutral" onClick={() => onOpenChange(false)}>
          {copy.close}
        </Button>
      }
    >
      <div className="space-y-5" data-slot="paywall-reader-preview">
        <div className="flex flex-wrap gap-2" role="group" aria-label={copy.preview}>
          <Button
            size="sm"
            appearance={purchased ? 'outline' : 'solid'}
            tone="neutral"
            aria-pressed={!purchased}
            onClick={() => setPurchased(false)}
          >
            {copy.before}
          </Button>
          <Button
            size="sm"
            appearance={purchased ? 'solid' : 'outline'}
            tone="neutral"
            aria-pressed={purchased}
            onClick={() => setPurchased(true)}
          >
            {copy.after}
          </Button>
        </div>
        {!purchased ? (
          <section className="overflow-hidden rounded-xl border border-border bg-neutral-soft/35">
            {thumbnailUrl && (
              <img
                src={thumbnailUrl}
                alt={block.props.title || copy.thumbnail}
                className="max-h-52 w-full object-cover"
              />
            )}
            <div className="space-y-4 p-5 text-center t:p-7">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand-text">
                <LockIcon aria-hidden="true" className="size-5" />
              </div>
              <h3 className="text-lg font-semibold wrap-anywhere">
                {block.props.title || copy.lockedTitle}
              </h3>
              {block.props.description && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                  {block.props.description}
                </p>
              )}
              {options.length > 1 && (
                <div className="mx-auto max-w-xs text-left">
                  <span
                    id={`${id}-method`}
                    className="mb-1.5 block text-xs text-muted-foreground"
                  >
                    {copy.selectedMethod}
                  </span>
                  <PaywallSelect
                    value={optionId}
                    items={options.map((item) => ({
                      value: item.id,
                      label: `${item.price} ${item.token} · ${item.network}`,
                    }))}
                    labelId={`${id}-method`}
                    onChange={setOptionId}
                  />
                </div>
              )}
              {option && (
                <p className="text-2xl font-semibold tabular-nums">
                  {option.price}{' '}
                  <span className="text-sm font-medium">{option.token}</span>
                </p>
              )}
              <p className="text-sm text-muted-foreground">{copy.lockedDescription}</p>
              <Button onClick={() => setPurchased(true)}>{copy.previewAfter}</Button>
            </div>
          </section>
        ) : (
          <PostEditorMediaContext.Provider value={media}>
            <PaywallEditorContext.Provider value={null}>
              <BlockNoteViewRaw
                editor={previewEditor}
                theme={theme ?? 'light'}
                editable={false}
                formattingToolbar={false}
                linkToolbar={false}
                slashMenu={false}
                emojiPicker={false}
                sideMenu={false}
                filePanel={false}
                tableHandles={false}
                comments={false}
                className="boutlet-editor boutlet-editor-preview"
              />
            </PaywallEditorContext.Provider>
          </PostEditorMediaContext.Provider>
        )}
      </div>
    </PaywallOverlay>
  );
}
