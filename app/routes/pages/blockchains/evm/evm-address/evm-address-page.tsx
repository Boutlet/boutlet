import { useEffect, useMemo, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { evmAddressLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import type { MoralisWalletHistory } from '~/.server/services/moralis/types/moralis-wallet-history';
import type { MoralisWalletStats } from '~/.server/services/moralis/types/moralis-wallet-stats';
import { evmAddressClientLoader } from '~/client/evm.client';
import { Skeleton } from '~/components/ui/skeleton';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import EvmAddressInfo from './components/evm-address-info';
import EvmAddressInfoSkeleton from './components/evm-address-info-skeleton';
import EvmTransactionsInfoScrolling, {
  AdditionalHistorySkeleton,
} from './components/evm-transactions-info-scrolling';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmAddressLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof evmAddressClientLoader>(
    args,
    evmAddressClientLoader,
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

export default function EvmAddressPage() {
  const {
    walletHistory: promiseWalletHistory,
    walletStats: promiseWalletStats,
    balance,
    code,
  } = useLoaderData<typeof clientLoader>();
  const [walletHistory, setWalletHistory] = useState<MoralisWalletHistory[] | null>([]);
  const [walletHistoryCursor, setWalletHistoryCursor] = useState<string | null>(null);
  const [isLoadingWalletHistory, setIsLoadingWalletHistory] = useState(true);
  const [walletStats, setWalletStats] = useState<MoralisWalletStats | null>(null);
  const [isLoadingWalletStats, setIsLoadingWalletStats] = useState(true);

  // * 데이터 로드
  useEffect(() => {
    if (promiseWalletHistory && promiseWalletHistory instanceof Promise) {
      promiseWalletHistory
        .then((data) => {
          document.startViewTransition(() => {
            setWalletHistory(data.result);
            setWalletHistoryCursor(data.cursor ?? null);
            setIsLoadingWalletHistory(false);
          });
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingWalletHistory(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseWalletHistory]);
  useEffect(() => {
    if (promiseWalletStats && promiseWalletStats instanceof Promise) {
      promiseWalletStats
        .then((data) => {
          if (data.transactions) {
            document.startViewTransition(() => {
              setWalletStats(data);
            });
          } else {
            setWalletStats(null);
          }
          setIsLoadingWalletStats(false);
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingWalletStats(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseWalletStats]);

  const isContract = useMemo(() => {
    return code && code !== '0x' && code !== '0x0';
  }, [code]);

  const isLoading = isLoadingWalletHistory || isLoadingWalletStats;

  // ? Debug
  useEffect(() => {
    // console.log('walletStats', walletStats);
    // console.log('balance', balance);
  }, [walletStats, balance]);

  return (
    <div className="space-y-12">
      {isLoading && <EvmAddressInfoSkeleton />}
      {!isLoading && <EvmAddressInfo balance={balance} isContract={isContract} />}
      {isLoading && (
        <div>
          <Skeleton className="mb-4 h-7 w-1/3" />
          <AdditionalHistorySkeleton />
        </div>
      )}
      {!isLoading && walletHistory && (
        <EvmTransactionsInfoScrolling
          isContract={isContract}
          txCount={Number(walletStats?.transactions.total ?? 0)}
          walletHistory={walletHistory}
          cursor={walletHistoryCursor}
          onCursorChange={(value?: string) => setWalletHistoryCursor(value)}
        />
      )}
    </div>
  );
}
