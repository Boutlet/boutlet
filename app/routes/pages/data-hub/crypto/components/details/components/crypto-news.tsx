import { memo } from 'react';

import NewsIcon from '~/components/svg/news.svg?react';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import useQueries from '~/hooks/use-queries';
import type { News } from '~/lib/warehouse/types/news/news.types';
import {
  FeedNewsItem,
  FeedNewsSkeleton,
} from '~/routes/layouts/components/side-bar/feed/components/feed-news/feed-news';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface CryptoNewsProps {
  news: News[] | null;
}

export default memo(function CryptoNews({ news }: CryptoNewsProps) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();
  const { tab } = useSideBarStore();
  const { feedTab, scrollRef, setListScroll } = useFeedStore();
  const { setNewsDetails } = useCryptoNewsStore();
  const handleClick = (target: News) => {
    if (tab === SideBarTab.FEED && scrollRef.current) {
      setListScroll(feedTab, scrollRef.current.scrollTop);
    }
    setQueries((params) => {
      params.delete('post');
      params.set('news', target.id);
      return params;
    });
    setNewsDetails(target);
  };

  const isMobile = useMobileQuery();

  return (
    <div>
      <h4 className="mx-2 mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80 @sm:mx-4 @md:mx-0">
        <NewsIcon className="size-4" />
        {t.relatedNews}
      </h4>
      <div className="mx-2 grid grid-cols-1 gap-4 @sm:mx-4 @md:mx-0 @3xl:grid-cols-2 @6xl:grid-cols-3">
        {news?.slice(0, isMobile ? 6 : undefined).map((item) => (
          <div key={item.id} className="@container">
            <FeedNewsItem
              item={item}
              language={language}
              onClick={handleClick}
              className="cursor-pointer"
            />
          </div>
        ))}
        {news && news.length === 0 && (
          <p className="col-span-2 py-10 text-center text-sm text-muted-foreground">
            {t.details.noArticles}
          </p>
        )}
        {news === null &&
          Array.from({ length: 2 }).map((_, i) => (
            <div className="@container" key={i}>
              <FeedNewsSkeleton />
            </div>
          ))}
      </div>
    </div>
  );
});
