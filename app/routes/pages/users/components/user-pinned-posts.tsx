import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, getPostPath } from '~/lib/utils';
import PinnedPostItem from '~/routes/layouts/components/feed/pinned-post-item';

import useUserPostsLoaderData from '../hooks/use-user-posts-loader-data';

interface Props {
  onCommentClick: (post: SafePost) => void;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  className?: string;
  itemClassName?: string;
}

export default function UserPinnedPosts({
  onCommentClick,
  onImageClick,
  onRefreshFile,
  className,
  itemClassName,
}: Props) {
  const { user } = useRootLoaderData();
  const { authorData, pinnedPosts } = useUserPostsLoaderData();
  const posts = pinnedPosts?.items || [];
  const canUnpin = user?.id === authorData.id;

  return (
    <div className={cn('w-full', className)}>
      <DragScroll containerClassName="gap-2 pb-0.5" hoverShowScrollbar>
        {posts.map((post) => (
          <Link key={post.id} to={getPostPath(post)}>
            <PinnedPostItem
              post={post}
              filesById={pinnedPosts?.filesById || {}}
              codeHtmlsById={pinnedPosts?.codeHtmlsByPostId?.[post.id] || {}}
              paywallsByKey={pinnedPosts?.paywallsByPostId?.[post.id] || {}}
              lockedPaywallsByKey={pinnedPosts?.lockedPaywallsByPostId?.[post.id] || {}}
              onCommentClick={onCommentClick}
              onImageClick={onImageClick}
              onRefreshFile={onRefreshFile}
              canUnpin={canUnpin}
              pinScope="user"
              className={itemClassName}
            />
          </Link>
        ))}
      </DragScroll>
    </div>
  );
}
