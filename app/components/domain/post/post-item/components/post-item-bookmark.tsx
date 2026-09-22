import type { SafePost } from '~/common/types/data.types';
import { usePostBookmark } from '~/lib/posts/bookmarks/use-post-bookmark';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { PostBookmarkButton } from './post-bookmark-button';

export default function PostItemBookmark({
  post,
  scope,
}: {
  post: SafePost;
  scope: HomePostsScope;
}) {
  const { bookmarked, count, error, toggle } = usePostBookmark(post, scope);
  return (
    <PostBookmarkButton
      bookmarked={bookmarked}
      count={count}
      language={scope.language}
      onToggle={() => {
        if (!scope.viewerId) openLoginDialog();
        else toggle();
      }}
      error={error}
    />
  );
}
