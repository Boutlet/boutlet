import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import { PostArticleThumbnail } from './components/post-article-thumbnail';
import { PostItemHeader } from './components/post-item-header';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { usePostItemExposure } from './hooks/use-post-item-exposure';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from './utils/post-article-preview';

export type PostArticleItemProps = {
  post: SafePost;
  language: string;
  scope?: HomePostsScope;
  filesById?: HomePostsResources['filesById'];
  refreshFiles?: () => Promise<void>;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
};

/** Article previews are feed cards; detail pages still render the full document. */
export function PostArticleItem({
  post,
  language,
  scope,
  filesById,
  refreshFiles,
  viewStore,
  registerExposure,
  onCommentClick,
}: PostArticleItemProps) {
  const articleRef = usePostItemExposure(post, viewStore, registerExposure);
  const { title, description } = getPostArticlePreview(post, language);
  const thumbnail = getPostArticleThumbnail(post, filesById);
  return (
    <article
      ref={articleRef}
      data-post-id={post.id}
      data-post-type="ARTICLE"
      className="min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised p-2"
    >
      <Link
        to={`/posts/${encodeURIComponent(post.id)}`}
        aria-label={title || description || '아티클 보기'}
        className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {thumbnail && <PostArticleThumbnail {...thumbnail} refreshFiles={refreshFiles} />}
        <div className={`space-y-2 px-3 ${thumbnail ? 'pt-5' : 'pt-3'}`}>
          {title && (
            <h2 className="line-clamp-3 text-lg leading-snug font-semibold tracking-tight wrap-anywhere">
              {title}
            </h2>
          )}
          {description && (
            <p className="line-clamp-3 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
              {description}
            </p>
          )}
          {!title && !description && (
            <h2 className="text-lg font-semibold">아티클 보기</h2>
          )}
        </div>
      </Link>
      <div className="space-y-4 px-3 pt-5 pb-3">
        <PostItemHeader
          post={post}
          language={language}
          actions={<PostMoreMenu post={post} />}
        />
        <PostItemViewActions
          post={post}
          language={language}
          scope={scope}
          store={viewStore}
          onCommentClick={onCommentClick}
        />
      </div>
    </article>
  );
}
