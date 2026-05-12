import React, { memo, useMemo, useState } from 'react';

import Ai from '~/components/svg/ai-sparkle.svg?react';
import { Avatar } from '~/components/ui/avatar';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import TickerWidget from '~/components/widgets/ticker-widget/ticker-widget';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';

interface Props {
  ref?: React.Ref<HTMLDivElement>;
  scrollRef: React.RefObject<HTMLDivElement>;
  className?: string;
}

export default memo(function FeedNewsDetails({ ref, className }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { newsDetails } = useCryptoNewsStore();
  const relatedCryptoList = newsDetails.ref.crypto || [];

  const title = useMemo(() => {
    if ((language as string) === (newsDetails.lang as string)) return newsDetails.title;
    if (language === 'en') return newsDetails.titleEn || newsDetails.title;
    if (language === 'ko') return newsDetails.titleKo || newsDetails.title;
    if (language === 'ja') return newsDetails.titleJa || newsDetails.title;
    return newsDetails.title;
  }, [language, newsDetails]);
  const summary = useMemo(() => {
    if ((language as string) === (newsDetails.lang as string))
      return newsDetails.ref.summary;
    if (language === 'en') return newsDetails.ref.summaryEn || newsDetails.ref.summary;
    if (language === 'ko') return newsDetails.ref.summaryKo || newsDetails.ref.summary;
    if (language === 'ja') return newsDetails.ref.summaryJa || newsDetails.ref.summary;
    return newsDetails.ref.summary;
  }, [language, newsDetails]);

  // 관련코인 프리뷰 토글
  const [relatedCoins, setRelatedCoins] = useState(false);

  return (
    <article
      className={cn(
        '@container h-full w-full bg-background px-4 pt-8 t:px-5 t:@sm:px-5.5 t:@md:px-6 @lg:px-7 @xl:px-8 @2xl:px-9 @3xl:px-10',
        'min-h-[calc(100dvh-var(--header-m-h)-49px)] t:min-h-[calc(100vh-var(--header-t-h)-49px)] d:min-h-[calc(100vh-var(--header-d-h)-49px)]',
        className,
      )}
      ref={ref}
    >
      {newsDetails.title && (
        <h1 className="mb-4 text-3xl font-extrabold tracking-tight">
          {title}
          {newsDetails.title !== title && (
            <Badge variant="outline" className="relative bottom-1 ml-2 px-1.5 py-1">
              {t.sideBar.feed.articles.translated}
            </Badge>
          )}
        </h1>
      )}

      <div className="mt-4 flex items-start justify-between gap-2 text-sm text-muted-foreground t:items-center">
        {newsDetails.publishedAt && (
          <time
            dateTime={new Date(newsDetails.publishedAt).toISOString()}
            className="tracking-tight @lg:tracking-normal"
          >
            {new Date(newsDetails.publishedAt).toLocaleString()}
          </time>
        )}

        <div className="flex flex-col-reverse items-end gap-2 t:flex-row t:items-center t:gap-3">
          {relatedCryptoList.length > 0 && (
            <PreviewCard open={relatedCoins} onOpenChange={setRelatedCoins}>
              <PreviewCardTrigger
                delay={50}
                closeDelay={0}
                onClick={() => setRelatedCoins(!relatedCoins)}
                render={(props) => (
                  <div className="flex items-center gap-1.25 p-1" {...props}>
                    {relatedCryptoList
                      .slice(0, 5)
                      .map((crypto, i) =>
                        crypto.logoSvg ? (
                          <SvgRenderer
                            key={i}
                            svg={crypto.logoSvg}
                            className="size-5.5 overflow-hidden rounded-full"
                          />
                        ) : (
                          <Avatar
                            key={i}
                            src={crypto.logo.medium as string}
                            fallback={crypto.symbol.substring(0, 2)}
                            className="size-5.5!"
                          />
                        ),
                      )}
                    {relatedCryptoList.length > 5 && (
                      <span
                        className="ml-px text-[12px] leading-3 tracking-tighter text-foreground/80 select-none"
                        {...props}
                      >
                        +{relatedCryptoList.length - 5}
                      </span>
                    )}
                  </div>
                )}
              />
              <PreviewCardContent>
                <h6 className="mb-2 flex items-center gap-1.25 text-xs font-normal text-muted-foreground">
                  <span className="">{t.sideBar.feed.articles.relatedAssets}</span>
                </h6>
                <div className="grid max-h-71.25 grid-cols-1 gap-4 overflow-y-auto t:max-h-110">
                  {relatedCryptoList.map((crypto, i) => (
                    <TickerWidget key={i} crypto={crypto as CryptoAsset} />
                  ))}
                </div>
              </PreviewCardContent>
            </PreviewCard>
          )}
        </div>
      </div>

      <section className="mt-10 space-y-3.5 rounded-xl border bg-accent/80 px-4 py-5 t:mt-14 dark:bg-accent/60">
        <h6 className="mb-2.5 flex items-center gap-1.5 text-[13px] font-medium tracking-tight text-muted-foreground/80">
          <Ai className="size-3 text-primary dark:text-primary/80" />
          <span className="pt-px text-primary dark:text-primary/80">
            {t.assistant.aiSummary}
          </span>
        </h6>
        {summary.split(language === 'ja' ? '。' : '. ').map((t, i) => (
          <p key={i}>
            {t +
              (i < summary.split(language === 'ja' ? '。' : '. ').length - 1
                ? language === 'ja'
                  ? '。'
                  : '.'
                : '')}
          </p>
        ))}
      </section>

      <section className="mt-10 line-clamp-5 space-y-4 mask-[linear-gradient(to_bottom,black,black_35%,transparent)] t:mt-14">
        {newsDetails.title && newsDetails.title !== title && (
          <h1 className="mb-5 text-xl font-extrabold tracking-tight">
            {newsDetails.title}
          </h1>
        )}
        {newsDetails.content}
      </section>

      {newsDetails.provider && newsDetails.externalPost?.link && (
        <div className="mt-4 text-center">
          <a
            href={newsDetails.externalPost.link}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Button variant="outline" size="sm" className="cursor-pointer">
              {language === 'en'
                ? `Read more ${newsDetails.provider.name}`
                : language === 'ko'
                  ? `${newsDetails.provider.nameKo}에서 원문 보기`
                  : `${newsDetails.provider.nameJa}で見る`}
            </Button>
          </a>
        </div>
      )}
    </article>
  );
});
