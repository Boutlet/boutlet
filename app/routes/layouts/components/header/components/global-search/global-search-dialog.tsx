import { Search, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { ClientTicker } from '~/common/types/client-data.types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { ScrollArea } from '~/components/ui/scroll-area';
import {
  SideTab,
  SideTabIndicator,
  SideTabList,
  SideTabPanel,
  SideTabs,
} from '~/components/ui/side-tabs';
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

export default function GlobalSearchDialog({ open, onOpenChange }: Props) {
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100vh-8rem)]! w-full max-w-[calc(100vw-6rem)]! p-0 d:max-w-5xl!"
      >
        <div className="h-full w-full">
          {/* 상단 - 검색 */}
          <div className="flex h-18 w-full items-center justify-between border-b px-4">
            <Search className="mr-3 w-10 text-muted-foreground" />
            <input
              className="h-full w-full text-2xl text-foreground outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/80"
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
          <SideTabs
            position="right"
            defaultValue={MenuTab.ALL}
            className="h-160 w-full bg-accent/80 p-0"
          >
            {/* 탭 리스트 */}
            <SideTabList className="h-fit w-49 shrink-0 flex-col overflow-x-auto bg-transparent p-2">
              {Object.values(MenuTab).map((tab) => (
                <SideTab
                  className="w-full p-2 text-start text-base font-medium lg:p-3"
                  value={tab}
                  key={tab}
                >
                  {t.header.global[tab]}
                </SideTab>
              ))}
              <SideTabIndicator className="left-1.5 w-[calc(100%-12px)]" />
            </SideTabList>

            {/* 탭 패널 */}
            <div className="flex w-full flex-1 border-l bg-background">
              <BlurFadeIn>
                <SideTabPanel value={MenuTab.ALL} className="h-full w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-160 shrink grow">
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
                </SideTabPanel>
                <SideTabPanel value={MenuTab.MARKETS} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-160 shrink grow">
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
                </SideTabPanel>
                <SideTabPanel value={MenuTab.COLLECTIBLES} className="w-full p-0">
                  <BlurFadeInContent>
                    <ScrollArea className="h-160 shrink grow">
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
                </SideTabPanel>
                {/* <SideTabPanel value={MenuTab.NAVIGATION} className="w-full p-0">
                </SideTabPanel> */}
              </BlurFadeIn>
            </div>
          </SideTabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
