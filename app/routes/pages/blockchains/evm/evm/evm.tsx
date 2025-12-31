import type { TransactionResponse } from 'ethers';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { evmLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { Skeleton } from '~/components/ui/skeleton';
import { mergeMeta } from '~/lib/meta';
import { evmProviderFromPools } from '~/lib/nodes/ethers/ethers';
import { evmBlockWithTransactions } from '~/lib/nodes/ethers/ethers-blocks';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BlocksSkeleton from '../../explorer/components/blocks-skeleton';
import EvmBlocks from '../../explorer/components/evm/evm-blocks';
import EvmLatestTxs from '../components/evm-latest-txs';
import EvmCongestion from './components/evm-congestion';
import EvmInfo from './components/evm-info';
import { useEvmBoard } from './hooks/use-evm-board';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmLoader, args);
};

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function EvmPage() {
  const {
    network,
    evmBlocks: initialEvmBlocks,
    ethereumApr: promiseEthereumApr,
  } = useLoaderData<typeof loader>();

  const { evmBlocks, ethereumApr } = useEvmBoard({
    network,
    initialEvmBlocks,
    promiseEthereumApr,
  });

  const isLoading = !evmBlocks.length;

  const latestBlock = useMemo(() => evmBlocks[0], [evmBlocks]);
  const [latestTxsBlockNumber, setLatestTxsBlockNumber] = useState<number | null>(null);
  const [latestTxsBlockTimestamp, setLatestTxsBlockTimestamp] = useState<number | null>(
    null,
  );
  const initializedLatestTxsBlockNumber = useRef(false);
  useEffect(() => {
    if (latestBlock && !initializedLatestTxsBlockNumber.current) {
      setLatestTxsBlockNumber(latestBlock.number);
      setLatestTxsBlockTimestamp(latestBlock.timestamp);
      initializedLatestTxsBlockNumber.current = true;
    }
  }, [latestBlock]);
  const [txs, setTxs] = useState<TransactionResponse[]>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(true);
  useEffect(() => {
    if (latestTxsBlockNumber) {
      setIsLoadingTxs(true);
      evmProviderFromPools(network).then((provider) => {
        evmBlockWithTransactions(provider, latestTxsBlockNumber)
          .then((data) => {
            if (txs[0]?.hash === data.prefetchedTransactions[0]?.hash) {
              setIsLoadingTxs(false);
              return;
            }
            document.startViewTransition(() => {
              setTxs(data.prefetchedTransactions);
              setIsLoadingTxs(false);
            });
          })
          .catch((error) => {
            console.error('Error loading block transactions:', error);
            setIsLoadingTxs(false);
          });
      });
    } else {
      setIsLoadingTxs(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestTxsBlockNumber]);

  const handleRefreshTxs = () => {
    if (latestBlock) {
      if (latestBlock.number === latestTxsBlockNumber) return;
      setLatestTxsBlockNumber(latestBlock.number);
      setLatestTxsBlockTimestamp(latestBlock.timestamp);
    }
  };

  // * 네트워크 변경 시 초기화
  useEffect(() => {
    setTxs([]);
    setIsLoadingTxs(true);
    setLatestTxsBlockNumber(null);
    setLatestTxsBlockTimestamp(null);
    initializedLatestTxsBlockNumber.current = false;
  }, [network]);

  // ? Debug
  useEffect(() => {
    // console.log('txs', txs);
  }, [txs]);

  return (
    <div key={network}>
      <div>
        {evmBlocks.length ? (
          <EvmBlocks network={network} evmBlocks={evmBlocks} className="pl-4 @lg:pl-8" />
        ) : (
          <BlocksSkeleton />
        )}
      </div>
      <div className="flex justify-center">
        <div className="w-full space-y-5 px-4 py-8 @4xl:max-w-[896px]">
          {isLoading && (
            <div className="h-[138px] rounded-lg border px-9 pt-9.5 pb-10">
              <div className="flex w-[120px] flex-col items-end gap-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-8 w-full" />
              </div>
            </div>
          )}
          {!isLoading && <EvmInfo evmBlocks={evmBlocks} stakingApr={ethereumApr} />}
          {!isLoading && <EvmCongestion evmBlocks={evmBlocks} />}
          {!isLoading && (
            <EvmLatestTxs
              network={network}
              isLoading={isLoadingTxs}
              blockTimestamp={latestTxsBlockTimestamp ?? 0}
              txs={txs}
              onRefresh={handleRefreshTxs}
            />
          )}
        </div>
      </div>
    </div>
  );
}
