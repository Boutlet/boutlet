import { Search, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { ClientTicker } from '~/common/types/client-data.types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useGlobalSearch from '~/hooks/use-global-search';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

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
  const [volumeCryptoAssets, setVolumeCryptoAssets] = useState<CryptoAsset[]>([]);
  const [stableCryptoAssets, setStableCryptoAssets] = useState<CryptoAsset[]>([]);
  const [stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
  const [performanceCryptoAssets, setPerformanceCryptoAssets] = useState<CryptoAsset[]>(
    [],
  );
  const [marketCapCryptoAssets, setMarketCapCryptoAssets] = useState<CryptoAsset[]>([]);
  const [gainersCryptoAssets, setGainersCryptoAssets] = useState<CryptoAsset[]>([]);
  const [losersCryptoAssets, setLosersCryptoAssets] = useState<CryptoAsset[]>([]);
  const [trendingCollections, setTrendingCollections] = useState<Collection[]>([]);
  const [trendingCollectibles, setTrendingCollectibles] = useState<Collectible[]>([]);
  useEffect(() => {
    if (!globalInit) return;
    globalInit.volumeCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setVolumeCryptoAssets(data.items);
      }
    });
    globalInit.stableCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableCryptoAssets(data.items);
      }
    });
    globalInit.stableTickers.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableTickers(data.items);
      }
    });
    globalInit.performanceCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setPerformanceCryptoAssets(data.items);
      }
    });
    globalInit.marketCapCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setMarketCapCryptoAssets(data.items);
      }
    });
    globalInit.gainersCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setGainersCryptoAssets(data.items);
      }
    });
    globalInit.losersCryptoAssets.then((data) => {
      if (data.items && data.items.length > 0) {
        setLosersCryptoAssets(data.items);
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
    cryptoAssets,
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
            className="h-full w-full gap-0 bg-accent/80 p-0 pt-px"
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
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink grow">
                      <GlobalAll
                        volumeCryptoAssets={volumeCryptoAssets}
                        stableCryptoAssets={stableCryptoAssets}
                        stableTickers={stableTickers}
                        trendingCollections={trendingCollections}
                        onClose={handleClose}
                        noSearch={!debounced}
                        isLoading={isMarketsLoading || isCollectiblesLoading}
                        cryptoAssets={cryptoAssets}
                        collections={collections}
                        collectibles={collectibles}
                      />
                    </ScrollArea>
                  </BlurFadeInContent>
                </TabsContent>
                <TabsContent value={MenuTab.MARKETS} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink grow">
                      <GlobalMarkets
                        performanceCryptoAssets={performanceCryptoAssets}
                        marketCapCryptoAssets={marketCapCryptoAssets}
                        gainersCryptoAssets={gainersCryptoAssets}
                        losersCryptoAssets={losersCryptoAssets}
                        onClose={handleClose}
                        noSearch={!debounced}
                        isLoading={isMarketsLoading}
                        cryptoAssets={cryptoAssets}
                      />
                    </ScrollArea>
                  </BlurFadeInContent>
                </TabsContent>
                <TabsContent value={MenuTab.COLLECTIBLES} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-[calc(95dvh-135px)] shrink grow">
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
