import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Language } from '~/common/config';
import { OrderBy, SocialType } from '~/common/constants';
import { Badge } from '~/components/ui/badge';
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
import { useStreamStore } from '~/stores/use-stream-store';

import NewFeed from './new-feed';

interface FeedNewsProps {
  feed: FeedType;
  scrollRef: React.RefObject<HTMLDivElement>;
}

export default memo(function FeedInsights({ feed, scrollRef }: FeedNewsProps) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [, setQueries] = useQueries<{
    feed?: string;
  }>();

  // 뉴스 클릭
  const {
    feedTab,
    feedAssets,
    insights,
    addInsights,
    prependInsights,
    insightsCursor,
    setInsightsCursor,
    setListScroll,
  } = feed;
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
        addInsights(data.items as ClientSocial[]);
        setInsightsCursor(data.cursor || null);
      } else {
        setInsightsCursor(null);
      }
      setIsLoading(false);
    },
  );
  const { observerTarget } = useObserver(
    insights ?? [],
    () => {
      if (isLoading) return;
      setIsLoading(true);
      const query = formatQuery({
        orderBy: OrderBy.DESC,
        types: [SocialType.RESEARCH],
        lang: language,
        limit: 20,
        cursor: insightsCursor,
        ...(feedAssets &&
          feedAssets.length > 0 && {
            symbols: feedAssets.map((fa) => fa.asset.symbol),
          }),
      });
      fetcher.load(`/api/socials/news?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 스트림 스토어에서 해당 크립토 이벤트 발견시 prepend 처리
  const streamStoreMounted = useRef(false);
  const streamStore = useStreamStore();
  // prepend 보정용 스냅샷
  const pendingAdjustRef = useRef<{
    prevScrollHeight: number;
    prevScrollTop: number;
    shouldAdjust: boolean;
  } | null>(null);
  const [newBadge, setNewBadge] = useState<{
    visible: boolean;
    unseenTopPx: number; // 위에 쌓인 새 영역(px)
    unseenCount: number; // (선택) 새 아이템 개수
  }>({ visible: false, unseenTopPx: 0, unseenCount: 0 });
  const lastPrependCountRef = useRef(0);
  useEffect(() => {
    if (!streamStoreMounted.current) {
      streamStoreMounted.current = true;
      return;
    }
    console.log('streamStore.cryptoResearches', streamStore.cryptoResearches);
    // 리서치
    const newResearches = streamStore.cryptoResearches.filter((research) => {
      return !insights.some((insight) => bts(insight._id) === research.doc._id);
    });
    console.log('newResearches', newResearches);
    if (newResearches.length > 0) {
      const el = scrollRef.current;
      if (!el) return;

      // "최상단이면 화면 안 움직이게 + 위쪽 여백만 생기게" 같은 정책을 섞고 싶다면 여기서 분기 가능
      // 예: 최상단이면 그냥 두고, 최상단이 아니면 보정
      // 아래는 '최상단이 아니면 보정' 정책:
      pendingAdjustRef.current = {
        prevScrollHeight: el.scrollHeight,
        prevScrollTop: el.scrollTop,
        shouldAdjust: true,
      };
      lastPrependCountRef.current = newResearches.length;
      prependInsights(newResearches.map((research) => research.doc));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.cryptoResearches]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const snap = pendingAdjustRef.current;
    if (!el || !snap) return;
    pendingAdjustRef.current = null;
    if (!snap.shouldAdjust) return;
    const newScrollHeight = el.scrollHeight;
    console.log('before', el.scrollTop);
    console.log('snap.prevScrollHeight', snap.prevScrollHeight);
    console.log('newScrollHeight', newScrollHeight);
    const delta = newScrollHeight - snap.prevScrollHeight;
    console.log('delta', delta);
    // “현재 보던 위치 유지” = 늘어난 만큼 scrollTop을 내려준다
    el.scrollTop = snap.prevScrollTop + delta;
    console.log('after', el.scrollTop);
    if (delta > 0) {
      const count = lastPrependCountRef.current || 0;
      setNewBadge((prev) => ({
        visible: true,
        unseenTopPx: prev.unseenTopPx + delta,
        unseenCount: prev.unseenCount + count,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insights]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const revealPx = 48; // "어느정도 보이면" 기준 (원하는 값으로 조절)

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;

        setNewBadge((prev) => {
          if (!prev.visible || prev.unseenTopPx <= 0) return prev;

          // 새 영역이 화면에 보이는 양 = unseenTopPx - scrollTop (scrollTop이 unseenTopPx보다 작을 때만)
          const visibleNewPx = Math.max(0, prev.unseenTopPx - el.scrollTop);

          // 새 영역이 revealPx 이상 보이면 배지 숨김
          if (visibleNewPx >= revealPx) {
            return { ...prev, visible: false };
          }

          // 완전 최상단까지 오면 새 영역 처리 끝(선택)
          if (el.scrollTop <= 0) {
            return { visible: false, unseenTopPx: 0, unseenCount: 0 };
          }

          return prev;
        });
      });
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [scrollRef]);

  return (
    <div className="relative grid grid-cols-1 gap-4 px-4 py-4">
      {newBadge.visible && <NewFeed count={newBadge.unseenCount} />}
      {insights?.map((item) => (
        <FeedInsightsItem
          key={item.id}
          item={item}
          language={language}
          onClick={handleClick}
          className="cursor-pointer"
        />
      ))}
      {(isLoading || !insights) && <FeedInsightsSkeleton />}
      {!isFetching && !isLoading && insightsCursor && (
        <div ref={observerTarget} className="relative bottom-200" />
      )}
      {insights?.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t.sideBar.feed.noInsights}
        </p>
      )}
    </div>
  );
});

interface FeedInsightsItemProps {
  item: ClientSocial;
  language: Language;
  onClick: (social: ClientSocial) => void;
  className?: string;
}

const FeedInsightsItem = ({
  item,
  language,
  onClick,
  className,
}: FeedInsightsItemProps) => {
  const { t } = useRootLoaderData();
  const title = useMemo(() => {
    if (language === 'en') return item.titleEn || item.title;
    if (language === 'ko') return item.titleKo || item.title;
    if (language === 'ja') return item.titleJa || item.title;
    return item.title;
  }, [language, item]);

  const categoryEmoji = useMemo(() => {
    if (!item.categories || item.categories.length === 0) return <span />;
    const emojiClassName = 'text-lg';
    switch (item.categories[0]) {
      case 'MarketMovement':
        return <span className={emojiClassName}>⚡</span>;
      case 'TechnicalAnalysis':
        return <span className={emojiClassName}>📊</span>;
      case 'VolumeAndFlow':
        return <span className={emojiClassName}>🐳</span>;
      case 'NewsImpact':
        return <span className={emojiClassName}>📢</span>;
      case 'UpcomingCatalysts':
        return <span className={emojiClassName}>📅</span>;
      case 'RiskAssessment':
        return <span className={emojiClassName}>⚠️</span>;
      case 'OpportunitySnapshot':
        return <span className={emojiClassName}>🚀</span>;
      case 'MixedSignals':
        return <span className={emojiClassName}>⚖️</span>;
      case 'SentimentAnalysis':
        return <span className={emojiClassName}>📣</span>;
      case 'MacroOutlook':
        return <span className={emojiClassName}>🌍</span>;
      default:
        return <span />;
    }
  }, [item.categories]);

  const categoryVariant = useMemo(() => {
    if (!item.categories || item.categories.length === 0) return 'outline';
    switch (item.categories[0]) {
      case 'MarketMovement':
        return 'info';
      case 'TechnicalAnalysis':
        return 'secondary';
      case 'VolumeAndFlow':
        return 'info';
      case 'NewsImpact':
        return 'warning';
      case 'UpcomingCatalysts':
        return 'secondary';
      case 'RiskAssessment':
        return 'danger';
      case 'OpportunitySnapshot':
        return 'success';
      case 'MixedSignals':
        return 'outline';
      case 'SentimentAnalysis':
        return 'info';
      case 'MacroOutlook':
        return 'secondary';
      default:
        return 'outline';
    }
  }, [item.categories]);

  return (
    <Button
      variant="outline"
      onClick={() => onClick(item)}
      className={cn(
        'flex h-[158px] w-full flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-background px-5 py-6 hover:bg-accent/40',
        className,
      )}
    >
      <div className="w-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {categoryEmoji}
            {item.categories[0] && (
              <Badge variant={categoryVariant}>
                {t.researchCategories[item.categories[0]]}
              </Badge>
            )}
          </div>
          <p className="text-[12px] leading-[12px] text-muted-foreground">
            {getTimeAgo(item.publishedAt, language)}
          </p>
        </div>
      </div>
      <h6 className="line-clamp-3 text-left text-base font-medium whitespace-normal">
        {title}
      </h6>
    </Button>
  );
};

const FeedInsightsSkeleton = () => {
  return (
    <div className="flex h-[158px] w-70 shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 xl:w-80 @2xl:w-90">
      <div className="w-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
        </div>
      </div>
      <Skeleton className="mt-2 h-6 w-full rounded-md bg-muted/70" />
      <Skeleton className="h-6 w-full rounded-md bg-muted/70" />
      <Skeleton className="h-6 w-3/4 rounded-md bg-muted/70" />
    </div>
  );
};
