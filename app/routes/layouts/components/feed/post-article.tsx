import type { SafePost } from '~/common/types/data.types';
import { cn } from '~/lib/utils';

import ArticleText from './article-text';
import ArticleThumbnail from './article-thumbnail';

interface Props {
  post: SafePost;
  className?: string;
}

export function PostArticle({ post, className }: Props) {
  const thumbnail = post.thumbnailFile;

  return (
    <div
      className={cn(
        '@container mt-2 min-h-40 w-full max-w-xl overflow-hidden rounded-md border',
        className,
      )}
    >
      {thumbnail ? (
        <ArticleThumbnail post={post} thumbnail={thumbnail as any} />
      ) : (
        <ArticleText post={post} />
      )}
    </div>
  );
}
