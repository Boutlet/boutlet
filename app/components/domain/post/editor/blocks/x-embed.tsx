import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import { LinkIcon, PencilIcon } from 'lucide-react';
import { type KeyboardEvent, useId, useRef, useState } from 'react';

import { XPostEmbed } from '~/components/ui/patterns/x-post-embed/x-post-embed';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { useUiTranslation } from '~/lib/i18n';

import { useBoutletEditor } from '../ui/editor-controls';
import { createPlainXLink, createXEmbedProps, type XEditorProps } from './x-embed-utils';

function EditorXEmbed({ blockId, props }: { blockId: string; props: XEditorProps }) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(props.url);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const apply = () => {
    if (!editor.isEditable) return;
    const next = createXEmbedProps(value);
    if (!next) {
      setError(true);
      return;
    }
    const previous = createXEmbedProps(props.url);
    editor.updateBlock(blockId, {
      props: {
        ...next,
        title: previous?.statusId === next.statusId ? props.title : '',
      },
    });
    setEditing(false);
    editor.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      apply();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setEditing(false);
      editor.focus();
    }
  };
  return (
    <div
      contentEditable={false}
      data-no-post-open
      role="group"
      aria-label={ui('xEmbed.editorLabel')}
      className="w-full min-w-0 py-2"
    >
      <XPostEmbed url={props.url} title={props.title} />
      {editor.isEditable && (
        <div className="mt-2 flex flex-wrap justify-end gap-1">
          <Popover
            modal={false}
            open={editing}
            onOpenChange={(open) => {
              if (!editor.isEditable) return;
              if (open) {
                setValue(props.url);
                setError(false);
              }
              setEditing(open);
            }}
          >
            <PopoverTrigger appearance="ghost" tone="neutral" size="sm">
              <PencilIcon aria-hidden="true" className="size-4" />
              {ui('xEmbed.editLink')}
            </PopoverTrigger>
            <PopoverContent
              side="bottom"
              align="end"
              arrow={null}
              initialFocus={inputRef}
              finalFocus={() => {
                editor.focus();
                return false;
              }}
              className="z-100 w-80 max-w-[calc(100vw-2rem)] space-y-3 p-4"
            >
              <PopoverTitle className="text-sm font-medium">
                {ui('xEmbed.editLink')}
              </PopoverTitle>
              <label htmlFor={`${id}-url`} className="block text-sm">
                {ui('xEmbed.linkLabel')}
              </label>
              <Input
                id={`${id}-url`}
                ref={inputRef}
                value={value}
                onValueChange={(next) => {
                  setValue(next);
                  setError(false);
                }}
                onKeyDown={onKeyDown}
                placeholder={ui('xEmbed.urlPlaceholder')}
                aria-invalid={error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="text-xs text-danger-text">
                  {ui('xEmbed.invalidLink')}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  {ui('xEmbed.cancel')}
                </Button>
                <Button size="sm" disabled={!value.trim()} onClick={apply}>
                  {ui('xEmbed.apply')}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <Button
            appearance="ghost"
            tone="neutral"
            size="sm"
            onClick={() => {
              if (!editor.isEditable) return;
              const next = editor.updateBlock(
                blockId,
                createPlainXLink(props.url, ui('xEmbed.viewOnX')),
              );
              editor.setTextCursorPosition(next, 'end');
              editor.focus();
            }}
          >
            <LinkIcon aria-hidden="true" className="size-4" />
            {ui('xEmbed.convertToLink')}
          </Button>
        </div>
      )}
    </div>
  );
}

export const XEmbedSpec = createReactBlockSpec(
  {
    type: 'xEmbed',
    propSchema: {
      ...defaultProps,
      url: { default: '' },
      title: { default: '' },
      statusId: { default: '' },
    },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => <EditorXEmbed blockId={block.id} props={block.props} />,
    toExternalHTML: ({ block }) => (
      <a href={createXEmbedProps(block.props.url)?.url}>
        {block.props.title || block.props.url}
      </a>
    ),
  },
);
