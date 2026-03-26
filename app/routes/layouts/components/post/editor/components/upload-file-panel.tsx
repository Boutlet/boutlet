import { type FilePanelProps, useBlockNoteEditor } from '@blocknote/react';

import ImageUp from '~/components/svg/image-up.svg?react';
import useRootLoaderData from '~/hooks/use-root-loader-data';

export default function UploadFilePanel({ blockId }: FilePanelProps) {
  const { t } = useRootLoaderData();
  const editor = useBlockNoteEditor();

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!editor.uploadFile) return;
    const url = await editor.uploadFile(file);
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
          accept="image/*"
          className="hidden"
          onChange={handleChange}
        />
        <span className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border-(--bn-colors-border) bg-(--bn-colors-primary-background)! px-4 text-xs font-medium whitespace-nowrap text-(--bn-colors-primary-text)! transition-all duration-100 hover:bg-(--bn-colors-primary-background-hover)! focus-visible:ring-[3px] focus-visible:ring-(--bn-colors-primary-background)! disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-(--bn-colors-primary-background-hover)! [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
          <ImageUp />
          {t.words.upload}
        </span>
      </label>
    </div>
  );
}
