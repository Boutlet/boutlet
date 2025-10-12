/* eslint-disable react/no-unknown-property */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { memo, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Language } from '~/common/config';
import { OrderBy, SocialType } from '~/common/constants';
import { Avatar } from '~/components/ui/avatar';
import BlockView from '~/components/ui/block-view';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial, FeedType } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { bts, cn, formatQuery } from '~/lib/utils';
import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';

interface FeedPostsProps {
  feed: FeedType;
  scrollRef: React.RefObject<HTMLDivElement>;
}

export default memo(function FeedPosts({ feed, scrollRef }: FeedPostsProps) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();

  // 뉴스 클릭
  const { feedTab, posts, addNews, newsCursor, setNewsCursor, setListScroll } = feed;
  const handleClick = (social: ClientSocial) => {
    flushSync(() => {
      if (scrollRef.current) {
        setListScroll(feedTab, scrollRef.current.scrollTop);
      }
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('feed', bts(social._id));
        return params;
      });
    });
  };

  // 뉴스 무한스크롤
  const [isLoading, setIsLoading] = useState(false);
  const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof socialListLoader>(
    (data) => {
      if (data.message) return console.error(data.message);
      if (data.items?.length > 0) {
        addNews(data.items as ClientSocial[]);
        setNewsCursor(data.cursor || null);
      } else {
        setNewsCursor(null);
      }
      setIsLoading(false);
    },
  );
  const { observerTarget } = useObserver(
    posts,
    () => {
      if (isLoading) return;
      setIsLoading(true);
      const query = formatQuery({
        orderBy: OrderBy.DESC,
        types: [SocialType.POST],
        lang: language,
        limit: 20,
        cursor: newsCursor,
      });
      fetcher.load(`/api/socials?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  useEffect(() => {
    // console.log('newsCursor', newsCursor);
  }, [newsCursor]);

  return (
    <div className="grid grid-cols-1 gap-4 px-4 py-4">
      {posts.map((item) => (
        <FeedPostItem
          key={item.id}
          item={item}
          language={language}
          onClick={handleClick}
          className="cursor-pointer"
        />
      ))}
      {isLoading &&
        Array.from({ length: 20 }).map((_, i) => <FeedNewsSkeleton key={i} />)}
      {!isFetching && !isLoading && newsCursor && <div ref={observerTarget} />}
      {posts.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t.sideBar.feed.noNews}
        </p>
      )}
    </div>
  );
});

interface FeedPostItemProps {
  item: ClientSocial;
  language: Language;
  onClick: (social: ClientSocial) => void;
  className?: string;
}

const FeedPostItem = ({ item, language, onClick, className }: FeedPostItemProps) => {
  // const { t } = useRootLoaderData();
  const { blocks } = item.structure;

  const ref = useRef<HTMLParagraphElement>(null);
  const [_, setIsClamped] = useState(false);
  // const [clamp, setClamp] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      setIsClamped(el.scrollHeight > el.clientHeight);
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      onClick={() => onClick(item)}
      className={cn(
        'flex h-full w-full flex-col items-start rounded-xl bg-background shadow-xs hover:bg-transparent dark:shadow-none dark:hover:bg-background/60',
        'gap-2 px-4 py-5 @sm:gap-3 @sm:px-5 @sm:py-6 @lg:gap-4 @2xl:px-8 @2xl:py-7 @3xl:gap-5 @3xl:px-8.5 @3xl:py-8',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <Avatar src={item.author.currentAvatar.originalUrl} fallback="tt" />
        <div className="flex flex-col gap-1">
          <h4 className="text-sm font-semibold">{item.author.name}</h4>
          <p
            className={cn(
              'text-muted-foreground',
              'text-[12px] leading-[12px] text-muted-foreground @xl:text-[13px] @xl:leading-[13px] @2xl:text-[14px] @2xl:leading-[14px]',
            )}
          >
            {getTimeAgo(item.publishedAt, language)}
          </p>
        </div>
      </div>
      <div
        className={cn(
          'flex shrink-1 grow-1 flex-col justify-center overflow-hidden pl-1',
          'h-auto gap-2',
        )}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
          <p
            ref={ref}
            className={cn(
              'flex-1 space-y-3 truncate pt-0.5 text-[11px] leading-[16px] font-normal whitespace-normal text-foreground/80 d:text-[13px] d:leading-[13px]',
              // { 'line-clamp-10': clamp },
            )}
          >
            {blocks.map((b, idx) => (
              <div key={idx} className="text-sm text-foreground/80 select-none">
                <BlockView key={idx} block={b} onFullscreen={() => null} />
              </div>
            ))}
          </p>
        </div>
        {/* {isClamped && (
          <div className="flex w-full justify-start">
            <Button
              variant="link"
              size="xs"
              className="px-0 text-brand"
              onClick={(e) => {
                e.stopPropagation();
                setClamp(false);
              }}
            >
              {t.words.readMore}
            </Button>
          </div>
        )} */}
      </div>
    </div>
  );
};

const FeedNewsSkeleton = ({ className }: { className?: string }) => {
  return (
    <Button
      variant="outline"
      className={cn(
        'flex h-full w-full flex-row items-center gap-3 rounded-xl bg-background',
        'gap-1.5 py-4 pr-3.5 pl-2.5 @sm:gap-2.5 @sm:py-5 @sm:pr-4 @sm:pl-3 @lg:gap-3 @2xl:py-5.5 @2xl:pr-7 @2xl:pl-6 @3xl:gap-3.5 @3xl:py-6.5 @3xl:pr-8 @3xl:pl-7',
        className,
      )}
    >
      <Skeleton
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden rounded-full',
          'h-12 w-12 @sm:h-13 @sm:w-13 @xl:h-14 @xl:w-14 @2xl:h-15 @2xl:w-15',
        )}
      />
      <div className="shrink-1 grow-1 space-y-1.5 overflow-hidden pl-1 d:space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-[15px] w-3/5" />
        </div>

        <div className="flex items-center gap-2">
          <Skeleton className="h-[12px] w-1/4" />
        </div>
      </div>
    </Button>
  );
};
