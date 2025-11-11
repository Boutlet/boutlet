import type {
  Address,
  AddressTxsUtxo,
} from '@mempool/mempool.js/lib/interfaces/bitcoin/addresses';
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
import { bitcoinAddressClientLoader } from '~/client/bitcoin.client';
import { calcSatsFromUtxos } from '~/lib/bitcoin/bitcoin';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinAddressInfo from './components/bitcoin-address-info';
import BitcoinAddressInfoSkeleton from './components/bitcoin-address-info-skeleton';
import BitcoinTransactionsInfoScrolling from './components/bitcoin-transactions-info-scrolling';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof bitcoinAddressClientLoader>(
    args,
    bitcoinAddressClientLoader,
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

export default function BitcoinAddressPage() {
  const {
    addressInfo: promiseAddressInfo,
    utxos: promiseUtxos,
    txs: promiseTxs,
  } = useLoaderData<typeof clientLoader>();
  const [addressInfo, setAddressInfo] = useState<Address | null>(null);
  const [isLoadingAddressInfo, setIsLoadingAddressInfo] = useState(true);
  const [_, setUtxos] = useState<AddressTxsUtxo[] | null>([]);
  const [balanceSats, setBalanceSats] = useState<number | null>(null);
  const [isLoadingUtxos, setIsLoadingUtxos] = useState(true);
  const [txs, setTxs] = useState<Tx[] | null>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(true);

  // * 데이터 로드
  useEffect(() => {
    if (promiseAddressInfo && promiseAddressInfo instanceof Promise) {
      promiseAddressInfo
        .then((data) => {
          document.startViewTransition(() => {
            setAddressInfo(data);
            setIsLoadingAddressInfo(false);
          });
        })
        .catch((error) => {
          console.error('Error loading address info:', error);
          setIsLoadingAddressInfo(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseAddressInfo]);
  useEffect(() => {
    if (promiseUtxos && promiseUtxos instanceof Promise) {
      promiseUtxos
        .then((data) => {
          document.startViewTransition(() => {
            setUtxos(data);
            setBalanceSats(calcSatsFromUtxos(data));
            setIsLoadingUtxos(false);
          });
        })
        .catch((error) => {
          console.error('Error loading utxos:', error);
          setIsLoadingUtxos(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseUtxos]);
  useEffect(() => {
    if (promiseTxs && promiseTxs instanceof Promise) {
      promiseTxs
        .then((data) => {
          document.startViewTransition(() => {
            setTxs(data);
            setIsLoadingTxs(false);
          });
        })
        .catch((error) => {
          console.error('Error loading transaction:', error);
          setIsLoadingTxs(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseTxs]);

  return (
    <div className="space-y-12">
      {isLoadingAddressInfo || (isLoadingUtxos && <BitcoinAddressInfoSkeleton />)}
      {!isLoadingAddressInfo && !isLoadingUtxos && (
        <BitcoinAddressInfo addressInfo={addressInfo} balanceSats={balanceSats} />
      )}
      {(isLoadingAddressInfo || isLoadingTxs) && <BitcoinAddressInfoSkeleton />}
      {!isLoadingAddressInfo && !isLoadingTxs && txs && (
        <BitcoinTransactionsInfoScrolling
          address={addressInfo!.address}
          txCount={addressInfo.chain_stats.tx_count}
          txs={txs}
        />
      )}
    </div>
  );
}
