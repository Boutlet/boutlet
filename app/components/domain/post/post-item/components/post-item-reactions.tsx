import type { SafePost } from '~/common/types/data.types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { usePostReactions } from '~/lib/posts/reactions/use-post-reactions';

import { PostReactionMenu } from './post-reaction-menu';

export default function PostItemReactions({
  post,
  scope,
}: {
  post: SafePost;
  scope: HomePostsScope;
}) {
  const { summary, toggle, refresh, error, isRefreshing } = usePostReactions(post, scope);
  return (
    <PostReactionMenu
      postId={post.id}
      summary={summary}
      language={scope.language}
      loggedIn={Boolean(scope.viewerId)}
      onToggle={toggle}
      onOpen={refresh}
      error={error}
      isRefreshing={isRefreshing}
    />
  );
}
