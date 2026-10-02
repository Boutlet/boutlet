import { createExtension, type ExtensionOptions } from '@boutlet/blocknote-core';

import type { EditorMediaInsertion } from './use-post-editor-media';

export function filesFromEditorTransfer(transfer: DataTransfer | null): File[] {
  if (!transfer?.types.includes('Files')) return [];
  return Array.from(transfer.files);
}

/** Capture only external file drops; BlockNote retains its native block drag behavior. */
type FileDropOptions = {
  insertFiles: (files: File[], insertion?: EditorMediaInsertion) => Promise<void>;
  onError: (error: unknown) => void;
};
export const PostEditorFileDropExtension = createExtension(
  ({ editor, options }: ExtensionOptions<FileDropOptions>) => ({
    key: 'boutletMediaDrop',
    mount({ dom }: { dom: HTMLElement }) {
      const drop = (event: DragEvent) => {
        const files = filesFromEditorTransfer(event.dataTransfer);
        if (!editor.isEditable || !files.length) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const target =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>('[data-id]')
            : null;
        const rect = target?.getBoundingClientRect();
        void options
          .insertFiles(
            files,
            target?.dataset.id
              ? {
                  blockId: target.dataset.id,
                  placement:
                    rect && event.clientY < rect.top + rect.height / 2
                      ? 'before'
                      : 'after',
                }
              : undefined,
          )
          .catch(options.onError);
      };
      dom.addEventListener('drop', drop, true);
      return () => dom.removeEventListener('drop', drop, true);
    },
  }),
);
