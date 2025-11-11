import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { blockchainLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { bitcoinTxClientLoader } from '~/client/bitcoin.client';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinTxInfo from './components/bitcoin-tx-info';
import BitcoinTxInfoSkeleton from './components/bitcoin-tx-info-skeleton';
import BitcoinTransfers from './components/bitcoin-tx-transfers';
import BitcoinTxTransfersSkeleton from './components/bitcoin-tx-transfers-skeleton';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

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

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
