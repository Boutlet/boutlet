import { useEffect, useState } from 'react';

import { Exchange } from '~/common/constants';
import { Button } from '~/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '~/components/ui/sheet';
import { useLanguage } from '~/hooks/use-language';
import { useToast } from '~/hooks/use-toast';

import { TICKER_EXCHANGES } from '../../data/ticker-exchanges';
import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import ExchangesSortGrid from './exchanges-sort-grid';
import TickerExchanges from './ticker-exchanges';

// TODO: 거래소 선택 옵션
export const CRYPTO_EXCHANGES = [
  Exchange.COINBASE,
  Exchange.BINANCE,
  Exchange.UPBIT,
  Exchange.BITBANK,
  Exchange.KRAKEN,
  Exchange.OKX,
  Exchange.BITHUMB,
] as const;

export interface ExItem {
  id: string;
  exchange: Exchange;
}

interface Props {
  open: boolean;
  setOpen: (open: boolean) => void;
  exchanges: Exchange[];
  changeExchanges: (exs: Exchange[]) => void;
}

export default function TickerSettingsSheet({
  open,
  setOpen,
  exchanges,
  changeExchanges,
}: Props) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [exItems, setExItems] = useState<ExItem[]>(
    exchanges.map((ex) => TICKER_EXCHANGES.find((it) => it.exchange === ex)),
  );
  const [additionalItems, setAdditionalItems] = useState<ExItem[]>(
    TICKER_EXCHANGES.filter(
      (ex) => exItems.find((it) => it.exchange === ex.exchange) === undefined,
    ),
  );

  // 아이템 삭제 및 추가
  const remove = (exchange: Exchange) => {
    setExItems((prev) => prev.filter((it) => it.exchange !== exchange));
    setAdditionalItems((prev) => [
      ...prev,
      TICKER_EXCHANGES.find((it) => it.exchange === exchange),
    ]);
  };
  const add = (exchange: Exchange) => {
    if (exItems.find((it) => it.exchange === exchange)) return;
    if (exItems.length >= CRYPTO_EXCHANGES.length) return;
    const newItem = TICKER_EXCHANGES.find((it) => it.exchange === exchange);
    setExItems((prev) => [...prev, { ...newItem }]);
    setAdditionalItems((prev) => prev.filter((it) => it.exchange !== exchange));
  };
  useEffect(() => {
    setAdditionalItems(
      TICKER_EXCHANGES.filter(
        (ex) => exItems.find((it) => it.exchange === ex.exchange) === undefined,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 적용
  const toast = useToast();
  const apply = () => {
    if (
      exItems.length === exchanges.length &&
      exItems.every((it, i) => it.exchange === exchanges[i])
    ) {
      return setOpen(false);
    }
    changeExchanges(exItems.map((item) => item.exchange));
    setOpen(false);
    const exchangeNames = exItems.map((it) => t.exchanges[it.exchange]);
    toast.add({
      title: t.exchangeSettings.applyToastTitle,
      description:
        language === 'ko'
          ? `${exchangeNames.join(', ')}${t.exchangeSettings.applyToastDesc}`
          : `${t.exchangeSettings.applyToastDesc}${exchangeNames.slice(0, -1).join(', ')} and ${exchangeNames.slice(-1)}.`,
      type: 'info',
    });
  };

  // 닫힐 때 초기화
  useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setExItems(
          exchanges.map((ex) => TICKER_EXCHANGES.find((it) => it.exchange === ex)),
        );
      }, 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={(props) => (
          <Button variant="secondary" {...props}>
            <TickerExchanges exchanges={exchanges} />
            {t.words.exchanges}
          </Button>
        )}
      />
      <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 p-6 t:max-w-120!">
        <div>
          <SheetTitle>{t.exchangeSettings.title}</SheetTitle>
          <SheetDescription className="mt-4 space-y-1">
            <p>{t.exchangeSettings.exchangeSortDesc1}</p>
            <p className="hidden t:block">{t.exchangeSettings.exchangeSortDesc2}</p>
          </SheetDescription>
          <ExchangesSortGrid
            className="mt-8"
            exItems={exItems}
            setExItems={setExItems}
            remove={remove}
            add={add}
            additionalItems={additionalItems}
          />
        </div>
        <div className="mt-0 flex gap-4 t:mt-4">
          <SheetClose
            render={(props) => (
              <Button variant="outline" className="flex-1" {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            variant="primary"
            className="flex-1"
            onClick={apply}
            disabled={exItems.length === 0 || !open}
          >
            {t.words.apply}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
