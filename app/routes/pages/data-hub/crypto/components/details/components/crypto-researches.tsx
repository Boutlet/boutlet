import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Language } from '~/common/config';
import type { ClientSocial } from '~/common/types/client-data.types';
import AiSparkle from '~/components/svg/ai-sparkle.svg?react';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import { getTimeAgo } from '~/lib/date';
import { bts, cn, interpolate } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
import { FeedTab, useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';
import { useStreamStore } from '~/stores/use-stream-store';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface CryptoResearchesProps {
  crypto: CryptoAsset;
  isInitialized: boolean;
  researches: ClientSocial[];
}

export default memo(function CryptoResearches({
  crypto,
  isInitialized,
  researches,
}: CryptoResearchesProps) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();
  const { tab, handleTabChange } = useSideBarStore();
  const {
    feedTab,
    social,
    scrollRef,
    setListScroll,
    handleFeedAssetsChange,
    handleFeedTabChange,
  } = useFeedStore();
  const handleClick = (target: ClientSocial) => {
    flushSync(() => {
      // 피드 리스트 보는 중이였다면 스크롤 위치 저장
      if (tab === SideBarTab.FEED && feedTab === FeedTab.NEWS && !social) {
        setListScroll(feedTab, scrollRef.current.scrollTop);
      }
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('feed', bts(target._id));
        return params;
      });
    });
  };

  // * 스트림 스토어에서 해당 크립토 이벤트 발견시 fetch 처리
  const streamStoreMounted = useRef(false);
  const streamStore = useStreamStore();
  const [isFetching, setIsFetching] = useState(false);
  const [additionalResearches, setAdditionalResearches] = useState<ClientSocial[]>([]);
  useEffect(() => {
    if (!streamStoreMounted.current) {
      streamStoreMounted.current = true;
      return;
    }
    // 리서치
    const cryptoResearches = streamStore.cryptoResearches.filter((research) => {
      return research.assetSymbol === crypto.asset.symbol;
    });
    if (cryptoResearches.length > 0 && !isFetching) {
      setIsFetching(true);
      setTimeout(() => {
        setAdditionalResearches((prev) => {
          return [...cryptoResearches.map((research) => research.doc), ...prev];
        });
        setIsFetching(false);
      }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.cryptoResearches]);

  const name =
    language === 'ko'
      ? crypto.asset.nameKo || crypto.asset.name
      : language === 'ja'
        ? crypto.asset.nameJa || crypto.asset.name
        : crypto.asset.name;
  const seeMoreRelatedNews = () => {
    handleFeedAssetsChange([crypto]);
    flushSync(() => {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.delete('feed');
        return params;
      });
      if (tab !== SideBarTab.FEED) {
        handleTabChange(SideBarTab.FEED);
      }
      if (feedTab !== FeedTab.INSIGHTS) {
        handleFeedTabChange(FeedTab.INSIGHTS);
      }
    });
  };

  return (
    <div>
      <h4 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
        <AiSparkle className="size-4" />
        {t.aiReport}
      </h4>
      <DragScroll showScrollbar={false} containerClassName="gap-3 @2xl:gap-4">
        {!isInitialized &&
          Array.from({ length: 2 }).map((_, i) => <CryptoResearchSkeleton key={i} />)}
        {isFetching && <CryptoResearchSkeleton key="fetching" />}
        {isInitialized &&
          additionalResearches.map((item, i) => (
            <CryptoResearchItem
              key={i}
              item={item}
              language={language}
              onClick={handleClick}
              className="cursor-pointer"
            />
          ))}
        {isInitialized &&
          researches.map((item, i) => (
            <CryptoResearchItem
              key={i}
              item={item}
              language={language}
              onClick={handleClick}
              className="cursor-pointer"
            />
          ))}
        {researches.length > 0 && (
          <div className="flex w-70 items-center justify-center">
            <Button
              variant="outline"
              className="h-39.5 w-70 cursor-pointer rounded-xl py-2 wrap-break-word whitespace-normal"
              onClick={seeMoreRelatedNews}
            >
              {interpolate(t.seeMoreInsights, { name })}
            </Button>
          </div>
        )}
      </DragScroll>
      {isInitialized &&
        !isFetching &&
        researches.length === 0 &&
        additionalResearches.length === 0 && (
          <p className="flex h-39.5 w-full items-center justify-center text-sm text-muted-foreground">
            {t.noReports}
          </p>
        )}
    </div>
  );
});

interface CryptoResearchItemProps {
  item: ClientSocial;
  language: Language;
  onClick: (social: ClientSocial) => void;
  className?: string;
}

const CryptoResearchItem = ({
  item,
  language,
  onClick,
  className,
}: CryptoResearchItemProps) => {
  const { t } = useCryptoLoaderData();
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
        'flex h-39.5 w-70 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 hover:bg-accent/60 xl:w-80 @2xl:w-90',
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
          <p className="text-[12px] leading-3 text-muted-foreground">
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

const CryptoResearchSkeleton = () => {
  return (
    <div className="flex h-39.5 w-70 shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 xl:w-80 @2xl:w-90">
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
