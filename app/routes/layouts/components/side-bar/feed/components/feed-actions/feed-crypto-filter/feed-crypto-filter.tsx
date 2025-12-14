import { useState } from 'react';

import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Sheet, SheetTrigger } from '~/components/ui/sheet';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import FilterSheetContent from './components/filter-sheet-content';

export default function FeedCryptoFilter() {
  const { t } = useRootLoaderData();
  const [isOpen, setIsOpen] = useState(false);
  const [queries, setQueries] = useQueries<{
    feedSymbols?: string[];
  }>();
  const [selectedCryptos, setSelectedCryptos] = useState<ClientAssetStat[]>([]);
  const handleCryptoSymbolChange = (assetStats: ClientAssetStat[]) => {
    setSelectedCryptos(assetStats);
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('feedSymbols');
      assetStats.forEach((as) => params.append('feedSymbols', as.asset.symbol));
      return params;
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
        <div className="flex w-full justify-between gap-4 @4xl:w-auto">
          {/* Sheet 오픈 버튼 */}
          <SheetTrigger
            render={(props) => (
              <Button
                variant="ghost"
                className="flex items-center gap-1.5 px-3 text-foreground/80"
                {...props}
              >
                {selectedCryptos.length > 0 && (
                  <div className="flex items-center gap-0.5">
                    <div className="isolate inline-flex -space-x-[11px] t:-space-x-[9.5px]">
                      {Array.from({ length: Math.min(3, selectedCryptos.length) }).map(
                        (_, i) => (
                          <div
                            key={i}
                            className={cn('relative flex items-center object-contain')}
                            style={{ zIndex: selectedCryptos.length - i }}
                          >
                            {selectedCryptos[i].asset.avatarSvg ? (
                              <SvgRenderer
                                svg={selectedCryptos[i].asset.avatarSvg}
                                className="size-4 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
                              />
                            ) : (
                              <Avatar
                                src={selectedCryptos[i].asset.avatar.medium}
                                fallback={selectedCryptos[i].asset.symbol.substring(0, 2)}
                                className="size-4! shrink-0"
                              />
                            )}
                          </div>
                        ),
                      )}
                    </div>
                    {selectedCryptos.length > 3 && (
                      <span className="text-[11px] leading-[11px] tracking-tight text-foreground/50 select-none">
                        +{selectedCryptos.length - 3}
                      </span>
                    )}
                  </div>
                )}
                <span className="tracking-tight">{t.sideBar.feed.filter}</span>
              </Button>
            )}
          />
        </div>
      </div>

      <FilterSheetContent
        open={isOpen}
        onOpenChange={setIsOpen}
        cryptoSymbols={queries.feedSymbols ?? []}
        onChangeCryptoSymbols={handleCryptoSymbolChange}
      />
    </Sheet>
  );
}
