import type { SafePost } from '~/common/types/data.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import { usePostViewCount } from '~/lib/posts/views/use-post-views';

import PostItemActions from './post-item-actions';

/** Subscribe only the footer, so an impression does not rerender the rich document. */
export default function PostItemViewActions({
  post,
  language,
  store,
}: {
  post: SafePost;
  language: string;
  store?: PostViewStore;
}) {
  const viewCount = usePostViewCount(store, post.id, post.viewCount);
  return <PostItemActions post={post} language={language} viewCount={viewCount} />;
}
