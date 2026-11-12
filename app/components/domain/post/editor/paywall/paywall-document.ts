import type { PaywallCurrency } from '~/lib/api/compose/paywall.api';

import type {
  PartialPostEditorBlock,
  PostEditorInstance,
} from '../schema/post-editor-schema';
import { paywallSalePolicySignature } from './paywall-sale-policy';

/** This is the existing editor wire format, not the public purchase-option DTO. */
export type PaywallPaymentOption = {
  id: string;
  optionLabel?: string;
  network: string;
  token: string;
  price: string;
  payTo?: string;
  settlementMethod?: string;
  isDefault: 'true' | 'false';
  [key: string]: unknown;
};

export type PaywallEditorValue = {
  key: string;
  title: string;
  description: string;
  optionsJson: string;
  thumbnailJson: string;
  salePolicyJson?: string;
};

export type PaywallBlockLike = {
  id?: string;
  type: string;
  props?: Record<string, unknown>;
  children?: readonly PaywallBlockLike[];
};

export type PaywallDocumentErrorCode =
  | 'invalid-options'
  | 'invalid-sale-policy'
  | 'invalid-key'
  | 'duplicate-key'
  | 'nested-paywall'
  | 'mixed-network'
  | 'published-payment'
  | 'paywall-unavailable'
  | 'protected-boundary'
  | 'invalid-selection';

export class PaywallDocumentError extends Error {
  constructor(public readonly code: PaywallDocumentErrorCode) {
    super(`paywall:${code}`);
    this.name = 'PaywallDocumentError';
  }
}

/** A settings edit must not discard fields restored from an older payment option. */
export function parsePaywallOptions(raw: string): PaywallPaymentOption[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new PaywallDocumentError('invalid-options');
  }
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > 8)
    throw new PaywallDocumentError('invalid-options');
  const ids = new Set<string>();
  const rails = new Set<string>();
  let defaults = 0;
  for (const option of parsed) {
    if (
      !option ||
      typeof option !== 'object' ||
      Array.isArray(option) ||
      typeof option.id !== 'string' ||
      !option.id ||
      typeof option.network !== 'string' ||
      !option.network ||
      typeof option.token !== 'string' ||
      !option.token ||
      typeof option.price !== 'string' ||
      !validatePaywallPrice(option.price, 255) ||
      !['true', 'false'].includes(option.isDefault)
    )
      throw new PaywallDocumentError('invalid-options');
    const rail = `${option.network}:${option.token}`;
    if (ids.has(option.id) || rails.has(rail))
      throw new PaywallDocumentError('invalid-options');
    ids.add(option.id);
    rails.add(rail);
    if (option.isDefault === 'true') defaults++;
  }
  if (defaults !== 1) throw new PaywallDocumentError('invalid-options');
  return parsed;
}

/** Decimal strings stay strings: never round a payment amount through Number. */
export function validatePaywallPrice(price: string, decimals: number): boolean {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) return false;
  const value = price.trim();
  if (!/^\d+(?:\.\d+)?$/.test(value) || !/[1-9]/.test(value)) return false;
  return (value.split('.')[1]?.length ?? 0) <= decimals;
}

export function createPaywallKey() {
  return `pw_${crypto.randomUUID().replaceAll('-', '')}`;
}

export function createPaywallOption(
  currency: Pick<PaywallCurrency, 'network' | 'tokenSymbol'>,
  price = '',
): PaywallPaymentOption {
  return {
    id: `pwo_${crypto.randomUUID().replaceAll('-', '')}`,
    optionLabel: '',
    network: currency.network,
    token: currency.tokenSymbol,
    price,
    payTo: '',
    settlementMethod: 'x402',
    isDefault: 'true',
  };
}

export type PaywallDocumentSnapshot = {
  paywalls: Map<
    string,
    Pick<
      PaywallEditorValue,
      'optionsJson' | 'title' | 'description' | 'thumbnailJson'
    > & {
      salePolicy: string;
    }
  >;
  /** Blocks retain their scope when dragged or outdented; this prevents silent disclosure. */
  scopeByBlockId: Map<string, string | null>;
};

export function collectPaywallDocument(
  blocks: readonly PaywallBlockLike[],
): PaywallDocumentSnapshot {
  const paywalls: PaywallDocumentSnapshot['paywalls'] = new Map();
  const scopeByBlockId: PaywallDocumentSnapshot['scopeByBlockId'] = new Map();
  let network: string | undefined;
  const visit = (
    items: readonly PaywallBlockLike[],
    parentKey: string | null,
    depth: number,
  ) => {
    for (const block of items) {
      if (block.id) scopeByBlockId.set(block.id, parentKey);
      if (block.type === 'paywall') {
        if (parentKey || depth) throw new PaywallDocumentError('nested-paywall');
        const key = block.props?.key;
        if (
          typeof key !== 'string' ||
          !/^[A-Za-z0-9_-]{1,120}$/.test(key) ||
          key === '__post__'
        )
          throw new PaywallDocumentError('invalid-key');
        if (paywalls.has(key)) throw new PaywallDocumentError('duplicate-key');
        const optionsJson = block.props?.optionsJson;
        if (typeof optionsJson !== 'string')
          throw new PaywallDocumentError('invalid-options');
        const options = parsePaywallOptions(optionsJson);
        for (const option of options) {
          if (network && network !== option.network)
            throw new PaywallDocumentError('mixed-network');
          network = option.network;
        }
        let salePolicy: string;
        try {
          const raw = block.props?.salePolicyJson;
          if (raw !== undefined && typeof raw !== 'string') throw new Error();
          salePolicy = paywallSalePolicySignature(raw as string | undefined);
        } catch {
          throw new PaywallDocumentError('invalid-sale-policy');
        }
        const { title, description, thumbnailJson } = block.props ?? {};
        paywalls.set(key, {
          optionsJson,
          salePolicy,
          title: typeof title === 'string' ? title : '',
          description: typeof description === 'string' ? description : '',
          thumbnailJson: typeof thumbnailJson === 'string' ? thumbnailJson : '',
        });
        visit(block.children ?? [], key, depth + 1);
      } else visit(block.children ?? [], parentKey, depth + 1);
    }
  };
  visit(blocks, null, 0);
  return { paywalls, scopeByBlockId };
}

export function assertPaywallDocument(blocks: readonly PaywallBlockLike[]) {
  collectPaywallDocument(blocks);
}

export const PAYWALL_EXPLICIT_UNWRAP_META = 'boutletPaywallUnwrap';

export function getPaywallTransitionError(
  before: readonly PaywallBlockLike[],
  after: readonly PaywallBlockLike[],
  options: {
    published: boolean;
    enabled: boolean;
    unwrappedKeys?: readonly string[];
    history?: boolean;
  },
): PaywallDocumentErrorCode | null {
  try {
    const previous = collectPaywallDocument(before);
    const next = collectPaywallDocument(after);
    if (options.published || !options.enabled) {
      if (
        previous.paywalls.size !== next.paywalls.size ||
        [...previous.paywalls].some(([key, value]) => {
          const updated = next.paywalls.get(key);
          return (
            !updated ||
            updated.optionsJson !== value.optionsJson ||
            updated.salePolicy !== value.salePolicy ||
            (options.published &&
              (updated.title !== value.title ||
                updated.description !== value.description ||
                updated.thumbnailJson !== value.thumbnailJson))
          );
        })
      )
        return options.published ? 'published-payment' : 'paywall-unavailable';
    }
    // Undo/redo may restore an already-authorized unwrap or wrap in a draft. It
    // never bypasses the published settings checks or shape validation above.
    if (!options.published && options.history) return null;
    // A cross-boundary selection can remove the wrapper and merge its text into
    // a public paragraph with a different ID. Require the explicit confirmed
    // unwrap path instead of relying only on preserved child IDs below.
    for (const key of previous.paywalls.keys()) {
      if (!next.paywalls.has(key) && !options.unwrappedKeys?.includes(key))
        return 'protected-boundary';
    }
    for (const [id, oldScope] of previous.scopeByBlockId) {
      if (!oldScope || !next.scopeByBlockId.has(id)) continue;
      const newScope = next.scopeByBlockId.get(id);
      if (newScope !== oldScope) {
        if (
          !options.published &&
          options.unwrappedKeys?.includes(oldScope) &&
          newScope === null &&
          !next.paywalls.has(oldScope)
        )
          continue;
        return 'protected-boundary';
      }
    }
    return null;
  } catch (error) {
    return error instanceof PaywallDocumentError ? error.code : 'invalid-options';
  }
}

export type PaywallInsertionTarget = { anchorId: string; wrapBlockIds: string[] };

/** Only sibling root blocks can be wrapped; selecting paid descendants never nests a paywall. */
export function getPaywallInsertionTarget(
  editor: PostEditorInstance,
  selectedBlockIds?: readonly string[],
): PaywallInsertionTarget {
  const roots = editor.document;
  const ids = selectedBlockIds?.length ? [...new Set(selectedBlockIds)] : [];
  const anchorId = ids[0] ?? editor.getTextCursorPosition().block.id;
  const index = roots.findIndex((block) => block.id === anchorId);
  if (index < 0) throw new PaywallDocumentError('invalid-selection');
  if (ids.length) {
    const selected = roots.filter((block) => ids.includes(block.id));
    if (
      selected.length !== ids.length ||
      selected.some((block, offset) => roots[index + offset]?.id !== block.id) ||
      collectPaywallDocument(selected).paywalls.size
    )
      throw new PaywallDocumentError('invalid-selection');
    return { anchorId, wrapBlockIds: selected.map((block) => block.id) };
  }
  return { anchorId, wrapBlockIds: [] };
}

/** Apply a fully validated local form with one transaction and one undo step. */
export function insertPaywallGroup(
  editor: PostEditorInstance,
  value: PaywallEditorValue,
  target: PaywallInsertionTarget,
) {
  const currentTarget = target.wrapBlockIds.length
    ? getPaywallInsertionTarget(editor, target.wrapBlockIds)
    : target;
  if (!editor.document.some((block) => block.id === currentTarget.anchorId))
    throw new PaywallDocumentError('invalid-selection');
  const children = target.wrapBlockIds.length
    ? editor.document.filter((block) => currentTarget.wrapBlockIds.includes(block.id))
    : [{ type: 'paragraph' as const }];
  const group: PartialPostEditorBlock = { type: 'paywall', props: value, children };
  // Validate against the current document, since it may have changed while the
  // settings drawer was open (including another paywall added through recovery).
  assertPaywallDocument([
    ...editor.document.filter((block) => !target.wrapBlockIds.includes(block.id)),
    group as PaywallBlockLike,
  ]);
  return editor.transact(() =>
    target.wrapBlockIds.length
      ? editor.replaceBlocks(target.wrapBlockIds, [group]).insertedBlocks[0]
      : editor.insertBlocks([group], target.anchorId, 'after')[0],
  );
}

export function unwrapPaywallGroup(editor: PostEditorInstance, blockId: string) {
  const block = editor.document.find((candidate) => candidate.id === blockId);
  if (!block || block.type !== 'paywall')
    throw new PaywallDocumentError('invalid-selection');
  return editor.transact((transaction) => {
    transaction.setMeta(PAYWALL_EXPLICIT_UNWRAP_META, [block.props.key]);
    return editor.replaceBlocks(
      [block.id],
      block.children.length ? block.children : [{ type: 'paragraph' }],
    );
  });
}
