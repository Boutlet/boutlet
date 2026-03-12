import { useEffect, useRef } from 'react';

import { usePostDraftStore } from '~/stores/use-post-draft-store';

import type { DraftBundleDraft } from '../components/side-bar/post/editor/types/post-editor.types';
import useDefaultLoaderData from './use-default-loader-data';

export const usePostDraft = () => {
  const { postDraft } = useDefaultLoaderData();
  const store = usePostDraftStore();

  const draftInitialized = useRef(false);
  useEffect(() => {
    if (postDraft && postDraft instanceof Promise) {
      postDraft
        .then((data) => {
          if (draftInitialized.current || !data.draft) return;
          store.setDraft(data.draft as any as DraftBundleDraft);
          store.setFilesById(data.filesById);
          store.setAttachments(data.attachments);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          draftInitialized.current = true;
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postDraft]);

  return store;
};
