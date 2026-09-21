import { LinkToolbarExtension } from '@boutlet/blocknote-core/extensions';
import { type LinkToolbarProps, useExtension } from '@boutlet/blocknote-react';
import { ExternalLinkIcon, PencilIcon, UnlinkIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Toolbar } from '~/components/ui/primitives/toolbar';
import { useUiTranslation } from '~/lib/i18n';

import { EditorAction, normalizeEditorLink } from './editor-controls';
import { EditorLinkForm } from './editor-link-form';

export function EditorLinkToolbar({
  url,
  text,
  range,
  setToolbarOpen,
  setToolbarPositionFrozen,
}: LinkToolbarProps) {
  const ui = useUiTranslation();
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
    <Toolbar aria-label={ui('editor.link_1e269')} size="sm" className="shadow-lg">
      <EditorAction label={ui('editor.editLink_aaba2')} onClick={() => setEditing(true)}>
        <PencilIcon className="size-4" />
      </EditorAction>
      <EditorAction
        label={ui('editor.openLinkInNewTab_79dd8')}
        onClick={() => {
          const href = normalizeEditorLink(url);
          if (href) window.open(href, '_blank', 'noopener,noreferrer');
        }}
      >
        <ExternalLinkIcon className="size-4" />
      </EditorAction>
      <EditorAction
        label={ui('editor.removeLink_5bf6e')}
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
