import { BlockNoteViewRaw, useCreateBlockNote } from '@boutlet/blocknote-react';
import { useMemo, useState } from 'react';

import {
  type PaywallCardStage,
  PaywallPurchaseCard,
} from '~/components/domain/post/paywall/paywall-purchase-card';
import { Button } from '~/components/ui/primitives/button';
import { useTheme } from '~/hooks/use-theme';
import { getPaywallSaleState } from '~/lib/posts/paywall-sale-status';

import { PaywallAccessHeader } from '../../renderer/components/post-paywall-access';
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
import { parsePaywallSalePolicy } from './paywall-sale-policy';
import { buildEditorPaywallPreview } from './paywall-structure-preview';
import { parsePaywallThumbnail } from './paywall-thumbnail';

export type PaywallEditorBlock = Extract<
  PostEditorInstance['document'][number],
  { type: 'paywall' }
>;

/** An isolated, read-only snapshot: shared reader UI never connects a wallet,
 * changes the author's live document, uploads, or triggers autosave. */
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
  const [purchased, setPurchased] = useState(false);
  const [stage, setStage] = useState<PaywallCardStage>('preview');
  const salePolicy = (() => {
    try {
      return parsePaywallSalePolicy(block.props.salePolicyJson);
    } catch {
      return undefined;
    }
  })();
  const sale = salePolicy
    ? {
        saleEndsAt: salePolicy.saleEndsAt,
        freeUnlockEnabled: salePolicy.freeUnlockAfterSale,
        freeUnlockAt: salePolicy.freeUnlockAfterSale ? salePolicy.saleEndsAt : null,
      }
    : undefined;
  const options = (() => {
    try {
      return parsePaywallOptions(block.props.optionsJson).map((option) => ({
        id: option.id,
        tokenSymbol: option.token,
        network: option.network,
        priceDisplay: option.price,
        isDefault: option.isDefault === 'true',
      }));
    } catch {
      return [];
    }
  })();
  const [optionId, setOptionId] = useState(
    options.find((option) => option.isDefault)?.id ?? options[0]?.id,
  );
  const previewEditor = useCreateBlockNote(
    {
      schema: editor.schema,
      initialContent: block.children.length
        ? structuredClone(block.children)
        : [{ type: 'paragraph' }],
    },
    [block.id],
  );
  const structurePreview = useMemo(
    () => buildEditorPaywallPreview(block.children),
    [block.children],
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
            onClick={() => {
              setPurchased(false);
              setStage('preview');
            }}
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
          <PaywallPurchaseCard
            preview
            title={block.props.title}
            description={block.props.description}
            thumbnailUrl={thumbnailUrl}
            structurePreview={structurePreview}
            sale={sale}
            maxSupply={salePolicy?.maxSupply}
            options={options}
            optionId={optionId}
            onOptionChange={setOptionId}
            stage={stage}
            onPurchase={() => {
              if (getPaywallSaleState(sale).state === 'public') setPurchased(true);
              else setStage('options');
            }}
            onBack={() => setStage('preview')}
            onPay={() => setPurchased(true)}
          />
        ) : (
          <div className="border-y border-border-subtle py-3">
            <PaywallAccessHeader preview className="border-t-0 pt-0" />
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
          </div>
        )}
      </div>
    </PaywallOverlay>
  );
}
