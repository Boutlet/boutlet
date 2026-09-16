import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import { PostArticleThumbnail } from './components/post-article-thumbnail';
import { PostItemHeader } from './components/post-item-header';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostPinnedLabel } from './components/post-pinned-label';
import { usePostItemExposure } from './hooks/use-post-item-exposure';
import { usePostItemNavigation } from './hooks/use-post-item-navigation';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from './utils/post-article-preview';

export type PostArticleItemProps = {
  post: SafePost;
  pinned?: boolean;
  allowPin?: boolean;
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
  pinned = false,
  allowPin = true,
}: PostArticleItemProps) {
  const articleRef = usePostItemExposure(post, viewStore, registerExposure);
  const navigation = usePostItemNavigation(post.id);
  const { title, description } = getPostArticlePreview(post, language);
  const thumbnail = getPostArticleThumbnail(post, filesById);
  return (
    // The thumbnail/summary link supplies keyboard access to the delegated card surface.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <article
      ref={articleRef}
      data-post-id={post.id}
      data-post-type="ARTICLE"
      onClick={navigation.onClick}
      onAuxClick={navigation.onAuxClick}
      className="min-w-0 cursor-pointer overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised p-2"
    >
      {pinned && <PostPinnedLabel className="px-3 pt-2 pb-3" />}
      <Link
        to={navigation.to}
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
            <p className="line-clamp-3 text-sm leading-relaxed wrap-anywhere text-foreground/75">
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
          actions={<PostMoreMenu post={post} allowPin={allowPin} />}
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
