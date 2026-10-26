import { createExtension, type ExtensionOptions } from '@boutlet/blocknote-core';
import { isHistoryTransaction } from '@tiptap/pm/history';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';

import {
  getPaywallTransitionError,
  PAYWALL_EXPLICIT_UNWRAP_META,
  type PaywallBlockLike,
  type PaywallDocumentErrorCode,
} from './paywall-document';

/** Read the transaction's document, not editor.document (which is still the old state). */
export function paywallBlocksFromProseMirror(doc: Node): PaywallBlockLike[] {
  const visit = (node: Node): PaywallBlockLike[] => {
    const result: PaywallBlockLike[] = [];
    node.forEach((child) => {
      if (child.type.name === 'blockContainer') {
        const content = child.firstChild;
        if (!content) return;
        const group =
          child.lastChild?.type.name === 'blockGroup' ? child.lastChild : null;
        result.push({
          id: child.attrs.id,
          type: content.type.name,
          props: content.attrs,
          children: group ? visit(group) : [],
        });
      } else if (child.type.name === 'blockGroup') result.push(...visit(child));
    });
    return result;
  };
  return visit(doc);
}

type PaywallGuardOptions = {
  published: boolean;
  enabled: boolean;
  onBlocked?: (code: PaywallDocumentErrorCode) => void;
};

/** Public BlockNote extension: applies equally to typing, drag/drop, paste, and commands. */
export const PostEditorPaywallGuardExtension = createExtension(
  ({ options }: ExtensionOptions<PaywallGuardOptions>) => ({
    key: 'boutletPaywallGuard',
    prosemirrorPlugins: [
      new Plugin({
        key: new PluginKey('boutletPaywallGuard'),
        filterTransaction(transaction, state) {
          if (!transaction.docChanged) return true;
          const error = getPaywallTransitionError(
            paywallBlocksFromProseMirror(state.doc),
            paywallBlocksFromProseMirror(transaction.doc),
            {
              published: options.published,
              enabled: options.enabled,
              unwrappedKeys: transaction.getMeta(PAYWALL_EXPLICIT_UNWRAP_META),
              history: isHistoryTransaction(transaction),
            },
          );
          if (error) {
            // Avoid React updates during the editor's dispatch. The rejected
            // document never reaches autosave or the rendered editor state.
            queueMicrotask(() => options.onBlocked?.(error));
            return false;
          }
          return true;
        },
      }),
    ],
  }),
);
