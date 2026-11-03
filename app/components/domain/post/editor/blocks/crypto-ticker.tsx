import { createReactBlockSpec } from '@boutlet/blocknote-react';

import { buildCryptoTickerMarketPath } from '~/common/utils/crypto-ticker';
import { EditIcon } from '~/components/icons/edit-icon';
import { CryptoTicker } from '~/components/ui/patterns/crypto-ticker';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { useCryptoTickerEditor } from '../ticker/crypto-ticker-context';
import { useBoutletEditor } from '../ui/editor-controls';

function EditorCryptoTicker({
  blockId,
  assetSlug,
  symbol,
}: {
  blockId: string;
  assetSlug: string;
  symbol: string;
}) {
  const editor = useBoutletEditor();
  const ticker = useCryptoTickerEditor();
  const ui = useUiTranslation();
  return (
    <div
      contentEditable={false}
      data-no-post-open
      className="w-full max-w-[800px] min-w-0 py-2"
    >
      <CryptoTicker assetSlug={assetSlug} symbol={symbol} mode="editor" />
      {editor.isEditable && ticker && (
        <div className="mt-1 flex justify-end">
          <Button
            appearance="ghost"
            tone="neutral"
            size="sm"
            disabled={ticker.disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => ticker.edit(blockId)}
          >
            <EditIcon aria-hidden="true" className="size-4" />
            {ui('cryptoTicker.change')}
          </Button>
        </div>
      )}
    </div>
  );
}

export const CryptoTickerSpec = createReactBlockSpec(
  {
    type: 'cryptoTicker',
    propSchema: { assetSlug: { default: '' }, symbol: { default: '' } },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => <EditorCryptoTicker blockId={block.id} {...block.props} />,
    toExternalHTML: ({ block }) => (
      <a href={buildCryptoTickerMarketPath(block.props) ?? undefined}>
        {block.props.symbol}
      </a>
    ),
  },
);
