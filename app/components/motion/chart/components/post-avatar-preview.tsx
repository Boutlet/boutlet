/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import TrendingDown from '~/components/svg/trending-down.svg?react';
import TrendingUp from '~/components/svg/trending-up.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, getPostPath } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type { PostDocumentI18nByBlockId } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { resolveLocalizedPostTitle } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';
import { CryptoMarketImpact } from '~/routes/pages/data-hub/crypto/data/crypto-research-categories';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import type { PostCluster } from '../chart';

interface Props {
  cluster: PostCluster;
  close: () => void;
  className?: string;
}

export default function PostAvatarPreview({ cluster, close, className }: Props) {
  const [language] = useLanguage();
  const { tab, handleTabChange } = useSideBarStore();
  const {
    feedTab,
    scrollRef,
    setListScroll,
    setPost,
    addPaywallsByKey,
    addLockedPaywallsByKey,
    paywallsByPostId,
    lockedPaywallsByPostId,
  } = useFeedStore();

  const isDesktop = useDesktopQuery();
  const navigate = useNavigate();
  const handleClick = (target: SafePost) => {
    if (!isDesktop) {
      navigate(getPostPath(target));
      return;
    }
    if (tab === SideBarTab.FEED && scrollRef.current) {
      setListScroll(feedTab, scrollRef.current.scrollTop);
    } else if (tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED);
    }
    setPost(target);
    addPaywallsByKey(paywallsByPostId[target.id] || {});
    addLockedPaywallsByKey(lockedPaywallsByPostId[target.id] || {});
    close();
  };

  return (
    <div className={cn(className)}>
      <div className="scroll-stable max-h-[45dvh] overflow-y-auto t:max-h-[35dvh]">
        {cluster.posts.map((post, i) => (
          <PostItem
            key={i}
            post={post}
            language={language}
            onClick={handleClick}
            className="mb-4 last:mb-0"
          />
        ))}
      </div>
    </div>
  );
}

interface FeedPostItemProps {
  post: SafePost;
  language: string;
  onClick: (post: SafePost) => void;
  className?: string;
}

const PostItem = ({ post, language, onClick, className }: FeedPostItemProps) => {
  const { t } = useRootLoaderData();
  const { filesById, codeHtmlsById, paywallsByKey, lockedPaywallsByKey } = useFeedStore();

  const title = useMemo(
    () =>
      resolveLocalizedPostTitle({
        i18n: post.i18n,
        fallbackTitle: post.title,
        lang: language,
      }),
    [post.i18n, post.title, language],
  );

  const marketImpact = useMemo(() => {
    if (post.categories.includes(CryptoMarketImpact.BULLISH))
      return (
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-positive dark:text-positive/85" />
          <p className="text-sm text-positive dark:text-positive/85">
            {t.words.bullishImpact}
          </p>
        </div>
      );
    if (post.categories.includes(CryptoMarketImpact.BEARISH))
      return (
        <div className="flex items-center gap-2">
          <TrendingDown className="size-4 text-negative dark:text-negative/85" />
          <p className="text-sm text-negative dark:text-negative/85">
            {t.words.bearishImpact}
          </p>
        </div>
      );
    return null;
  }, [post.categories, t.words.bullishImpact, t.words.bearishImpact]);

  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      className={cn(
        'flex h-full w-full cursor-pointer flex-col items-start rounded-xl bg-background shadow-xs hover:bg-background/50 dark:bg-background/85 dark:shadow-none dark:hover:bg-background/50',
        'gap-2 px-3 py-3.5 t:px-3.5 t:py-4.25',
        className,
      )}
      onClick={() => onClick(post)}
    >
      <div className={cn('flex w-full items-start justify-between gap-4')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                <DefaultProfileAvatar handle={post.author.handle} />
              )
            }
            className="size-6 rounded-md"
          />
          <div className="flex shrink flex-col gap-1 overflow-hidden">
            <div className="flex items-baseline gap-1.5">
              <DisplayNameWithIcon
                displayName={post.author.displayName}
                kind={post.author.kind}
                containerClassName="shrink-0"
                className="text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                iconClassName="size-2.5"
              />
              {post.author.handle && (
                <p
                  className={cn(
                    'shrink truncate text-sm tracking-tight text-muted-foreground t:text-xs @md:tracking-normal',
                    {
                      'hidden @md:block':
                        post.author.displayName.length + post.author.handle.length > 20,
                    },
                  )}
                >
                  @{post.author.handle}
                </p>
              )}
              <time
                className={cn(
                  'text-muted-foreground',
                  'text-[13px] leading-3 text-muted-foreground t:text-[12px]',
                )}
              >
                {getTimeAgo(post.publishedAt, language)}
              </time>
            </div>
          </div>
        </div>
      </div>
      <div
        className={cn(
          'flex w-full shrink grow flex-col justify-center overflow-hidden',
          'h-auto gap-2',
        )}
      >
        {title && <h2 className="line-clamp-2 text-base font-semibold">{title}</h2>}
        {!title && (
          <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
            <PostDocumentRenderer
              key={post.id}
              document={post.document.structure}
              i18nByBlockId={
                post.document.i18nByBlockId as PostDocumentI18nByBlockId | null
              }
              postLang={post.lang}
              filesById={filesById}
              codeHtmlsById={codeHtmlsById}
              paywallsByKey={paywallsByKey}
              lockedPaywallsByKey={lockedPaywallsByKey}
              imageMaxHeight={300}
              clampEnabled
              clampTextLines={3}
              clampBlockLineWeights={{
                image: 3,
                paywall: 3,
                video: 3,
                embed: 3,
              }}
              clampTableMaxHeight={100}
              clampCodeMaxHeight={150}
              showExpand={false}
              paidPreviewClassName="hidden"
            />
          </div>
        )}
      </div>
      {marketImpact}
    </article>
  );
};
