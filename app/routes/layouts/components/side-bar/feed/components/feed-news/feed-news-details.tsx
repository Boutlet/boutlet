/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';
import React, { memo, useEffect, useMemo, useState } from 'react';

// import { AssetType, OrderBy } from '~/common/constants';
import type { ClientTicker } from '~/common/types/client-data.types';
// import BlockView from '~/components/block-view/block-view';
// import GlobalCryptoItem from '~/components/global/global-crypto-item';
// import GlobalStableItem from '~/components/global/global-stable-item';
import Ai from '~/components/svg/ai-sparkle.svg?react';
// import { Avatar } from '~/components/ui/avatar';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import LazyImage from '~/components/ui/lazy-image';
// import {
//   PreviewCard,
//   PreviewCardContent,
//   PreviewCardTrigger,
// } from '~/components/ui/preview-card';
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
// import type { ContentBlock } from '~/lib/social-note/types/social-block';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';
import { useFeedStore } from '~/stores/use-feed-store';

interface Props {
  ref?: React.Ref<HTMLDivElement>;
  scrollRef: React.RefObject<HTMLDivElement>;
  className?: string;
}

export default memo(function FeedNewsDetails({ ref, className }: Props) {
  const { t, globalInit } = useRootLoaderData();
  const [language] = useLanguage();
  // const [currency] = useCurrency();

  const { newsDetails } = useCryptoNewsStore();

  const [_stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
  useEffect(() => {
    if (!globalInit) return;
    globalInit.stableTickers.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableTickers(data.items);
      }
    });
  }, [globalInit]);

  // const relatedAssetStats = useMemo(() => {
  //   const map = new Map<string, CryptoAsset>();
  //   social.ref?.assetStats?.forEach((ras) => {
  //     if (!map.has(ras.asset.symbol)) {
  //       map.set(ras.asset.symbol, ras as CryptoAsset);
  //     }
  //   });
  //   return Array.from(map.values());
  // }, [social.ref?.assetStats]);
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
  // const [relatedCoins, setRelatedCoins] = useState(false);

  // 이미지 풀스크린
  const { fullscreen, setFullscreen } = useFeedStore();
  const [fullscreenSrc, _setFullscreenSrc] = useState<string | null>(null);
  // const handleImageClick = useCallback(
  //   (url: string) => {
  //     setFullscreenSrc(url);
  //     setFullscreen(true);
  //   },
  //   [setFullscreen],
  // );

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
          {/* {relatedAssetStats.length > 0 && (
            <PreviewCard open={relatedCoins} onOpenChange={setRelatedCoins}>
              <PreviewCardTrigger
                delay={50}
                closeDelay={0}
                onClick={() => setRelatedCoins(!relatedCoins)}
                render={(props) => (
                  <div className="flex items-center gap-1.25 p-1" {...props}>
                    {relatedAssetStats
                      .slice(0, 5)
                      .map((as, i) =>
                        as.asset.avatarSvg ? (
                          <SvgRenderer
                            key={i}
                            svg={as.asset.avatarSvg}
                            className="size-5.5 overflow-hidden rounded-full"
                          />
                        ) : (
                          <Avatar
                            key={i}
                            src={as.asset.avatar.small}
                            fallback={as.asset.symbol.substring(0, 2)}
                            className="size-5.5!"
                          />
                        ),
                      )}
                    {relatedAssetStats.length > 5 && (
                      <span
                        className="ml-px text-[12px] leading-3 tracking-tighter text-foreground/80 select-none"
                        {...props}
                      >
                        +{relatedAssetStats.length - 5}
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
                  {relatedAssetStats.map((ras, i) =>
                    ras.asset.types.includes(AssetType.STABLE) ? (
                      <GlobalStableItem
                        key={i}
                        crypto={ras}
                        ticker={stableTickers.find(
                          (t) => t.base === ras.asset.symbol && t.quote === currency,
                        )}
                        orderBy={OrderBy.VOLUME}
                      />
                    ) : (
                      <GlobalCryptoItem key={i} crypto={ras} orderBy={OrderBy.VOLUME} />
                    ),
                  )}
                </div>
              </PreviewCardContent>
            </PreviewCard>
          )} */}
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
        {/* {blocks.map((b, idx) => (
          <div key={idx} className="text-sm text-foreground/80 select-none">
            <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
          </div>
        ))} */}
        {newsDetails.content}
      </section>

      {newsDetails.provider && (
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

      {/* 이미지 풀스크린 */}
      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setFullscreen(false);
              }
            }}
            className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
            onClick={() => {
              setFullscreen(false);
            }}
          >
            <Button
              className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
              variant="ghost"
              size="icon-lg"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
            <div className="" onClick={(e) => e.stopPropagation()}>
              <LazyImage
                src={fullscreenSrc}
                alt="fullscreen"
                className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
});
