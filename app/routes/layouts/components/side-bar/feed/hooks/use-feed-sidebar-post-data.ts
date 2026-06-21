import { useLayoutEffect, useMemo, useState } from 'react';
import { useRouteLoaderData } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import type { loader } from '~/routes/layouts/feed';
import { useFeedStore } from '~/stores/use-feed-store';

const EMPTY_CODE_HTMLS: RenderCodeHtmlsById = {};
const EMPTY_PAYWALLS: RenderPaywallsByKey = {};
const EMPTY_LOCKED_PAYWALLS: RenderLockedPaywallsByKey = {};

const EMPTY_RESULT = {
  post: null as SafePost | null,
  filesById: {} as RenderFilesById,
  codeHtmlsById: {} as RenderCodeHtmlsById,
  paywallsByKey: {} as RenderPaywallsByKey,
  lockedPaywallsByKey: {} as RenderLockedPaywallsByKey,
};

/**
 * Sidebar feed post view: SSR uses loader postDetails once, then store.post drives navigation.
 */
export default function useFeedSidebarPostData() {
  const data = useRouteLoaderData<typeof loader>('routes/layouts/feed');
  const loaderPost = data?.postDetails?.post ?? null;

  const storePost = useFeedStore((s) => s.post);
  const storeFilesById = useFeedStore((s) => s.filesById);

  const [bootstrapDone, setBootstrapDone] = useState(false);

  useLayoutEffect(() => {
    const postDetails = data?.postDetails;
    if (postDetails?.post && useFeedStore.getState().post == null) {
      useFeedStore.getState().setPost(postDetails.post as SafePost);
      useFeedStore
        .getState()
        .addFilesById((postDetails.filesById as RenderFilesById) || {});
      useFeedStore.getState().setCodeHtmlsById(postDetails.codeHtmlsById || {});
      useFeedStore
        .getState()
        .setPaywallsByKey((postDetails.paywallsByKey as RenderPaywallsByKey) || {});
      useFeedStore
        .getState()
        .setLockedPaywallsByKey(
          (postDetails.lockedPaywallsByKey as RenderLockedPaywallsByKey) || {},
        );
    }
    setBootstrapDone(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const viewPost = bootstrapDone ? storePost : (storePost ?? loaderPost);
  const postId = viewPost?.id;
  const isLoaderPost = Boolean(postId && postId === loaderPost?.id);

  const storeCodeHtmlsByPostId = useFeedStore((s) =>
    postId ? (s.codeHtmlsByPostId[postId] ?? EMPTY_CODE_HTMLS) : EMPTY_CODE_HTMLS,
  );
  const storePaywallsByPostId = useFeedStore((s) =>
    postId ? (s.paywallsByPostId[postId] ?? EMPTY_PAYWALLS) : EMPTY_PAYWALLS,
  );
  const storeLockedPaywallsByPostId = useFeedStore((s) =>
    postId
      ? (s.lockedPaywallsByPostId[postId] ?? EMPTY_LOCKED_PAYWALLS)
      : EMPTY_LOCKED_PAYWALLS,
  );

  return useMemo(() => {
    if (!viewPost) return EMPTY_RESULT;

    const serverDetails = isLoaderPost ? data?.postDetails : null;

    return {
      post: viewPost,
      filesById: {
        ...((serverDetails?.filesById as RenderFilesById) ?? {}),
        ...storeFilesById,
      },
      codeHtmlsById: {
        ...(serverDetails?.codeHtmlsById ?? EMPTY_CODE_HTMLS),
        ...storeCodeHtmlsByPostId,
      },
      paywallsByKey: {
        ...((serverDetails?.paywallsByKey as RenderPaywallsByKey) ?? {}),
        ...storePaywallsByPostId,
      },
      lockedPaywallsByKey: {
        ...((serverDetails?.lockedPaywallsByKey as RenderLockedPaywallsByKey) ?? {}),
        ...storeLockedPaywallsByPostId,
      },
    };
  }, [
    viewPost,
    isLoaderPost,
    data?.postDetails,
    storeFilesById,
    storeCodeHtmlsByPostId,
    storePaywallsByPostId,
    storeLockedPaywallsByPostId,
  ]);
}
