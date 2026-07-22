import { useEffect } from 'react';
import { IoArrowBackOutline } from 'react-icons/io5';

import { CRYPTO_RESEARCH_SLUG } from '~/common/config';
import type { ChannelPreview, SafePost } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { resolveLocalizedPostTitle } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';
import { useFeedStore } from '~/stores/use-feed-store';

import PostChannel from '../../feed/post-channel';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '../../post/renderer/types/post-renderer.types';
import FeedHeader from './components/feed-header';
import PostMore from './components/feed-posts/components/post-actions/post-more';
import FeedPostDetails from './components/feed-posts/feed-post-details';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  scrollRef: React.RefObject<HTMLDivElement>;
  scrolled: boolean;
  className?: string;
}

export default function FeedPostPage({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  scrollRef,
  scrolled,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { setPost } = useFeedStore();
  const [, setQueries] = useQueries<{ post?: string }>();
  const handleBack = () => {
    setQueries((params) => {
      params.delete('post');
      params.delete('news');
      return params;
    });
    setPost(null);
  };

  const headerTitle = post
    ? resolveLocalizedPostTitle({
        i18n: post.i18n,
        fallbackTitle: post.title,
        lang: language,
      })
    : null;

  const { feedChannels, addFeedChannel, feedTab, setFeedTab } = useFeedStore();
  const handleClickChannel = (channel: ChannelPreview) => {
    if (!feedChannels.some((c) => c.slug === channel.slug)) {
      addFeedChannel(channel);
    }
    if (feedTab !== channel.slug) {
      setFeedTab(channel.slug, false);
    }
    handleBack();
  };

  useEffect(() => {
    if (post?.channel?.slug === CRYPTO_RESEARCH_SLUG) {
      addFeedChannel(post.channel, true, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.channel?.slug]);

  return (
    <div className={className}>
      <FeedHeader scrolled={scrolled} className="bg-background">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger>
              <Button
                variant="ghost"
                size="icon-fit"
                onClick={handleBack}
                className="text-foreground/40"
              >
                <IoArrowBackOutline />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t.sideBar.feed.goBack}</TooltipContent>
          </Tooltip>
        </div>
        {/* 가운데 */}
        {headerTitle ? (
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
            <div className="min-w-0">
              <h1 className="max-h-8.5 max-w-55 truncate text-xs tracking-tight text-muted-foreground @md:max-w-60 @lg:max-w-72 @xl:max-w-88 @2xl:max-w-md @3xl:max-w-lg">
                {headerTitle}
              </h1>
            </div>
          </div>
        ) : null}
        {/* 우측 */}
        <div className="flex items-center gap-0.5">
          {post.channel && post.channel.status !== 'DELETED' && (
            <PostChannel
              post={post}
              side="bottom"
              variant="header"
              className="shrink-0"
              onClick={handleClickChannel}
            />
          )}
          <PostMore post={post} variant="header" iconClassName="size-4.5" />
        </div>
      </FeedHeader>
      <FeedPostDetails
        post={post}
        filesById={filesById}
        codeHtmlsById={codeHtmlsById}
        paywallsByKey={paywallsByKey}
        lockedPaywallsByKey={lockedPaywallsByKey}
        scrollRef={scrollRef}
      />
    </div>
  );
}
