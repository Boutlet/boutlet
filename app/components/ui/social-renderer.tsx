/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import { XIcon } from 'lucide-react';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { AssetType, OrderBy } from '~/common/constants';
import Ai from '~/components/svg/ai-sparkle.svg?react';
import { useCurrency } from '~/hooks/use-currency';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import GlobalCryptoItem from '~/routes/layouts/components/header/components/global-search/components/global-crypto-item';
import GlobalStableItem from '~/routes/layouts/components/header/components/global-search/components/global-stable-item';
import type { ClientAsset, ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';
import { useFeedStore } from '~/stores/use-feed-store';

import { Avatar } from './avatar';
import type { ContentBlock, SocialStructure } from './block-view';
import BlockView from './block-view';
import { Button } from './button';
import { Dialog, DialogContent } from './dialog';
import LazyImage from './lazy-image';
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card';
import { SvgRenderer } from './svg-renderer';

interface Props {
  social: ClientSocial;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
}

export default memo(function SocialArticleRenderer({ social, ref, className }: Props) {
  const { t, globalInit } = useRootLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();

  const [stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
  useEffect(() => {
    if (!globalInit) return;
    globalInit.stableTickers.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableTickers(data.items);
      }
    });
  }, [globalInit]);

  const relatedAssetStats = useMemo(() => {
    const map = new Map<string, ClientAssetStat>();
    social.relatedAssetStats.forEach((ras) => {
      if (!map.has(ras.asset.symbol)) {
        map.set(ras.asset.symbol, ras as ClientAssetStat);
      }
    });
    return Array.from(map.values());
  }, [social.relatedAssetStats]);

  // NOTE: `structure.blocks`는 populate된 SocialBlock 문서 배열이라고 가정합니다.
  // 각 문서는 { type: 'paragraph' | 'heading' | ... , ...필드 } 형태.
  const structure = social.structure as SocialStructure;
  const blocks = (social.structure.blocks ?? []) as ContentBlock[];

  // 관련코인, AI 요약 프리뷰 토글
  const [relatedCoins, setRelatedCoins] = useState(false);
  const [openAiSummary, setOpenAiSummary] = useState(false);

  // 이미지 풀스크린
  const { fullscreen, handleFullscreenChange } = useFeedStore();
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const handleImageClick = useCallback(
    (url: string) => {
      setFullscreenSrc(url);
      handleFullscreenChange(true);
    },
    [handleFullscreenChange],
  );

  return (
    <article className={className} ref={ref}>
      {structure.cover && (
        <div className="mb-6">
          <img
            src={structure.cover.url}
            alt={structure.title ?? 'cover'}
            className="h-auto w-full rounded-xl object-cover"
          />
        </div>
      )}

      {structure.title && (
        <h1 className="mb-4 text-3xl font-extrabold tracking-tight">{structure.title}</h1>
      )}
      {structure.excerpt && (
        <p className="-mt-1 mb-6 text-lg text-muted-foreground">{structure.excerpt}</p>
      )}

      <div className="mt-4 flex items-start justify-between gap-2 text-sm text-muted-foreground t:items-center">
        {social.publishedAt && (
          <time dateTime={new Date(social.publishedAt).toISOString()}>
            {new Date(social.publishedAt).toLocaleString()}
          </time>
        )}

        <div className="flex flex-col-reverse items-end gap-2 t:flex-row t:items-center t:gap-3">
          {relatedAssetStats.length > 0 && (
            <PreviewCard
              delay={50}
              closeDelay={0}
              open={relatedCoins}
              onOpenChange={setRelatedCoins}
            >
              <PreviewCardTrigger
                onClick={() => setRelatedCoins(!relatedCoins)}
                render={(props) => (
                  <div className="flex items-center gap-1 p-1" {...props}>
                    {relatedAssetStats
                      .slice(0, 5)
                      .map((as, i) =>
                        as.asset.avatarSvg ? (
                          <SvgRenderer
                            key={i}
                            svg={as.asset.avatarSvg}
                            className="size-5 overflow-hidden rounded-full"
                          />
                        ) : (
                          <Avatar
                            key={i}
                            src={as.asset.avatar.small}
                            fallback={as.asset.symbol.substring(0, 2)}
                            className="size-5!"
                          />
                        ),
                      )}
                    {relatedAssetStats.length > 5 && (
                      <span
                        className="ml-[1px] text-[12px] leading-[12px] tracking-tighter text-foreground/80 select-none"
                        {...props}
                      >
                        +{relatedAssetStats.length - 5}
                      </span>
                    )}
                  </div>
                )}
              />
              <PreviewCardContent>
                <h6 className="mb-2 flex items-center gap-[5px] text-xs font-normal text-muted-foreground">
                  <span className="">{t.sideBar.feed.articles.relatedAssets}</span>
                </h6>
                <div className="grid max-h-[285px] grid-cols-1 gap-4 overflow-y-auto t:max-h-[440px]">
                  {relatedAssetStats.map((ras, i) =>
                    ras.asset.types.includes(AssetType.STABLE) ? (
                      <GlobalStableItem
                        key={i}
                        asset={ras.asset as ClientAsset}
                        assetStat={ras as ClientAssetStat}
                        ticker={stableTickers.find(
                          (t) => t.base === ras.asset.symbol && t.quote === currency,
                        )}
                      />
                    ) : (
                      <GlobalCryptoItem
                        key={i}
                        asset={ras.asset as ClientAsset}
                        assetStat={ras as ClientAssetStat}
                        orderBy={OrderBy.VOLUME}
                      />
                    ),
                  )}
                </div>
              </PreviewCardContent>
            </PreviewCard>
          )}
          {social.aiSummary && (
            <PreviewCard
              delay={50}
              closeDelay={0}
              open={openAiSummary}
              onOpenChange={setOpenAiSummary}
            >
              <PreviewCardTrigger
                render={(props) => (
                  <Button
                    variant="outline"
                    size="xs"
                    className="hover:bg-transparent"
                    onClick={() => setOpenAiSummary(!openAiSummary)}
                    {...props}
                  >
                    <Ai className="size-3 text-foreground/60" />
                    <p className="truncate pt-0.5 text-[12px] leading-[12px] font-normal text-foreground/80">
                      {t.assistant.aiSummary}
                    </p>
                  </Button>
                )}
              />
              <PreviewCardContent className="w-80 bg-background p-5">
                <h6 className="mb-2 flex items-center gap-[5px] text-xs font-normal text-muted-foreground">
                  <Ai className="size-3 text-foreground/60" />
                  <span className="pt-[1px]">{t.assistant.aiSummary}</span>
                </h6>
                <p className="text-accent-foreground">{social.aiSummary}</p>
              </PreviewCardContent>
            </PreviewCard>
          )}
        </div>
      </div>

      <section className="mt-8 space-y-6 t:mt-10">
        {blocks.map((b, idx) => (
          <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
        ))}
      </section>

      {social.externalPost && (
        <div className="mt-8 text-right">
          <a href={social.externalPost.link} target="_blank" rel="noreferrer noopener">
            <Button variant="outline" size="sm" className="cursor-pointer">
              {language === 'ko'
                ? `${social.provider.nameKo}에서 보기`
                : `See on ${social.provider.name}`}
            </Button>
          </a>
        </div>
      )}

      {/* 이미지 풀스크린 */}
      <Dialog open={fullscreen} onOpenChange={handleFullscreenChange}>
        <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                handleFullscreenChange(false);
              }
            }}
            className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
            onClick={() => {
              handleFullscreenChange(false);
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
