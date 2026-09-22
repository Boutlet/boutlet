import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import { PostFeedToolbar } from '~/components/domain/post/post-feed-toolbar';
import { useUiTranslation } from '~/lib/i18n';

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
  const ui = useUiTranslation();
  return (
    <PostFeedToolbar
      {...props}
      label={ui('profile.postsValue_8241c', { p0: postCount.toLocaleString(language) })}
    />
  );
}
