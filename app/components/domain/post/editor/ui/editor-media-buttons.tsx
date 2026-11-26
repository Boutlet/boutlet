import { ImagePlus, ImagesIcon, Video } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { MenuItem } from '~/components/ui/primitives/menu';
import { useUiTranslation } from '~/lib/i18n';

import type { PostEditorInstance } from '../schema/post-editor-schema';
import { EditorGalleryButton, insertEditorGallery } from './editor-gallery-button';
import { EditorToolbarMenu } from './editor-toolbar-menu';

export function EditorMediaButtons({
  editor,
  disabled,
  onSelectFiles,
  grouped = false,
}: {
  editor: PostEditorInstance;
  disabled: boolean;
  grouped?: boolean;
  onSelectFiles: (files: File[]) => void;
}) {
  const ui = useUiTranslation();
  const input = useRef<HTMLInputElement>(null);
  function chooseFiles(accept: 'image/*' | 'video/*') {
    if (!input.current) return;
    input.current.accept = accept;
    input.current.click();
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        disabled={disabled}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          if (files.length) onSelectFiles(files);
        }}
      />
      {grouped ? (
        <EditorToolbarMenu
          label={ui('editor.media')}
          icon={<ImagesIcon aria-hidden="true" className="size-4" />}
          disabled={disabled}
        >
          <MenuItem disabled={disabled} onClick={() => chooseFiles('image/*')}>
            <ImagePlus aria-hidden="true" />
            {ui('editor.image_981f8')}
          </MenuItem>
          <MenuItem disabled={disabled} onClick={() => insertEditorGallery(editor)}>
            <ImagesIcon aria-hidden="true" />
            {ui('editor.gallery')}
          </MenuItem>
          <MenuItem disabled={disabled} onClick={() => chooseFiles('video/*')}>
            <Video aria-hidden="true" />
            {ui('editor.video_e9d6e')}
          </MenuItem>
        </EditorToolbarMenu>
      ) : (
        <>
          <EditorGalleryButton editor={editor} disabled={disabled} />
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            disabled={disabled}
            onClick={() => chooseFiles('image/*')}
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            {ui('editor.image_981f8')}
          </Button>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            disabled={disabled}
            onClick={() => chooseFiles('video/*')}
          >
            <Video aria-hidden="true" className="size-4" />
            {ui('editor.video_e9d6e')}
          </Button>
        </>
      )}
    </>
  );
}
