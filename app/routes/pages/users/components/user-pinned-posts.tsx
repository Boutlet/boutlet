import { Link } from 'react-router';

import type { AuthorPreview, SafePost } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { UserPinnedPostsBundle } from '~/lib/api/users/user-posts-data.api';
import { cn, getPostPath } from '~/lib/utils';
import PinnedPostItem from '~/routes/layouts/components/feed/pinned-post-item';

import useUserPostsLoaderData from '../hooks/use-user-posts-loader-data';

interface Props {
  authorData?: AuthorPreview;
  pinnedPosts?: UserPinnedPostsBundle | null;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  onPostClick?: (post: SafePost) => void;
  className?: string;
  itemClassName?: string;
}

export default function UserPinnedPosts({
  authorData: authorDataProp,
  pinnedPosts: pinnedPostsProp,
  onImageClick,
  onRefreshFile,
  onPostClick,
  className,
  itemClassName,
}: Props) {
  const { user } = useRootLoaderData();
  const loaderData = useUserPostsLoaderData();
  const authorData = authorDataProp ?? loaderData.authorData;
  const pinnedPosts = pinnedPostsProp ?? loaderData.pinnedPosts;
  const posts = pinnedPosts?.items || [];
  const canUnpin = user?.id === authorData.id;

  if (!posts.length) return null;

  return (
    <div className={cn('w-full', className)}>
      <DragScroll containerClassName="gap-2 pb-0.5" hoverShowScrollbar>
        {posts.map((post) => {
          const item = (
            <PinnedPostItem
              post={post}
              filesById={pinnedPosts?.filesById || {}}
              codeHtmlsById={pinnedPosts?.codeHtmlsByPostId?.[post.id] || {}}
              paywallsByKey={pinnedPosts?.paywallsByPostId?.[post.id] || {}}
              lockedPaywallsByKey={pinnedPosts?.lockedPaywallsByPostId?.[post.id] || {}}
              onImageClick={onImageClick}
              onRefreshFile={onRefreshFile}
              canUnpin={canUnpin}
              pinScope="user"
              className={itemClassName}
            />
          );

          if (onPostClick) {
            return (
              <div
                key={post.id}
                role="button"
                tabIndex={0}
                onClick={() => onPostClick(post)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPostClick(post);
                  }
                }}
              >
                {item}
              </div>
            );
          }

          return (
            <Link key={post.id} to={getPostPath(post)}>
              {item}
            </Link>
          );
        })}
      </DragScroll>
    </div>
  );
}
