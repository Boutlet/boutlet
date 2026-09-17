import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import { PostFeedToolbar } from '~/components/domain/post/post-feed-toolbar';

type UserPostsToolbarProps = {
  postCount: number;
  language: string;
  layout: PostFeedLayout;
  onLayoutChange: (layout: PostFeedLayout) => void;
};

export function UserPostsToolbar({
  postCount,
  language,
  ...props
}: UserPostsToolbarProps) {
  return (
    <PostFeedToolbar {...props} label={`글 ${postCount.toLocaleString(language)}개`} />
  );
}
