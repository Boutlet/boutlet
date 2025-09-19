import { Search, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useGlobalSearch from '~/hooks/use-global-search';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ClientCollection } from '~/routes/pages/collectibles/types/collections';
import type { ClientCollectible } from '~/routes/pages/collectibles/types/discover';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import GlobalAll from './components/global-all';
import GlobalCollectibles from './components/global-collectibles';
import GlobalMarkets from './components/global-markets';

enum MenuTab {
  ALL = 'all',
  MARKETS = 'markets',
  COLLECTIBLES = 'collectibles',
  // NAVIGATION = 'navigation',
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function MobileGlobalSearchDialog({ open, onOpenChange }: Props) {
  const { t, globalInit } = useRootLoaderData();
  const [volumeAssetStats, setVolumeAssetStats] = useState<ClientAssetStat[]>([]);
  const [stableAssetStats, setStableAssetStats] = useState<ClientAssetStat[]>([]);
  const [stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
  const [performanceAssetStats, setPerformanceAssetStats] = useState<ClientAssetStat[]>(
    [],
  );
  const [marketCapAssetStats, setMarketCapAssetStats] = useState<ClientAssetStat[]>([]);
  const [gainersAssetStats, setGainersAssetStats] = useState<ClientAssetStat[]>([]);
  const [losersAssetStats, setLosersAssetStats] = useState<ClientAssetStat[]>([]);
  const [trendingCollections, setTrendingCollections] = useState<ClientCollection[]>([]);
  const [trendingCollectibles, setTrendingCollectibles] = useState<ClientCollectible[]>(
    [],
  );
  useEffect(() => {
    if (!globalInit) return;
    globalInit.volumeAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setVolumeAssetStats(data.items);
      }
    });
    globalInit.stableAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableAssetStats(data.items);
      }
    });
    globalInit.stableTickers.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableTickers(data.items);
      }
    });
    globalInit.performanceAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setPerformanceAssetStats(data.items);
      }
    });
    globalInit.marketCapAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setMarketCapAssetStats(data.items);
      }
    });
    globalInit.gainersAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setGainersAssetStats(data.items);
      }
    });
    globalInit.losersAssetStats.then((data) => {
      if (data.items && data.items.length > 0) {
        setLosersAssetStats(data.items);
      }
    });
    globalInit.trendingCollections.then((data) => {
      if (data.items && data.items.length > 0) {
        setTrendingCollections(data.items);
      }
    });
    globalInit.trendingCollectibles.then((data) => {
      if (data.items && data.items.length > 0) {
        setTrendingCollectibles(data.items);
      }
    });
  }, [globalInit]);

  const {
    text,
    debounced,
    handleChange,
    handleClear,
    isMarketsLoading,
    isCollectiblesLoading,
    assetStats,
    collections,
    collectibles,
  } = useGlobalSearch();
  const handleClose = () => {
    handleClear();
    onOpenChange(false);
  };

  useEffect(() => {
    if (open) {
      handleClear();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
      <DrawerContent className="h-[95dvh]! max-h-[95dvh]!">
        <div className="h-full w-full">
          {/* 상단 - 검색 */}
          <div className="mt-3 flex h-14 w-full items-center justify-between border-b px-4">
            <Search className="mr-3 w-6 text-muted-foreground" />
            <input
              className="h-full w-full text-lg text-foreground outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/80"
              placeholder={t.header.global.search}
              value={text}
              onChange={handleChange}
            />
            {text ? (
              <Button variant="ghost" size="icon" onClick={handleClear}>
                <XIcon className="size-4" />
              </Button>
            ) : (
              <div className="w-9" />
            )}
          </div>

          {/* 하단 - 탭, 내용 */}
          <Tabs
            defaultValue={MenuTab.ALL}
            className="h-full w-full gap-0 bg-accent/80 p-0 pt-[1px]"
          >
            {/* 탭 리스트 */}
            <TabsList className="h-fit w-full shrink-0 flex-row overflow-x-auto bg-transparent p-1">
              {Object.values(MenuTab).map((tab) => (
                <TabsTrigger
                  className="w-full p-1 text-base font-medium"
                  value={tab}
                  key={tab}
                >
                  {t.header.global[tab]}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* 탭 패널 */}
            <div className="flex w-full flex-1 border-t border-l-0 bg-background">
              <BlurFadeIn>
                <TabsContent value={MenuTab.ALL} className="h-full w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink-1 grow-1">
                      <GlobalAll
                        volumeAssetStats={volumeAssetStats}
                        stableAssetStats={stableAssetStats}
                        stableTickers={stableTickers}
                        trendingCollections={trendingCollections}
                        onClose={handleClose}
                        noSearch={!debounced}
                        isLoading={isMarketsLoading || isCollectiblesLoading}
                        assetStats={assetStats}
                        collections={collections}
                        collectibles={collectibles}
                      />
                    </ScrollArea>
                  </BlurFadeInContent>
                </TabsContent>
                <TabsContent value={MenuTab.MARKETS} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink-1 grow-1">
                      <GlobalMarkets
                        performanceAssetStats={performanceAssetStats}
                        marketCapAssetStats={marketCapAssetStats}
                        gainersAssetStats={gainersAssetStats}
                        losersAssetStats={losersAssetStats}
                        onClose={handleClose}
                        noSearch={!debounced}
                        isLoading={isMarketsLoading}
                        assetStats={assetStats}
                      />
                    </ScrollArea>
                  </BlurFadeInContent>
                </TabsContent>
                <TabsContent value={MenuTab.COLLECTIBLES} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink-1 grow-1">
                      <GlobalCollectibles
                        trendingCollections={trendingCollections}
                        trendingCollectibles={trendingCollectibles}
                        onClose={handleClose}
                        noSearch={!debounced}
                        isLoading={isCollectiblesLoading}
                        collections={collections}
                        collectibles={collectibles}
                      />
                    </ScrollArea>
                  </BlurFadeInContent>
                </TabsContent>
                {/* <TabsContent value={MenuTab.NAVIGATION} className="w-full p-0">
                </TabsContent> */}
              </BlurFadeIn>
            </div>
          </Tabs>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
