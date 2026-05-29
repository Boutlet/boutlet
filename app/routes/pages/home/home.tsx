import { useLayoutEffect } from 'react';
import { useNavigate } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { restoreScrollWithRetry, scrollToInstant } from '~/lib/scroll';
import PostItem from '~/routes/layouts/components/feed/post-item';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

export default function HomePage() {
  const {
    posts,
    filesById,
    codeHtmlsByPostId,
    paywallsByPostId,
    lockedPaywallsByPostId,
    shouldRestoreListScroll,
  } = useFeedStore();
  const { refreshFile } = useRefreshSignedFiles();
  const { handleImageClick } = useFullscreenStore();
  const { handleCommentOpen } = useSideMenuStore();

  // 포스트 클릭 (상세 페이지로)
  const navigate = useNavigate();
  const handleClick = (post: SafePost) => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    useFeedStore.getState().setListScroll(FEED, scrollTop);
    useFeedStore.getState().requestRestoreListScroll();
    navigate(`/posts/${post.id}`);
  };

  // 스크롤 복원
  useLayoutEffect(() => {
    if (!shouldRestoreListScroll) return;
    const feedStore = useFeedStore.getState();
    const rootStore = useRootScrollStore.getState();
    const el = rootStore.getRootEl();
    const top = feedStore.getListScroll(FEED);
    feedStore.consumeRestoreListScroll();
    if (!el) return;
    scrollToInstant(el, top);
    if (top <= 0) return;
    return restoreScrollWithRetry(el, top, {
      maxAttempts: 12,
      tolerance: 2,
    });
  }, [shouldRestoreListScroll]);

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container flex h-full w-full max-w-140 flex-col gap-8">
        {posts?.map((post) => (
          <PostItem
            key={post.id}
            post={post}
            filesById={filesById}
            codeHtmlsById={codeHtmlsByPostId[post.id] || {}}
            paywallsByKey={paywallsByPostId[post.id] || {}}
            lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
            onClick={handleClick}
            onCommentClick={handleCommentOpen}
            onImageClick={handleImageClick}
            onRefreshFile={refreshFile}
            showChannel={true}
          />
        ))}
      </div>
    </div>
  );
}
