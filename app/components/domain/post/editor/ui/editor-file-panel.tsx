import { FilePanelExtension } from '@boutlet/blocknote-core/extensions';
import { type FilePanelProps, useExtension } from '@boutlet/blocknote-react';
import { UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { useBoutletEditor } from './editor-controls';

export function EditorFilePanel({ blockId }: FilePanelProps) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const panel = useExtension(FilePanelExtension);
  const block = editor.getBlock(blockId);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  if (!block) return null;
  const kind =
    block.type === 'video' ? ui('editor.video_e9d6e') : ui('editor.image_981f8');
  const accept =
    editor.schema.blockSpecs[block.type].implementation.meta?.fileBlockAccept?.join(',');
  const upload = async (file: File) => {
    if (!editor.uploadFile || uploading) return;
    setUploading(true);
    setError('');
    try {
      const update = await editor.uploadFile(file, blockId);
      if (editor.getBlock(blockId)) {
        editor.updateBlock(
          blockId,
          typeof update === 'string'
            ? { props: { name: file.name, url: update } }
            : update,
        );
        panel.closeMenu();
        editor.focus();
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : ui('editor.weCouldnTUploadTheValuePleaseChooseTheFile_c810d', { p0: kind }),
      );
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4 text-foreground shadow-lg">
      <p className="text-sm font-medium">
        {kind} {ui('editor.add_57942')}
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {block.type === 'video'
          ? ui('editor.chooseAVideoForYourPostYouCanPublishOnce_080b0')
          : ui('editor.chooseAnImageForYourPost_c2911')}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-label={ui('editor.valueToUpload_7130b', { p0: kind })}
        disabled={!editor.uploadFile || uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
      <Button
        appearance="outline"
        tone="neutral"
        loading={uploading}
        disabled={!editor.uploadFile}
        onClick={() => inputRef.current?.click()}
      >
        <UploadIcon />
        {error
          ? ui('editor.chooseAnotherValue_5e94a', { p0: kind })
          : ui('editor.uploadValue_3bfe3', { p0: kind })}
      </Button>
      {!editor.uploadFile && (
        <p role="status" className="text-xs text-muted-foreground">
          {ui('editor.filesCanTBeUploadedRightNow_ea2e1')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
