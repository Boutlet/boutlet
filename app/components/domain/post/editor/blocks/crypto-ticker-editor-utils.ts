import { normalizeCryptoTickerIdentity } from '~/common/utils/crypto-ticker';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import type { PostEditorInstance } from '../schema/post-editor-schema';

/** The saved block contains identity only. A quote refresh must never edit a draft. */
export function cryptoTickerPropsFromAsset(asset: Pick<CryptoAsset, 'slug' | 'symbol'>) {
  return normalizeCryptoTickerIdentity({ assetSlug: asset.slug, symbol: asset.symbol });
}

export function rankCryptoTickerResults(assets: CryptoAsset[], query: string) {
  const exact = query.trim().toUpperCase();
  const seen = new Set<string>();
  return assets
    .filter((asset) => {
      const identity = cryptoTickerPropsFromAsset(asset);
      if (!identity || seen.has(identity.assetSlug)) return false;
      seen.add(identity.assetSlug);
      return true;
    })
    .sort(
      (a, b) =>
        Number(b.symbol.toUpperCase() === exact) -
        Number(a.symbol.toUpperCase() === exact),
    );
}

/** Lift out of a nested list, but never lift paid content outside its paywall. */
export function cryptoTickerInsertionAnchor(
  editor: PostEditorInstance,
  cursorId: string,
) {
  const visit = (
    blocks: PostEditorInstance['document'],
  ): PostEditorInstance['document'][number] | undefined => {
    for (const block of blocks) {
      if (block.id === cursorId) return block;
      const child = visit(block.children);
      if (child) return block.type === 'paywall' ? child : block;
    }
  };
  return visit(editor.document);
}

export function insertCryptoTicker(
  editor: PostEditorInstance,
  cursorId: string,
  identity: { assetSlug: string; symbol: string },
) {
  const props = normalizeCryptoTickerIdentity(identity);
  const anchor = cryptoTickerInsertionAnchor(editor, cursorId);
  if (!props || !anchor || !editor.isEditable) return false;
  editor.transact(() => {
    const ticker = { type: 'cryptoTicker' as const, props };
    const target =
      anchor.type === 'paragraph' && !anchor.content.length && !anchor.children.length
        ? editor.updateBlock(anchor, ticker)
        : editor.insertBlocks([ticker], anchor, 'after')[0];
    const next = editor.insertBlocks([{ type: 'paragraph' }], target, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
