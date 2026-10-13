import { useEffect } from 'react';

import { fetchLinkPreviewMetadata } from '~/lib/api/posts/link-preview.api';

import type { PostEditorInstance } from '../schema/post-editor-schema';
import { createPostEditorLinkPreviewController } from './post-editor-link-preview-controller';

/** Convert standalone URLs after leaving the paragraph, so typing is never interrupted. */
export function usePostEditorLinkPreviews(
  editor: PostEditorInstance,
  enabled = true,
  fetchMetadata = fetchLinkPreviewMetadata,
) {
  useEffect(() => {
    if (!enabled) return;
    const controller = createPostEditorLinkPreviewController(editor, fetchMetadata);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      controller.cancelInvalid();
      if (timer) clearTimeout(timer);
      timer = setTimeout(controller.scan, 500);
    };
    const offChange = editor.onChange(schedule);
    const offSelection = editor.onSelectionChange(schedule);
    schedule();
    return () => {
      if (timer) clearTimeout(timer);
      controller.dispose();
      offChange();
      offSelection();
    };
  }, [editor, enabled, fetchMetadata]);
}
