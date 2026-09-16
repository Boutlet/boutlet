import { FilePanelExtension } from '@boutlet/blocknote-core/extensions';
import { type FilePanelProps, useExtension } from '@boutlet/blocknote-react';
import { UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';

import { useBoutletEditor } from './editor-controls';

export function EditorFilePanel({ blockId }: FilePanelProps) {
  const editor = useBoutletEditor();
  const panel = useExtension(FilePanelExtension);
  const block = editor.getBlock(blockId);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  if (!block) return null;
  const kind = block.type === 'video' ? '영상' : '이미지';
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
          : `${kind} 업로드에 실패했어요. 파일을 다시 선택해주세요.`,
      );
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4 text-foreground shadow-lg">
      <p className="text-sm font-medium">{kind} 추가</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {block.type === 'video'
          ? '포스트에 넣을 영상 파일을 선택해주세요. 업로드 후 영상 처리가 완료되면 게시할 수 있어요.'
          : '포스트에 넣을 이미지 파일을 선택해주세요.'}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-label={`업로드할 ${kind}`}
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
        {error ? `${kind} 다시 선택` : `${kind} 업로드`}
      </Button>
      {!editor.uploadFile && (
        <p role="status" className="text-xs text-muted-foreground">
          지금은 파일을 업로드할 수 없어요.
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
