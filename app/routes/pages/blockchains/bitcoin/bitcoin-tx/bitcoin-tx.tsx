import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { blockchainPageLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { bitcoinTxClientLoader } from '~/client/bitcoin.client';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinTxInfo from './components/bitcoin-tx-info';
import BitcoinTxInfoSkeleton from './components/bitcoin-tx-info-skeleton';
import BitcoinTransfers from './components/bitcoin-tx-transfers';
import BitcoinTxTransfersSkeleton from './components/bitcoin-tx-transfers-skeleton';

export const loader = blockchainPageLoader;

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof bitcoinTxClientLoader>(
    args,
    bitcoinTxClientLoader,
  );
};
clientLoader.hydrate = true as const;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function BitcoinTx() {
  const { tx: promiseTx } = useLoaderData<typeof clientLoader>();
  const [tx, setTx] = useState<Tx | null>(null);
  const [isLoadingTx, setIsLoadingTx] = useState(true);

  // * 데이터 로드
  useEffect(() => {
    if (promiseTx && promiseTx instanceof Promise) {
      promiseTx
        .then((data) => {
          document.startViewTransition(() => {
            setTx(data);
            setIsLoadingTx(false);
          });
        })
        .catch((error) => {
          console.error('Error loading transaction:', error);
          setIsLoadingTx(false);
        });
    }
  }, [promiseTx]);

  // ? Debug
  useEffect(() => {
    // console.log('tx', tx);
  }, [tx]);

  return (
    <div className="space-y-12">
      {isLoadingTx && <BitcoinTxInfoSkeleton />}
      {isLoadingTx && <BitcoinTxTransfersSkeleton />}
      {!isLoadingTx && tx && <BitcoinTxInfo tx={tx} />}
      {!isLoadingTx && tx && <BitcoinTransfers tx={tx} />}
    </div>
  );
}
