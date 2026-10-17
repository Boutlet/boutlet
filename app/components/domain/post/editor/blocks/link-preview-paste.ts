import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';

/** A standalone paste is complete input; ordinary typing still waits for the next paragraph. */
export function insertLinkPreviewFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const url = extractUrlOnlyFromParagraph({
    id: 'paste',
    type: 'paragraph',
    content: [{ type: 'text', text: value }],
  });
  if (
    !url ||
    !editor.isEditable ||
    editor.getSelection() ||
    editor.getActiveStyles().code ||
    editor.transact((tr) => tr.storedMarks?.some((mark) => mark.type.name === 'code'))
  )
    return false;
  try {
    const target = new URL(url);
    if (!['http:', 'https:'].includes(target.protocol) || !target.hostname) return false;
  } catch {
    return false;
  }
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      type: 'linkPreview',
      props: { ...anchor.props, ...createPendingLinkPreviewProps(url) },
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
