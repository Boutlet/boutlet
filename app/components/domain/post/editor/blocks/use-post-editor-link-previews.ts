import { useEffect } from 'react';

import { fetchLinkPreviewMetadata } from '~/lib/api/posts/link-preview.api';

import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
  mapApiResultToBlockProps,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import {
  createXEmbedProps,
  xAwarePreviewDedupKey,
  xPropsFromParagraph,
} from './x-embed-utils';
import { createYouTubeEmbedProps } from './youtube-embed-utils';

/** Convert standalone URLs after leaving the paragraph, so typing a URL is never interrupted. */
export function usePostEditorLinkPreviews(editor: PostEditorInstance, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<string>();
    const failed = new Set<string>();
    const scan = () => {
      if (disposed || !editor.isEditable) return;
      const currentId = editor.getTextCursorPosition().block.id;
      const existing = new Set<string>();
      editor.forEachBlock((block) => {
        if (
          block.type === 'linkPreview' ||
          block.type === 'youtubeEmbed' ||
          block.type === 'xEmbed'
        )
          existing.add(xAwarePreviewDedupKey(block.props.url));
        return true;
      });
      editor.forEachBlock((block) => {
        if (block.id === currentId || block.type !== 'paragraph') return true;
        const parent = editor.getParentBlock(block.id);
        if (parent && parent.type !== 'paywall') return true;
        const url = extractUrlOnlyFromParagraph(block);
        if (!url) return true;
        const x = xPropsFromParagraph(block);
        // Keep code-styled X URLs as authored paragraphs, with no metadata fallback.
        if (!x && createXEmbedProps(url)) return true;
        const key = xAwarePreviewDedupKey(url);
        if (
          existing.has(key) ||
          pending.has(block.id) ||
          failed.has(`${block.id}:${key}`)
        )
          return true;
        existing.add(key);
        const youtube = createYouTubeEmbedProps(url);
        if (youtube) {
          editor.replaceBlocks(
            [block.id],
            [
              {
                id: block.id,
                type: 'youtubeEmbed',
                props: { ...block.props, ...youtube },
              },
            ],
          );
          return true;
        }
        if (x) {
          editor.replaceBlocks(
            [block.id],
            [{ id: block.id, type: 'xEmbed', props: { ...block.props, ...x } }],
          );
          return true;
        }
        pending.add(block.id);
        editor.replaceBlocks(
          [block.id],
          [
            {
              id: block.id,
              type: 'linkPreview',
              props: createPendingLinkPreviewProps(url),
            },
          ],
        );
        void fetchLinkPreviewMetadata(url)
          .then((response) => {
            if (disposed) return;
            const current = editor.getBlock(block.id);
            if (
              current?.type !== 'linkPreview' ||
              current.props.url !== url ||
              current.props.status !== 'pending'
            )
              return;
            if (response.ok && response.data?.id)
              editor.updateBlock(block.id, {
                type: 'linkPreview',
                props: mapApiResultToBlockProps(response.data),
              });
            else {
              failed.add(`${block.id}:${key}`);
              editor.replaceBlocks([block.id], [block]);
            }
          })
          .catch(() => {
            if (disposed) return;
            const current = editor.getBlock(block.id);
            if (
              current?.type === 'linkPreview' &&
              current.props.url === url &&
              current.props.status === 'pending'
            ) {
              failed.add(`${block.id}:${key}`);
              editor.replaceBlocks([block.id], [block]);
            }
          })
          .finally(() => pending.delete(block.id));
        return true;
      });
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(scan, 500);
    };
    const offChange = editor.onChange(schedule);
    const offSelection = editor.onSelectionChange(schedule);
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      offChange();
      offSelection();
    };
  }, [editor, enabled]);
}
