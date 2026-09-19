import type { SafePost } from '~/common/types/data.types';
import { getTimeAgo } from '~/lib/date';
import { formatCount, normalizeCount } from '~/lib/numbers/format-count';

export function ExploreIssueMeta({
  post,
  language,
}: {
  post: SafePost;
  language: string;
}) {
  const name = post.channel ? post.channel.name : post.author?.displayName || '사용자';
  const commentCount = normalizeCount(post.commentCount);
  const reactionCount = normalizeCount(post.reactionSummary?.total ?? post.reactionCount);
  const viewCount = normalizeCount(post.viewCount);
  const commentLabel = `댓글 ${commentCount.toLocaleString(language)}개`;
  const reactionLabel = `반응 ${reactionCount.toLocaleString(language)}개`;
  const viewLabel = `조회수 ${viewCount.toLocaleString(language)}회`;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs leading-relaxed text-muted-foreground">
      <span
        className={`max-w-full min-w-0 truncate ${post.channel ? 'text-brand-text' : ''}`}
        title={name}
      >
        {name}
      </span>
      <span className="inline-flex shrink-0 items-center gap-3 tabular-nums">
        <span title={commentLabel}>댓글 {formatCount(commentCount, language)}</span>
        <span title={reactionLabel}>반응 {formatCount(reactionCount, language)}</span>
        <span title={viewLabel}>조회수 {formatCount(viewCount, language)}</span>
      </span>
      {post.publishedAt && (
        <time
          dateTime={post.publishedAt}
          suppressHydrationWarning
          className="shrink-0 whitespace-nowrap"
        >
          {getTimeAgo(post.publishedAt, language)}
        </time>
      )}
    </div>
  );
}
