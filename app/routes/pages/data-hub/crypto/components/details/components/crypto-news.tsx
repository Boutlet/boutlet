import { memo } from 'react';
import { flushSync } from 'react-dom';

import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import type { News } from '~/lib/warehouse/types/news/news.types';
import {
  FeedNewsItem,
  FeedNewsSkeleton,
} from '~/routes/layouts/components/side-bar/feed/components/feed-news/feed-news';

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
  const handleClick = (target: News) => {
    flushSync(() => {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('news', target.id);
        return params;
      });
    });
  };

  return (
    <div>
      <h4 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
        <span className="mr-0.5">📰</span>
        {t.relatedNews}
      </h4>
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
        {news?.map((item) => (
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
        {news === null && (
          <div className="@container">
            <FeedNewsSkeleton />
          </div>
        )}
      </div>
    </div>
  );
});
