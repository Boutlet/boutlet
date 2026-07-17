import { type FilePanelProps, useBlockNoteEditor } from '@crispy43/blocknote-react';
import { useMemo } from 'react';

import ImageUp from '~/components/svg/image-up.svg?react';
import useRootLoaderData from '~/hooks/use-root-loader-data';

const VIDEO_ACCEPT = 'video/mp4,video/quicktime,video/webm';

export default function UploadFilePanel({ blockId }: FilePanelProps) {
  const { t } = useRootLoaderData();
  const editor = useBlockNoteEditor();
  const block = editor.getBlock(blockId);

  const accept = useMemo(() => {
    if (block?.type === 'video') return VIDEO_ACCEPT;
    return 'image/*';
  }, [block?.type]);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!editor.uploadFile) return;
    const url = await editor.uploadFile(file);
    if (!url) return;
    editor.updateBlock(blockId, {
      props: {
        ...editor.getBlock(blockId)?.props,
        textAlignment: 'center',
        url,
      },
    });
  };

  return (
    <div className="relative bottom-2 w-full rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-background) px-8 py-4">
      <label className="block">
        <input
          id="file-upload"
          type="file"
          accept={accept}
          className="hidden"
          onChange={handleChange}
        />
        <span className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border-(--bn-colors-border) bg-(--bn-colors-bg-primary)! px-4 text-xs font-medium whitespace-nowrap text-(--bn-colors-primary-foreground)! shadow-xs transition-all duration-100 hover:bg-(--bn-colors-bg-primary-hover)! focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
          <ImageUp />
          {t.words.upload}
        </span>
      </label>
    </div>
  );
}
