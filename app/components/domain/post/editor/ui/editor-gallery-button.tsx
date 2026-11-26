import { ImagesIcon } from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import type { PostEditorInstance } from '../schema/post-editor-schema';

export function insertEditorGallery(editor: PostEditorInstance) {
  const cursor = editor.getTextCursorPosition().block;
  const containsCursor = (block: PostEditorInstance['document'][number]): boolean =>
    block.id === cursor.id || block.children.some(containsCursor);
  // The Server contract accepts galleries as root content, even from a nested list.
  const anchor = editor.document.find(containsCursor) ?? cursor;
  const gallery = { type: 'imageCarousel' as const, props: { itemsJson: '[]' } };
  const target =
    anchor.type === 'paragraph' && !anchor.content.length && !anchor.children.length
      ? editor.updateBlock(anchor, gallery)
      : editor.insertBlocks([gallery], anchor, 'after')[0];
  editor.setTextCursorPosition(target, 'start');
  editor.focus();
}

export function EditorGalleryButton({
  editor,
  disabled,
}: {
  editor: PostEditorInstance;
  disabled?: boolean;
}) {
  const ui = useUiTranslation();

  return (
    <Button
      appearance="ghost"
      tone="neutral"
      size="sm"
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!disabled) insertEditorGallery(editor);
      }}
    >
      <ImagesIcon aria-hidden="true" className="size-4" />
      {ui('editor.gallery')}
    </Button>
  );
}
