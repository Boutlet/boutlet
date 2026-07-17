import { useEffect, useLayoutEffect, useMemo } from 'react';
import { IoArrowBackOutline } from 'react-icons/io5';
import { type LoaderFunctionArgs, useLoaderData, useNavigate } from 'react-router';

import { userPortfolioLoader } from '~/.server/controllers/users/user-portfolio.controller';
import type { ChannelPreview } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { scrollToTopInstant } from '~/lib/scroll';
import { cn } from '~/lib/utils';
import { resolveLocalizedPostTitle } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';
import PostChannel from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/post-channel';
import PostMore from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/post-more';
import { useFeedStore } from '~/stores/use-feed-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import PostContent from './components/post-content';

export const loader = async (args: LoaderFunctionArgs) => {
  return userPortfolioLoader(args);
};

export default function UserPortfolioPage() {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { postDetails } = useLoaderData<typeof loader>();
  const { post, filesById, codeHtmlsById, paywallsByKey, lockedPaywallsByKey } =
    postDetails;

  const navigate = useNavigate();
  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };
  const handleChannelClick = (channel: ChannelPreview) => {
    navigate(`/channels/${channel.slug}`);
  };

  const headerTitle = post
    ? resolveLocalizedPostTitle({
        i18n: post.i18n,
        fallbackTitle: post.title,
        lang: language,
      })
    : null;

  // 상세 진입 시 스크롤 최상단으로 이동
  useLayoutEffect(() => {
    const el = useRootScrollStore.getState().getRootEl();
    if (!el) return;
    scrollToTopInstant(el);
  }, [post.id]);

  const padding = useMemo(() => {
    return {
      pl: 'pl-4 t:pl-5 t:@sm:pl-5.5 t:@md:pl-6 @lg:pl-7 @xl:pl-8 @2xl:pl-9 @3xl:pl-10',
      pr: 'pr-4 t:pr-5 t:@sm:pr-5.5 t:@md:pr-6 @lg:pr-7 @xl:pr-8 @2xl:pr-9 @3xl:pr-10',
      px: 'px-4 t:px-5 t:@sm:px-5.5 t:@md:px-6 @lg:px-7 @xl:px-8 @2xl:px-9 @3xl:px-10',
    };
  }, []);

  // 페이지 벗어날 때 스크롤 복원 요청
  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  return (
    <div className="flex w-full justify-center">
      <div
        className={cn(
          '@container flex w-full flex-col items-start t:w-155',
          'min-h-[calc(100dvh-var(--header-m-h))] t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))] @4xl:mx-auto',
        )}
      >
        {/* 포스트 해더 */}
        <div className="relative bottom-[40px] hidden w-full items-center justify-between gap-2 d:flex">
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
              <TooltipContent>{t.words.back}</TooltipContent>
            </Tooltip>
          </div>
          {/* 가운데 */}
          {headerTitle ? (
            <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
              <PreviewCard>
                <PreviewCardTrigger
                  render={(props) => (
                    <div {...props} className="min-w-0">
                      <h1 className="max-h-8.5 max-w-55 truncate text-xs tracking-tight text-muted-foreground d:max-w-110 d:text-[13px]">
                        {headerTitle}
                      </h1>
                    </div>
                  )}
                />
                <PreviewCardContent className="w-full p-5 t:w-115">
                  <h1 className="text-sm font-semibold">{headerTitle}</h1>
                </PreviewCardContent>
              </PreviewCard>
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
                onClick={handleChannelClick}
              />
            )}
            <PostMore post={post} variant="header" iconClassName="size-4.5" />
          </div>
        </div>

        {/* 포스트 내용 */}
        <PostContent
          post={post}
          filesById={filesById}
          codeHtmlsById={codeHtmlsById}
          paywallsByKey={paywallsByKey}
          lockedPaywallsByKey={lockedPaywallsByKey}
          padding={padding}
          className="pt-4 d:pt-0"
        />
      </div>
    </div>
  );
}
