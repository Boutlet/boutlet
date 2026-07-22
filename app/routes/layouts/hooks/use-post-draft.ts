import { useEffect, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';

import type { DraftBundleDraft } from '~/lib/api/posts/types/post.types';
import { usePostDraftStore } from '~/stores/use-post-draft-store';

import type { loader as defaultLoader } from '../default';
import type { loader as feedLoader } from '../feed';

export const usePostDraft = () => {
  const feedData = useRouteLoaderData<typeof feedLoader>('routes/layouts/feed');
  const defaultData = useRouteLoaderData<typeof defaultLoader>('routes/layouts/default');
  const postDraft = feedData?.postDraft ?? defaultData?.postDraft ?? null;
  const store = usePostDraftStore();

  const draftInitialized = useRef(false);
  useEffect(() => {
    if (postDraft && postDraft instanceof Promise) {
      postDraft
        .then((data) => {
          if (draftInitialized.current || !data.draft) return;
          store.setDraft(data.draft as any as DraftBundleDraft);
          store.setFilesById(data.filesById);
          store.setLinkPreviewsById(data.linkPreviewsById ?? {});
          store.setPaywallsByKey(data.paywallsByKey);
          store.setAttachments(data.attachments);
          // Compose 진입 전에 채널을 명시적으로 선택한 경우에는
          // 비동기로 복원된 기존 초안의 채널로 덮어쓰지 않는다.
          if (data.draft.channel && !usePostDraftStore.getState().channel) {
            store.setChannel(data.draft.channel);
          }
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
