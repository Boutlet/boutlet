import { memo, useMemo } from 'react';
import { useNavigate } from 'react-router';

import type { Language } from '~/common/config';
import type { SafePost } from '~/common/types/data.types';
import AiSparkle from '~/components/svg/ai-sparkle.svg?react';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { getTimeAgo } from '~/lib/date';
import { cn, getPostPath } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import {
  CryptoResearchPostCategory,
  CryptoResearchPostCategoryDefaultLabel,
  CryptoResearchPostCategoryLabels,
} from '../../../data/crypto-research-categories';
import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface CryptoResearchesProps {
  posts?: SafePost[];
}

export default memo(function CryptoResearches({ posts }: CryptoResearchesProps) {
  const { t } = useCryptoLoaderData();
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
  };

  return (
    <div className="">
      <h4 className="mx-2 mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80 @sm:mx-4 @md:mx-0">
        <AiSparkle className="size-4 text-primary dark:text-primary/75" />
        {t.aiReport}
      </h4>
      <DragScroll showScrollbar={false} containerClassName="gap-3 @2xl:gap-4">
        {!posts &&
          Array.from({ length: 2 }).map((_, i) => <CryptoResearchSkeleton key={i} />)}
        {posts &&
          posts.map((item, i) => (
            <CryptoResearchItem
              key={i}
              item={item}
              language={language}
              onClick={handleClick}
              className={cn('cursor-pointer', {
                'ml-2 @sm:ml-4 @md:ml-0': i === 0,
                'mr-2 @sm:mr-4 @md:mr-0': i === posts.length - 1,
              })}
            />
          ))}
      </DragScroll>
      {posts && posts.length === 0 && (
        <p className="flex h-34.5 w-full items-center justify-center text-sm text-muted-foreground">
          {t.noReports}
        </p>
      )}
    </div>
  );
});

interface CryptoResearchItemProps {
  item: SafePost;
  language: Language;
  onClick: (post: SafePost) => void;
  className?: string;
}

const CryptoResearchItem = ({
  item,
  language,
  onClick,
  className,
}: CryptoResearchItemProps) => {
  const title = useMemo(() => {
    if (language === 'en') return item.i18n?.title?.en || item.title;
    if (language === 'ko') return item.i18n?.title?.ko || item.title;
    if (language === 'ja') return item.i18n?.title?.ja || item.title;
    return item.title;
  }, [item, language]);

  return (
    <Button
      variant="outline"
      onClick={() => onClick(item)}
      className={cn(
        'flex h-34.5 w-70 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 pt-6 pb-5 hover:bg-accent/60 xl:w-80 @2xl:w-85',
        className,
      )}
    >
      <div className="w-full">
        <div className="flex w-full items-center justify-between gap-2">
          <p className="shrink-0 text-[12px] leading-3 text-muted-foreground">
            {item.categories[0]
              ? CryptoResearchPostCategoryLabels[item.categories[0]]?.[language] ||
                CryptoResearchPostCategoryLabels[
                  CryptoResearchPostCategory.NARRATIVE_ANALYSIS
                ]?.[language] ||
                CryptoResearchPostCategoryDefaultLabel[language]
              : CryptoResearchPostCategoryDefaultLabel[language]}
          </p>
          <p className="shrink-0 text-[12px] leading-3 text-muted-foreground">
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
    <div className="flex h-34.5 w-70 shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 xl:w-80 @2xl:w-90">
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
