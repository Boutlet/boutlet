import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import { LinkIcon, PencilIcon } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { parseThreadsShareUrl } from '~/common/utils/threads-post-url';
import { ThreadsPostEmbed } from '~/components/ui/patterns/threads-post-embed';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { fetchLinkPreviewMetadata } from '~/lib/api/posts/link-preview.api';
import { useUiTranslation } from '~/lib/i18n';

import { useBoutletEditor } from '../ui/editor-controls';
import {
  createPlainThreadsLink,
  createThreadsEmbedProps,
  type ThreadsEditorProps,
  threadsPropsFromShareMetadata,
} from './threads-embed-utils';

function EditorThreadsEmbed({
  blockId,
  props,
}: {
  blockId: string;
  props: ThreadsEditorProps;
}) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(props.url);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const offChange = editor.onChange(() => {
      const current = editor.getBlock(blockId);
      if (
        request.current &&
        (current?.type !== 'threadsEmbed' || current.props.url !== props.url)
      ) {
        request.current.abort();
        request.current = null;
        setPending(false);
      }
    });
    return () => {
      offChange();
      request.current?.abort();
      request.current = null;
    };
  }, [editor, blockId, props.url]);
  const cancelRequest = () => {
    request.current?.abort();
    request.current = null;
    setPending(false);
  };
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const apply = async () => {
    if (!editor.isEditable || pending) return;
    let next = createThreadsEmbedProps(value);
    const share = parseThreadsShareUrl(value);
    if (!next && !share) {
      setError(true);
      return;
    }
    if (share) {
      const controller = new AbortController();
      request.current = controller;
      setPending(true);
      const response = await fetchLinkPreviewMetadata(share.url, controller.signal);
      if (request.current !== controller || controller.signal.aborted) return;
      request.current = null;
      setPending(false);
      const current = editor.getBlock(blockId);
      if (
        !editor.isEditable ||
        current?.type !== 'threadsEmbed' ||
        current.props.url !== props.url
      )
        return;
      next =
        response.ok && response.data?.id
          ? threadsPropsFromShareMetadata(share.url, response.data)
          : undefined;
      if (!next) {
        setError(true);
        return;
      }
    }
    if (!next) return;
    const previous = createThreadsEmbedProps(props.url);
    editor.updateBlock(blockId, {
      props: {
        ...next,
        title: previous?.shortcode === next.shortcode ? props.title : next.title,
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
      void apply();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelRequest();
      setEditing(false);
      editor.focus();
    }
  };
  return (
    <div
      contentEditable={false}
      data-no-post-open
      role="group"
      aria-label={ui('threadsEmbed.editorLabel')}
      className="w-full min-w-0 py-2"
    >
      <ThreadsPostEmbed url={props.url} title={props.title} />
      {editor.isEditable && (
        <div className="mt-2 flex flex-wrap justify-end gap-1">
          <Popover
            modal={false}
            open={editing}
            onOpenChange={(open) => {
              if (!editor.isEditable) return;
              cancelRequest();
              if (open) {
                setValue(props.url);
                setError(false);
              }
              setEditing(open);
            }}
          >
            <PopoverTrigger appearance="ghost" tone="neutral" size="sm">
              <PencilIcon aria-hidden="true" className="size-4" />
              {ui('threadsEmbed.editLink')}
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
                {ui('threadsEmbed.editLink')}
              </PopoverTitle>
              <label htmlFor={`${id}-url`} className="block text-sm">
                {ui('threadsEmbed.linkLabel')}
              </label>
              <Input
                id={`${id}-url`}
                ref={inputRef}
                value={value}
                onValueChange={(next) => {
                  cancelRequest();
                  setValue(next);
                  setError(false);
                }}
                onKeyDown={onKeyDown}
                placeholder={ui('threadsEmbed.urlPlaceholder')}
                aria-invalid={error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="text-xs text-danger-text">
                  {ui('threadsEmbed.invalidLink')}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  onClick={() => {
                    cancelRequest();
                    setEditing(false);
                  }}
                >
                  {ui('threadsEmbed.cancel')}
                </Button>
                <Button
                  size="sm"
                  loading={pending}
                  disabled={!value.trim() || pending}
                  onClick={() => void apply()}
                >
                  {ui('threadsEmbed.apply')}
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
                createPlainThreadsLink(props.url, ui('threadsEmbed.viewOnThreads')),
              );
              editor.setTextCursorPosition(next, 'end');
              editor.focus();
            }}
          >
            <LinkIcon aria-hidden="true" className="size-4" />
            {ui('threadsEmbed.convertToLink')}
          </Button>
        </div>
      )}
    </div>
  );
}

export const ThreadsEmbedSpec = createReactBlockSpec(
  {
    type: 'threadsEmbed',
    propSchema: {
      ...defaultProps,
      url: { default: '' },
      title: { default: '' },
      shortcode: { default: '' },
    },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => <EditorThreadsEmbed blockId={block.id} props={block.props} />,
    toExternalHTML: ({ block }) => (
      <a href={createThreadsEmbedProps(block.props.url)?.url}>
        {block.props.title || block.props.url}
      </a>
    ),
  },
);
