import { LinkToolbarExtension } from '@boutlet/blocknote-core/extensions';
import { type LinkToolbarProps, useExtension } from '@boutlet/blocknote-react';
import { ExternalLinkIcon, PencilIcon, UnlinkIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Toolbar } from '~/components/ui/primitives/toolbar';

import { EditorAction, normalizeEditorLink } from './editor-controls';
import { EditorLinkForm } from './editor-link-form';

export function EditorLinkToolbar({
  url,
  text,
  range,
  setToolbarOpen,
  setToolbarPositionFrozen,
}: LinkToolbarProps) {
  const { deleteLink } = useExtension(LinkToolbarExtension);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setToolbarPositionFrozen?.(editing);
    return () => setToolbarPositionFrozen?.(false);
  }, [editing, setToolbarPositionFrozen]);
  if (editing)
    return (
      <EditorLinkForm
        url={url}
        text={text}
        position={range.from}
        onClose={() => {
          setEditing(false);
          setToolbarOpen?.(false);
        }}
      />
    );
  return (
    <Toolbar aria-label="링크" size="sm" className="shadow-lg">
      <EditorAction label="링크 수정" onClick={() => setEditing(true)}>
        <PencilIcon className="size-4" />
      </EditorAction>
      <EditorAction
        label="새 창에서 링크 열기"
        onClick={() => {
          const href = normalizeEditorLink(url);
          if (href) window.open(href, '_blank', 'noopener,noreferrer');
        }}
      >
        <ExternalLinkIcon className="size-4" />
      </EditorAction>
      <EditorAction
        label="링크 삭제"
        onClick={() => {
          deleteLink(range.from);
          setToolbarOpen?.(false);
        }}
      >
        <UnlinkIcon className="size-4" />
      </EditorAction>
    </Toolbar>
  );
}
