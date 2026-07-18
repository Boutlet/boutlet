import { useEditorChange } from '@crispy43/blocknote-react';
import { useCallback, useMemo, useRef } from 'react';

import { fetchLinkPreviewMetadata } from '~/lib/api/posts/link-preview.api';
import { debounce } from '~/lib/utils';

import {
  collectExistingLinkPreviewUrls,
  createFailedLinkPreviewProps,
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
  mapApiResultToBlockProps,
  normalizeUrlForDedup,
} from '../utils/link-preview-utils';

type UseLinkPreviewAutodetectOptions = {
  editor: any;
  enabled?: boolean;
  debounceMs?: number;
  isBlocked?: () => boolean;
};

export function useLinkPreviewAutodetect({
  editor,
  enabled = true,
  debounceMs = 600,
  isBlocked,
}: UseLinkPreviewAutodetectOptions) {
  const inFlightUrlsRef = useRef(new Set<string>());
  const processingRef = useRef(false);

  const scanAndConvert = useCallback(async () => {
    if (!enabled || processingRef.current || isBlocked?.()) return;

    const existingUrls = collectExistingLinkPreviewUrls(editor);
    const candidates: Array<{ blockId: string; url: string; dedupKey: string }> = [];

    editor.forEachBlock((block) => {
      if (block.type !== 'paragraph') return true;
      const url = extractUrlOnlyFromParagraph(block);
      if (!url) return true;

      const dedupKey = normalizeUrlForDedup(url);
      if (existingUrls.has(dedupKey)) return true;
      if (inFlightUrlsRef.current.has(dedupKey)) return true;

      candidates.push({ blockId: block.id, url, dedupKey });
      return true;
    });

    if (candidates.length === 0) return;

    processingRef.current = true;
    try {
      for (const candidate of candidates) {
        inFlightUrlsRef.current.add(candidate.dedupKey);

        const pendingProps = createPendingLinkPreviewProps(candidate.url);
        editor.replaceBlocks(
          [candidate.blockId],
          [
            {
              id: candidate.blockId,
              type: 'linkPreview',
              props: pendingProps,
            },
          ],
        );

        try {
          const response = await fetchLinkPreviewMetadata(candidate.url);
          const currentBlock = editor.getBlock(candidate.blockId);
          if (!currentBlock || currentBlock.type !== 'linkPreview') continue;

          if (response.ok === false || !response.data) {
            editor.updateBlock(candidate.blockId, {
              props: createFailedLinkPreviewProps(candidate.url),
            });
            continue;
          }

          editor.updateBlock(candidate.blockId, {
            props: mapApiResultToBlockProps(response.data),
          });
        } catch (error) {
          console.error('Link preview metadata fetch failed:', error);
          const currentBlock = editor.getBlock(candidate.blockId);
          if (currentBlock?.type === 'linkPreview') {
            editor.updateBlock(candidate.blockId, {
              props: createFailedLinkPreviewProps(candidate.url),
            });
          }
        } finally {
          inFlightUrlsRef.current.delete(candidate.dedupKey);
        }
      }
    } finally {
      processingRef.current = false;
    }
  }, [editor, enabled, isBlocked]);

  const debouncedScan = useMemo(
    () => debounce(() => void scanAndConvert(), debounceMs),
    [scanAndConvert, debounceMs],
  );

  useEditorChange(() => {
    if (!enabled) return;
    debouncedScan();
  }, editor);
}
