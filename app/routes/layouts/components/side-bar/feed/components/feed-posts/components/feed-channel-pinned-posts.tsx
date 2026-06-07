import type { SafePost } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import { cn } from '~/lib/utils';
import PinnedPostItem from '~/routes/layouts/components/feed/pinned-post-item';
import type { PinScope } from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/apis/post-pin-api';
import { useFeedStore } from '~/stores/use-feed-store';

interface Props {
  channelSlug: string;
  onClick: (post: SafePost) => void;
  onCommentClick: (post: SafePost) => void;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  onPinChange?: () => void;
  canUnpin?: boolean;
  pinScope?: PinScope;
  className?: string;
  itemClassName?: string;
}

export default function FeedChannelPinnedPosts({
  channelSlug,
  onClick,
  onCommentClick,
  onImageClick,
  onRefreshFile,
  onPinChange,
  canUnpin = false,
  pinScope = 'channel',
  className,
  itemClassName,
}: Props) {
  const pinnedPosts = useFeedStore(
    (state) => state.channelFeeds[channelSlug]?.pinnedPosts ?? null,
  );
  const filesById = useFeedStore((state) => state.filesById);
  const codeHtmlsByPostId = useFeedStore((state) => state.codeHtmlsByPostId);
  const paywallsByPostId = useFeedStore((state) => state.paywallsByPostId);
  const lockedPaywallsByPostId = useFeedStore((state) => state.lockedPaywallsByPostId);

  const posts = pinnedPosts ?? [];
  if (posts.length === 0) return null;

  return (
    <div className={cn('w-full', className)}>
      <DragScroll containerClassName="gap-2 pb-0.5" hoverShowScrollbar>
        {posts.map((post) => (
          <PinnedPostItem
            key={post.id}
            post={post}
            filesById={filesById}
            codeHtmlsById={codeHtmlsByPostId[post.id] || {}}
            paywallsByKey={paywallsByPostId[post.id] || {}}
            lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
            onClick={onClick}
            onCommentClick={onCommentClick}
            onImageClick={onImageClick}
            onRefreshFile={onRefreshFile}
            canUnpin={canUnpin}
            pinScope={pinScope}
            onPinChange={onPinChange}
            className={itemClassName}
          />
        ))}
      </DragScroll>
    </div>
  );
}
