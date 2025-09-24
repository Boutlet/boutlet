import { memo, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Language } from '~/common/config';
import { OrderBy, SocialType } from '~/common/constants';
import Ai from '~/components/svg/ai-sparkle.svg?react';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Skeleton } from '~/components/ui/skeleton';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial, FeedType } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { bts, cn, formatQuery } from '~/lib/utils';
import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

interface FeedNewsProps {
  feed: FeedType;
  scrollRef: React.RefObject<HTMLDivElement>;
}

export default memo(function FeedNews({ feed, scrollRef }: FeedNewsProps) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();

  // 뉴스 클릭
  const { feedTab, news, addNews, newsCursor, setNewsCursor, setListScroll } = feed;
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
    news,
    () => {
      if (isLoading) return;
      setIsLoading(true);
      const query = formatQuery({
        orderBy: OrderBy.DESC,
        types: [SocialType.NEWS],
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

  return (
    <div className="grid grid-cols-1 gap-4 px-4 py-4 @2xl:grid-cols-2">
      {news.map((item) => (
        <CryptoNewsItem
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
      {news.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t.sideBar.feed.noNews}
        </p>
      )}
    </div>
  );
});

interface CryptoNewsItemProps {
  item: ClientSocial;
  language: Language;
  onClick: (social: ClientSocial) => void;
  className?: string;
}

const CryptoNewsItem = ({ item, language, onClick, className }: CryptoNewsItemProps) => {
  const { t } = useRootLoaderData();

  return (
    <Button
      variant="outline"
      onClick={() => onClick(item)}
      className={cn(
        'flex h-full w-full flex-row items-center gap-2 rounded-xl py-4 pr-3 pl-2 hover:bg-accent/70 d:py-5 d:pr-4 d:pl-3 @5xl:py-6 @5xl:pr-5 @5xl:pl-4',
        className,
      )}
    >
      {item.thumbnail ? (
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md d:h-11 d:w-11">
          <LazyImage src={item.thumbnail} />
        </div>
      ) : item.relatedAssetStats.length > 0 ? (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden d:h-11 d:w-11">
          <CryptoAvatars cryptos={item.relatedAssetStats as ClientAssetStat[]} />
        </div>
      ) : null}
      <div className="shrink-1 grow-1 space-y-1.5 overflow-hidden pl-1 d:space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate overflow-hidden text-[15px] leading-[15px] font-medium whitespace-nowrap">
            {item.title}
          </p>
          <p className="text-[12px] leading-[12px] text-muted-foreground">
            {getTimeAgo(item.publishedAt, language)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PreviewCard delay={200} closeDelay={0}>
            <PreviewCardTrigger
              render={(props) => (
                <div
                  className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5"
                  {...props}
                >
                  <Ai className="mt-1 size-3 text-foreground/60 d:mt-0" />
                  <p className="line-clamp-2 flex-1 truncate pt-0.5 text-[11px] leading-[15px] font-normal whitespace-normal text-foreground/80 d:line-clamp-1 d:text-[12px] d:leading-[12px]">
                    {item.aiSummary}
                  </p>
                </div>
              )}
            />
            <PreviewCardContent className="w-80 bg-background p-5">
              <h6 className="mb-2 flex items-center gap-[5px] text-xs font-normal text-muted-foreground">
                <Ai className="size-3 text-foreground/60" />
                <span className="pt-[1px]">{t.assistant.aiSummary}</span>
              </h6>
              <p className="text-accent-foreground">{item.aiSummary}</p>
            </PreviewCardContent>
          </PreviewCard>
        </div>
      </div>
    </Button>
  );
};

interface Props {
  cryptos: ClientAssetStat[];
}

const CryptoAvatars = ({ cryptos }: Props) => {
  return (
    <div className="isolate inline-flex -space-x-[11px] t:-space-x-[9.5px]">
      {cryptos.slice(0, 4).map((crypto, i) => (
        <div
          key={i}
          className={cn('relative rounded-full object-contain')}
          style={{ zIndex: cryptos.length - i }}
        >
          {crypto.asset.avatarSvg ? (
            <SvgRenderer
              svg={crypto.asset.avatarSvg}
              className={cn(
                'overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!',
                { 'size-8.5': cryptos.length === 1 },
                { 'size-6': cryptos.length === 2 },
                { 'size-5': cryptos.length === 3 },
                { 'size-4': cryptos.length === 4 },
              )}
            />
          ) : (
            <Avatar
              src={crypto.asset.avatar.medium}
              fallback={crypto.asset.symbol.substring(0, 2)}
              className="size-4!"
            />
          )}
        </div>
      ))}
    </div>
  );
};

const FeedNewsSkeleton = ({ className }: { className?: string }) => {
  return (
    <Button
      variant="outline"
      className={cn(
        'flex h-full w-full flex-row items-center gap-2 rounded-xl py-4 pr-3 pl-2 hover:bg-accent/70 d:py-5 d:pr-4 d:pl-3 @5xl:py-6 @5xl:pr-5 @5xl:pl-4',
        className,
      )}
    >
      <Skeleton className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full d:h-11 d:w-11" />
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
