import { ArrowUpRight } from 'lucide-react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';
import type { FileRenderCache } from '~/common/types/render-cache.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { CommentIcon, ReactionIcon, ViewIcon } from '~/components/icons';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import type { ChannelHighlightPost } from '~/lib/channels/channel-directory.types';
import { getChannelCategoryLabels } from '~/lib/channels/channel-presentation';
import type { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import { formatCount } from '~/lib/numbers/format-count';

import { ChannelCategoryIcon } from './channel-category-icon';

type CuratedChannel = (typeof CURATED_CHANNELS)[number];

export type ChannelDirectoryCardProps = {
  config: CuratedChannel;
  channel: ChannelData | null;
  highlight: ChannelHighlightPost | null;
  highlightFailed: boolean;
  language: string;
};

function ChannelBanner({
  config,
  channel,
}: Pick<ChannelDirectoryCardProps, 'config' | 'channel'>) {
  const cache = channel?.coverFile?.renderCache as FileRenderCache | null;
  const source = [
    cache?.imageVariants?.large,
    cache?.preview,
    cache?.imageVariants?.medium,
    cache?.original,
    cache?.thumbnails?.lg,
  ].find((candidate) => candidate?.url);
  const fallback = (
    <div className="h-full w-full bg-linear-to-br from-brand-soft via-brand-soft to-neutral-soft" />
  );

  return (
    <div className="relative isolate aspect-[5/2] overflow-hidden rounded-xl bg-brand-soft">
      {source?.url ? (
        <>
          <LazyImage
            src={source.url}
            alt=""
            className="absolute inset-0 h-full w-full"
            imageClassName="object-cover"
            placeholder={
              cache?.original?.blurhash ? (
                <Blurhash hash={cache.original.blurhash} width="100%" height="100%" />
              ) : (
                fallback
              )
            }
            errorFallback={fallback}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-black/10" />
        </>
      ) : (
        <>
          <div className="absolute inset-0">{fallback}</div>
          <div className="absolute -top-10 -right-8 size-44 rounded-full border border-brand-border/50" />
          <ChannelCategoryIcon
            slug={config.slug}
            className="absolute top-5 right-5 size-6 text-brand-text"
          />
        </>
      )}
      <span
        className={`absolute right-5 bottom-5 left-5 text-3xl leading-tight font-semibold tracking-tight wrap-anywhere ${source?.url ? 'text-white' : 'text-brand-text'}`}
      >
        {config.category}
      </span>
    </div>
  );
}

export function ChannelDirectoryCard({
  config,
  channel,
  highlight,
  highlightFailed,
  language,
}: ChannelDirectoryCardProps) {
  const href = `/channels/${config.slug}`;
  const preview = highlight ? getPostArticlePreview(highlight, language) : null;
  const categories = getChannelCategoryLabels(channel?.categories ?? [], config.category);

  return (
    <article className="flex h-full min-w-0 flex-col rounded-2xl border border-border-subtle bg-surface-raised p-2">
      {channel ? (
        <Link
          to={href}
          aria-label={`${channel.name} 채널 보기`}
          className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ChannelBanner config={config} channel={channel} />
        </Link>
      ) : (
        <ChannelBanner config={config} channel={null} />
      )}

      <div className="flex flex-1 flex-col px-3 pt-5 pb-3 sm:px-4 sm:pt-6 sm:pb-4">
        <div className="space-y-3">
          <p className="text-xs leading-relaxed font-medium text-brand-text">
            {categories.join(' · ')}
          </p>
          <h2 className="text-xl leading-snug font-semibold tracking-tight wrap-anywhere">
            {channel ? (
              <Link
                to={href}
                className="rounded-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                {channel.name}
              </Link>
            ) : (
              config.category
            )}
          </h2>
          <p className="line-clamp-3 min-h-[4.875rem] text-sm leading-relaxed wrap-anywhere text-muted-foreground">
            {channel
              ? channel.shortDescription ||
                channel.description ||
                '이 주제의 이야기를 함께 나눠보세요.'
              : '채널을 준비하고 있어요.'}
          </p>
        </div>

        <div className="mt-6 flex flex-1 flex-col border-t border-border-subtle pt-4">
          <h3 className="text-xs font-medium text-muted-foreground">
            이 채널 주요 게시물
          </h3>
          {highlight && preview ? (
            <Link
              to={`/posts/${highlight.id}`}
              className="mt-3 flex flex-1 flex-col rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-surface-raised"
            >
              <div className="flex-1 space-y-2">
                {preview.title && (
                  <p className="line-clamp-2 text-base leading-snug font-medium wrap-anywhere hover:text-brand-text">
                    {preview.title}
                  </p>
                )}
                {preview.description && (
                  <p
                    className={`line-clamp-3 leading-relaxed wrap-anywhere ${preview.title ? 'text-sm text-muted-foreground' : 'text-base text-foreground'}`}
                  >
                    {preview.description}
                  </p>
                )}
                {!preview.title && !preview.description && (
                  <p className="text-sm text-muted-foreground">게시물 보기</p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={`댓글 ${highlight.commentCount}개`}
                >
                  <CommentIcon className="size-4" />
                  <span aria-hidden="true">
                    {formatCount(highlight.commentCount, language)}
                  </span>
                </span>
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={`반응 ${highlight.reactionCount}개`}
                >
                  <ReactionIcon className="size-4" />
                  <span aria-hidden="true">
                    {formatCount(highlight.reactionCount, language)}
                  </span>
                </span>
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={`조회 ${highlight.viewCount}회`}
                >
                  <ViewIcon className="size-4" />
                  <span aria-hidden="true">
                    {formatCount(highlight.viewCount, language)}
                  </span>
                </span>
              </div>
            </Link>
          ) : (
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
              {!channel
                ? '채널이 열리면 이야기를 만나볼 수 있어요.'
                : highlightFailed
                  ? '주요 게시물을 불러오지 못했어요.'
                  : '최근 7일 동안 게시된 이야기가 아직 없어요.'}
            </p>
          )}
        </div>

        {channel ? (
          <Link
            to={href}
            aria-label={`${channel.name} 채널 보기`}
            className="mt-5 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-text transition-colors outline-none hover:bg-brand-soft-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            채널 보기
            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </Link>
        ) : (
          <span className="mt-5 flex min-h-11 items-center rounded-xl bg-neutral-soft px-4 py-3 text-sm text-muted-foreground">
            채널 준비 중
          </span>
        )}
      </div>
    </article>
  );
}
