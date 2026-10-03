import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import { LinkIcon, PencilIcon } from 'lucide-react';
import { type KeyboardEvent, useId, useRef, useState } from 'react';

import { YouTubeEmbed } from '~/components/ui/patterns/youtube-embed/youtube-embed';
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
import {
  createPlainYouTubeLink,
  createYouTubeEmbedProps,
  type YouTubeEditorProps,
} from './youtube-embed-utils';

function EditorYouTubeEmbed({
  blockId,
  props,
}: {
  blockId: string;
  props: YouTubeEditorProps;
}) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(props.url);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const apply = () => {
    if (!editor.isEditable) return;
    const next = createYouTubeEmbedProps(value);
    if (!next) {
      setError(true);
      return;
    }
    const previous = createYouTubeEmbedProps(props.url);
    editor.updateBlock(blockId, {
      props: {
        ...next,
        title: previous?.videoId === next.videoId ? props.title : '',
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
    <div contentEditable={false} data-no-post-open className="w-full min-w-0 py-2">
      <YouTubeEmbed url={props.url} title={props.title} />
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
              {ui('youtubeEmbed.editLink')}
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
                {ui('youtubeEmbed.editLink')}
              </PopoverTitle>
              <label htmlFor={`${id}-url`} className="block text-sm">
                {ui('youtubeEmbed.urlLabel')}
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
                placeholder="https://www.youtube.com/watch?v=…"
                aria-invalid={error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="text-xs text-danger-text">
                  {ui('youtubeEmbed.invalidLink')}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  {ui('youtubeEmbed.cancel')}
                </Button>
                <Button size="sm" disabled={!value.trim()} onClick={apply}>
                  {ui('youtubeEmbed.saveLink')}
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
                createPlainYouTubeLink(props.url, ui('youtubeEmbed.watchOnYouTube')),
              );
              editor.setTextCursorPosition(next, 'end');
              editor.focus();
            }}
          >
            <LinkIcon aria-hidden="true" className="size-4" />
            {ui('youtubeEmbed.usePlainLink')}
          </Button>
        </div>
      )}
    </div>
  );
}

export const YouTubeEmbedSpec = createReactBlockSpec(
  {
    type: 'youtubeEmbed',
    propSchema: {
      ...defaultProps,
      url: { default: '' },
      title: { default: '' },
      videoId: { default: '' },
      startSeconds: { default: 0 },
    },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => <EditorYouTubeEmbed blockId={block.id} props={block.props} />,
    toExternalHTML: ({ block }) => (
      <a href={createYouTubeEmbedProps(block.props.url)?.url}>
        {block.props.title || block.props.url}
      </a>
    ),
  },
);
