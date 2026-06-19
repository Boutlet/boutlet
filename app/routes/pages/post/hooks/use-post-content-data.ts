import { startTransition, useMemo, useState } from 'react';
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

export default function usePostContentData() {
  const { postDetails } = useRouteLoaderData<typeof loader>('routes/layouts/feed');

  const postId = postDetails?.post?.id;

  const storeFilesById = useFeedStore((s) => s.filesById);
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
  const storePost = useFeedStore((s) => (s.post?.id === postId ? s.post : null));

  const [initialized, setInitialized] = useState(false);

  return useMemo(() => {
    const {
      post: serverPost,
      filesById: serverFilesById,
      codeHtmlsById: serverCodeHtmlsById,
      paywallsByKey: serverPaywallsByKey,
      lockedPaywallsByKey: serverLockedPaywallsByKey,
    } = postDetails!;

    if (!initialized) {
      startTransition(() => {
        setInitialized(true);
      });
      return {
        post: serverPost,
        filesById: serverFilesById,
        codeHtmlsById: serverCodeHtmlsById,
        paywallsByKey: serverPaywallsByKey,
        lockedPaywallsByKey: serverLockedPaywallsByKey,
      };
    }

    return {
      post: (storePost ?? serverPost) as SafePost,
      filesById: {
        ...(serverFilesById as RenderFilesById),
        ...storeFilesById,
      },
      codeHtmlsById: {
        ...(serverCodeHtmlsById ?? EMPTY_CODE_HTMLS),
        ...storeCodeHtmlsByPostId,
      },
      paywallsByKey: {
        ...(serverPaywallsByKey as RenderPaywallsByKey),
        ...storePaywallsByPostId,
      },
      lockedPaywallsByKey: {
        ...(serverLockedPaywallsByKey as RenderLockedPaywallsByKey),
        ...storeLockedPaywallsByPostId,
      },
    };
  }, [
    initialized,
    postDetails,
    storeFilesById,
    storeCodeHtmlsByPostId,
    storePaywallsByPostId,
    storeLockedPaywallsByPostId,
    storePost,
  ]);
}
