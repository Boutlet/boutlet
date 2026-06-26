import { useMemo } from 'react';
import { Blurhash } from 'react-blurhash';

import type { SafePost } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
} from '../../../post/renderer/types/post-renderer.types';

const SHOW_POSTS_LIMIT = 10;

export default function MobileTrendingPostsPanel() {
  const { t, rootInit } = useRootLoaderData();
  const trendingPosts = rootInit?.[1];
  const filesById = rootInit?.[1]?.filesById || {};
  const lockedPaywallsByPostId = rootInit?.[1]?.lockedPaywallsByPostId || {};

  const {
    setPost,
    addFilesById,
    addCodeHtmlsById,
    addPaywallsByKey,
    addLockedPaywallsByKey,
  } = useFeedStore();
  const { tab, handleTabChange } = useSideBarStore();
  const handleClick = (post: SafePost) => {
    setPost(post);
    if (tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, true);
      if (trendingPosts?.filesById) {
        addFilesById(trendingPosts.filesById);
        addCodeHtmlsById(trendingPosts.codeHtmlsByPostId[post.id]);
        addPaywallsByKey(trendingPosts.paywallsByPostId[post.id]);
        addLockedPaywallsByKey(trendingPosts.lockedPaywallsByPostId[post.id]);
      }
    }
  };

  return (
    <section
      aria-label="Trending posts"
      className="flex w-full flex-col gap-1.5 rounded-xl bg-background px-3 py-5 n:px-3.5 dark:bg-accent/20"
    >
      <h2 className="px-2 text-lg font-semibold text-foreground/90">
        {t.sidePanel.trendingPosts}
      </h2>

      <div className="mt-0.5 flex w-full flex-col gap-1">
        {trendingPosts?.items?.slice(0, SHOW_POSTS_LIMIT).map((post) => (
          <TrendingPostItem
            key={post.id}
            post={post}
            filesById={filesById}
            lockedPaywallsByPostId={lockedPaywallsByPostId}
            onClick={handleClick}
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
  onClick: (post: SafePost) => void;
}

function TrendingPostItem({
  post,
  filesById,
  lockedPaywallsByPostId,
  onClick,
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
    <button
      onClick={() => onClick(post)}
      className="w-full cursor-pointer rounded-xl px-2 py-2.5 text-left transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/50"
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
            className="size-5 rounded-md"
          />
          <DisplayNameWithIcon
            displayName={post.author.displayName}
            kind={post.author.kind}
            containerClassName="shrink-0"
            className="text-sm font-medium tracking-tight text-foreground/80"
            iconClassName="size-2.25"
          />
        </div>

        <time className="text-sm text-muted-foreground/90">
          {getTimeAgo(post.publishedAt, language)}
        </time>
      </div>

      <div className="mt-1.25 flex gap-3">
        <div className="grow space-y-0.75">
          {title ? (
            <h5 className="line-clamp-2 text-[15px] font-medium text-foreground/90">
              {title}
            </h5>
          ) : (
            <p className="line-clamp-2 text-[15px] text-foreground/80">{previewText}</p>
          )}
        </div>
        {thumbnail && (
          <LazyImage
            src={thumbnail}
            alt="Post Thumbnail"
            className="h-12 w-16 shrink-0 rounded-md"
            fallback={
              thumbnailBlurhash ? (
                <Blurhash hash={thumbnailBlurhash} width="100%" height="100%" punch={1} />
              ) : null
            }
          />
        )}
      </div>
    </button>
  );
}
