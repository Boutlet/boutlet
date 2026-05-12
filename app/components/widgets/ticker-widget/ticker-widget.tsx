/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useState } from 'react';

import { cryptoBySymbolApi } from '~/lib/api/data-hub/crypto/crypto.api';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import CryptoTicker from './components/crypto-ticker';
import TickerSkeleton from './components/ticker-skeleton';

interface Props {
  crypto?: CryptoAsset;
  symbol?: string;
  onClick?: (crypto?: CryptoAsset) => void;
}

export default function TickerWidget({ crypto: initialCrypto, symbol, onClick }: Props) {
  const [crypto, setCrypto] = useState<CryptoAsset | null>(initialCrypto || null);
  useEffect(() => {
    if (symbol && !crypto) {
      cryptoBySymbolApi(symbol)
        .then(({ ok, data }) => {
          if (ok === false) {
            console.error(data.error?.message || 'Crypto details fetch failed');
            setCrypto(undefined);
            return;
          }
          setCrypto(data);
        })
        .catch((e) => {
          console.error(e);
          setCrypto(undefined);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  return (
    <div
      className="max-w-62.5"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(crypto);
      }}
    >
      {crypto && <CryptoTicker crypto={crypto} />}
      {crypto === null && <TickerSkeleton />}
      {crypto === undefined && (
        <div className="flex h-16 items-center justify-center rounded-lg border bg-destructive text-sm text-destructive-foreground">
          Failed to load
        </div>
      )}
    </div>
  );
}
