import {
  type BlockNoteEditor,
  createExtension,
  type ExtensionOptions,
} from '@boutlet/blocknote-core';
import { isHistoryTransaction } from '@tiptap/pm/history';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';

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
  paymentEditable?: boolean;
  onBlocked?: (code: PaywallDocumentErrorCode) => void;
};

/**
 * BlockNote normally outdents an empty nested paragraph on Enter. Paid sections
 * are nesting boundaries, so keep the blank paragraph and its new sibling paid.
 * Do not relax the transaction guard: even an empty escaped block could later be
 * filled with text that the writer intended to keep inside the paid section.
 */
export function insertParagraphAfterEmptyPaywallParagraph(
  editor: BlockNoteEditor<any, any, any>,
): boolean {
  const { selection } = editor._tiptapEditor.state;
  if (
    !(selection instanceof TextSelection) ||
    !selection.empty ||
    selection.$from.parent.type.name !== 'paragraph' ||
    selection.$from.parent.content.size !== 0
  )
    return false;

  const { block, parentBlock } = editor.getTextCursorPosition();
  if (parentBlock?.type !== 'paywall' || block.children.length > 0) return false;

  editor.transact((tr) => {
    const [next] = editor.insertBlocks([{ type: 'paragraph' }], block, 'after');
    editor.setTextCursorPosition(next, 'start');
    tr.scrollIntoView();
  });
  return true;
}

/** Public BlockNote extension: applies equally to typing, drag/drop, paste, and commands. */
export const PostEditorPaywallGuardExtension = createExtension(
  ({ options }: ExtensionOptions<PaywallGuardOptions>) => ({
    key: 'boutletPaywallGuard',
    // Extension shortcuts run before BlockNote's default empty-block outdent.
    keyboardShortcuts: {
      Enter: ({ editor }) => insertParagraphAfterEmptyPaywallParagraph(editor),
    },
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
              paymentEditable: options.paymentEditable,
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
