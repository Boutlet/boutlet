import { CheckIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CgClose } from 'react-icons/cg';

import { OrderBy } from '~/common/constants';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { Skeleton } from '~/components/ui/skeleton';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useDebounce } from '~/hooks/use-debounce';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, fetchJson, formatQuery } from '~/lib/utils';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cryptoSymbols: string[];
  onChangeCryptoSymbols: (assetStats: ClientAssetStat[]) => void;
}

export default function FilterSheetContent({
  open,
  onOpenChange,
  cryptoSymbols,
  onChangeCryptoSymbols,
}: Props) {
  const { t } = useRootLoaderData();
  const [text, setText] = useState('');
  const debounced = useDebounce(text, 300);
  const [cryptos, setCryptos] = useState<ClientAssetStat[]>([]);
  const [language] = useLanguage();

  // * 자산 선택
  const [isLoadingSelectedCryptos, setIsLoadingSelectedCryptos] = useState(true);
  const [selectedCryptos, setSelectedCryptos] = useState<ClientAssetStat[]>([]);
  const handleCryptoClick = (crypto: ClientAssetStat) => {
    if (selectedCryptos.some((c) => c.asset.slug === crypto.asset.slug)) {
      setSelectedCryptos(
        selectedCryptos.filter((c) => c.asset.slug !== crypto.asset.slug),
      );
    } else {
      setSelectedCryptos([...selectedCryptos, crypto]);
    }
  };

  // * 초기화
  const [initialSelectedCryptos, setInitialSelectedCryptos] = useState<ClientAssetStat[]>(
    [],
  );
  useEffect(() => {
    if (!cryptoSymbols || cryptoSymbols.length === 0) {
      setIsLoadingSelectedCryptos(false);
      return;
    }
    const query = formatQuery({
      symbols: cryptoSymbols,
      limit: cryptoSymbols.length,
      orderBy: OrderBy.VOLUME,
    });
    fetchJson(`/api/markets/asset-stats?${query}`)
      .then((data) => {
        if (data.message) return console.error(data.message);
        if (data.items) {
          setInitialSelectedCryptos(data.items);
          setSelectedCryptos(data.items);
          onChangeCryptoSymbols(data.items);
        }
      })
      .catch((error) => console.error(error))
      .finally(() => setIsLoadingSelectedCryptos(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cryptoSymbols]);

  // * 자산 검색
  const [isFetching, setIsFetching] = useState(false);
  const cryptoListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setIsFetching(true);
    const query = formatQuery({
      keyword: debounced,
      limit: 30,
      orderBy: OrderBy.VOLUME,
    });
    fetchJson(`/api/markets/asset-stats?${query}`)
      .then((data) => {
        if (data.message) return console.error(data.message);
        if (data.items) {
          setCryptos(data.items);
          cryptoListRef.current?.scrollTo({ top: 0, behavior: 'instant' });
        }
        setCursor(data.cursor ?? null);
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // * 무한 스크롤
  const [cursor, setCursor] = useState<string | null>(null);
  const [isMoreFetching, setIsMoreFetching] = useState(false);
  const { observerTarget } = useObserver(
    cryptos,
    () => {
      if (!cursor || isMoreFetching) return;
      setIsMoreFetching(true);
      const query = formatQuery({
        keyword: debounced,
        limit: 30,
        orderBy: OrderBy.VOLUME,
        cursor,
      });
      fetchJson(`/api/markets/asset-stats?${query}`)
        .then((data) => {
          if (data.message) return console.error(data.message);
          if (data.items) {
            setCryptos(data.items);
          }
          setCursor(data.cursor ?? null);
        })
        .catch((error) => console.error(error))
        .finally(() => setIsMoreFetching(false));
    },
    {
      threshold: 1,
      rootMargin: '1000px',
    },
  );

  // * 필터 적용
  const setFilter = () => {
    setInitialSelectedCryptos(selectedCryptos);
    onChangeCryptoSymbols(selectedCryptos);
    onOpenChange(false);
  };

  // * 닫기 시 초기화
  useEffect(() => {
    if (!open) {
      setText('');
      setCursor(null);
      setSelectedCryptos(initialSelectedCryptos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 p-6 t:max-w-[480px]!">
      <div>
        <SheetTitle>{t.sideBar.feed.filterTitle}</SheetTitle>
        <SheetDescription className="hidden t:block">
          {t.sideBar.feed.filterDesc}
        </SheetDescription>
      </div>
      <div className="flex gap-2">
        <SearchInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.sideBar.feed.filterPlaceholder}
        />
      </div>
      <ScrollArea
        ref={cryptoListRef}
        className={cn(
          'relative h-[calc(100dvh-400px)] w-full shrink-1 grow-1 t:h-[calc(100vh-500px)]',
          'before:pointer-events-none before:absolute before:inset-0 before:z-[-1] before:rounded-xl before:content-[""]',
        )}
      >
        <div className="flex flex-col gap-3">
          {cryptos.map((crypto, index) => {
            const isSelected = selectedCryptos.some(
              (c) => c.asset.slug === crypto.asset.slug,
            );
            const name =
              language === 'ko'
                ? (crypto.asset.nameKo ?? crypto.asset.name)
                : language === 'ja'
                  ? (crypto.asset.nameJa ?? crypto.asset.name)
                  : crypto.asset.name;

            return (
              <Button
                key={crypto.asset.slug}
                variant="outline"
                className={cn('h-12 justify-between gap-3', {
                  'border-foreground/80': isSelected,
                })}
                onClick={() => handleCryptoClick(crypto)}
                ref={index === cryptos.length - 1 ? observerTarget : null}
              >
                <div className="flex items-center gap-3">
                  {crypto.asset.avatarSvg ? (
                    <SvgRenderer
                      svg={crypto.asset.avatarSvg}
                      className="size-6 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
                    />
                  ) : (
                    <Avatar
                      src={crypto.asset.avatar.medium}
                      fallback={crypto.asset.symbol.substring(0, 2)}
                      className="size-6! shrink-0"
                    />
                  )}
                  <p className="flex items-center gap-2">
                    <span className="text-base font-medium">{name}</span>
                    <span className="text-sm text-muted-foreground">
                      {crypto.asset.symbol}
                    </span>
                  </p>
                </div>
                <div>{isSelected && <CheckIcon className="size-3.5" />}</div>
              </Button>
            );
          })}

          {(isFetching || isMoreFetching) && (
            <div className="flex gap-3 bg-muted/80">
              <Skeleton className="size-6 rounded-full" />
            </div>
          )}
          {!isFetching && cryptos.length === 0 && (
            <div className="py-4 text-center text-sm text-foreground/70">
              {t.sideBar.feed.filterNoResults}
            </div>
          )}
          {cursor && !isMoreFetching && <div ref={observerTarget} />}
        </div>
      </ScrollArea>

      {!isLoadingSelectedCryptos && selectedCryptos.length > 0 && (
        <div className="mt-2 shrink-0">
          <SheetTitle>{t.sideBar.feed.selectedAssets}</SheetTitle>
          <div className="mt-2 flex flex-wrap gap-2">
            {selectedCryptos.map((crypto) => {
              const name =
                language === 'ko'
                  ? (crypto.asset.nameKo ?? crypto.asset.name)
                  : language === 'ja'
                    ? (crypto.asset.nameJa ?? crypto.asset.name)
                    : crypto.asset.name;

              return (
                <Button
                  key={crypto.asset.slug}
                  variant="secondary"
                  className="flex items-center gap-2"
                  onClick={() =>
                    setSelectedCryptos(
                      selectedCryptos.filter((c) => c.asset.slug !== crypto.asset.slug),
                    )
                  }
                >
                  {crypto.asset.avatarSvg ? (
                    <SvgRenderer
                      svg={crypto.asset.avatarSvg}
                      className="size-4 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
                    />
                  ) : (
                    <Avatar
                      src={crypto.asset.avatar.medium}
                      fallback={crypto.asset.symbol.substring(0, 2)}
                      className="size-4! shrink-0"
                    />
                  )}
                  {name}
                  <CgClose className="h-4 w-4 text-muted-foreground/80" />
                </Button>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-2 flex gap-4 t:mt-4">
        <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
          {t.words.cancel}
        </Button>
        <Button variant="primary" className="flex-1" onClick={setFilter}>
          {t.words.apply}
        </Button>
      </div>
    </SheetContent>
  );
}
