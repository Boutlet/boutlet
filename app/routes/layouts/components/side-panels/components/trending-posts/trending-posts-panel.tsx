import { useMemo } from 'react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import LazyImage from '~/components/ui/lazy-image';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, getPostPath } from '~/lib/utils';

import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
} from '../../../post/renderer/types/post-renderer.types';

const SHOW_POSTS_LIMIT = 5;

export default function TrendingPostsPanel() {
  const { t, rootInit } = useRootLoaderData();
  const items = rootInit?.[1]?.items;
  const filesById = rootInit?.[1]?.filesById || {};
  const lockedPaywallsByPostId = rootInit?.[1]?.lockedPaywallsByPostId || {};

  return (
    <section
      aria-label="Trending posts"
      className="flex w-full flex-col gap-1.5 rounded-xl bg-background px-2 py-4 dark:bg-accent/20"
    >
      <h2 className="px-2 text-lg font-semibold text-foreground/90">
        {t.sidePanel.trendingPosts}
      </h2>

      <div className="flex w-full flex-col">
        {items?.slice(0, SHOW_POSTS_LIMIT).map((post) => (
          <TrendingPostItem
            key={post.id}
            post={post}
            filesById={filesById}
            lockedPaywallsByPostId={lockedPaywallsByPostId}
          />
        ))}
      </div>
    </section>
  );
}

interface TrendingPostItemProps {
  post: SafePost;
  filesById: RenderFilesById;
  lockedPaywallsByPostId: Record<string, RenderLockedPaywallsByKey>;
}

function TrendingPostItem({
  post,
  filesById,
  lockedPaywallsByPostId,
}: TrendingPostItemProps) {
  const [language] = useLanguage();

  const existsLockedPaywall = lockedPaywallsByPostId[post.id];
  const videoFileId = useMemo(() => {
    return post.document?.structure?.blocks.find((block) => block.type === 'video')
      ?.fileId;
  }, [post]);
  const videoFile = useMemo(() => {
    return videoFileId ? filesById[videoFileId] : null;
  }, [videoFileId, filesById]);

  const firstLockedPaywall = existsLockedPaywall
    ? Object.values(existsLockedPaywall)[0]
    : null;
  const lockedPaywallThumbnail = firstLockedPaywall?.thumbnailFileId
    ? filesById[firstLockedPaywall.thumbnailFileId]
    : null;
  const thumbnail =
    post.thumbnailFile?.renderCache?.imageVariants?.small?.url ||
    post.thumbnailFile?.renderCache?.original?.url ||
    lockedPaywallThumbnail?.renderCache?.thumbnail?.md?.url ||
    lockedPaywallThumbnail?.renderCache?.original?.url ||
    videoFile?.renderCache?.video?.poster?.url;
  const thumbnailBlurhash =
    post.thumbnailFile?.renderCache?.original?.blurhash ||
    lockedPaywallThumbnail?.renderCache?.original?.blurhash ||
    videoFile?.renderCache?.video?.poster?.blurhash;

  const title = post.i18n?.title?.[language] ?? post.title ?? firstLockedPaywall?.title;
  const previewText = post.previewText ?? firstLockedPaywall?.description;

  return (
    <Link to={getPostPath(post)}>
      <button
        key={post.id}
        className={cn(
          'w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/50',
          {
            'pb-2': thumbnail,
          },
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Avatar
              src={
                post.author.currentAvatar?.renderCache?.derivatives?.sm?.url ||
                post.author.currentAvatar?.renderCache?.original?.url
              }
              fallback={
                post.author.currentAvatar?.renderCache?.original?.blurhash ? (
                  <AvatarBlurhash
                    hash={post.author.currentAvatar.renderCache.original.blurhash}
                  />
                ) : (
                  <DefaultProfileAvatar
                    handle={post.author.handle}
                    className="size-3.25 text-muted-foreground/50"
                  />
                )
              }
              className="size-4.75 rounded-md"
            />
            <DisplayNameWithIcon
              displayName={post.author.displayName}
              kind={post.author.kind}
              containerClassName="shrink-0"
              className="text-[13px] font-medium tracking-tight text-foreground/80"
              iconClassName="size-2"
            />
          </div>

          <time className="text-[12.5px] text-muted-foreground/90">
            {getTimeAgo(post.publishedAt, language)}
          </time>
        </div>

        <div className="mt-1.25 flex gap-3">
          <div className="grow space-y-0.75">
            {title ? (
              <h5 className="line-clamp-2 text-sm font-medium text-foreground/90">
                {title}
              </h5>
            ) : (
              <p className="line-clamp-2 text-sm text-foreground/80">{previewText}</p>
            )}
          </div>
          {thumbnail && (
            <PreviewCard>
              <PreviewCardTrigger delay={200} closeDelay={0}>
                <LazyImage
                  src={thumbnail}
                  alt="Post Thumbnail"
                  className="h-10 w-14 shrink-0 rounded-md"
                  fallback={
                    thumbnailBlurhash ? (
                      <Blurhash
                        hash={thumbnailBlurhash}
                        width="100%"
                        height="100%"
                        punch={1}
                      />
                    ) : null
                  }
                />
              </PreviewCardTrigger>
              <PreviewCardContent
                side="bottom"
                align="start"
                className="w-58 overflow-hidden bg-background object-contain p-0"
              >
                <LazyImage
                  src={thumbnail}
                  className="aspect-auto h-auto max-w-full object-contain object-center select-none"
                />
              </PreviewCardContent>
            </PreviewCard>
          )}
        </div>
      </button>
    </Link>
  );
}
