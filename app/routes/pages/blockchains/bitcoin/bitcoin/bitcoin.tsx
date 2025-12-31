import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect, useMemo, useState } from 'react';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { bitcoinLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { Skeleton } from '~/components/ui/skeleton';
import { mergeMeta } from '~/lib/meta';
import { bitcoinBlockTxs } from '~/lib/nodes/mempool/mempool-blocks';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinBlocks from '../../explorer/components/bitcoin/bitcoin-blocks';
import BlocksSkeleton from '../../explorer/components/blocks-skeleton';
import BitcoinCongestion from './components/bitcoin-congestion';
import BitcoinInfo from './components/bitcoin-info';
import BitcoinLatestTxs from './components/bitcoin-latest-txs';
import { useBitcoinBoard } from './hooks/use-bitcoin-board';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(bitcoinLoader, args);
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

export default function BitcoinPage() {
  const {
    bitcoinBlocks: initialBitcoinBlocks,
    bitcoinMempool: initialBitcoinMempool,
    bitcoinFee: initialBitcoinFee,
    bitcoinHashrates: promiseBitcoinHashrates,
    bitcoinDifficulty: promiseBitcoinDifficulty,
  } = useLoaderData<typeof loader>();

  const {
    bitcoinBlocks,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
    bitcoinMempool,
    estimatedNextBitcoinBlock,
  } = useBitcoinBoard({
    initialBitcoinBlocks,
    initialBitcoinMempool,
    initialBitcoinFee,
    promiseBitcoinHashrates,
    promiseBitcoinDifficulty,
  });

  const isLoading = !bitcoinBlocks.length || !bitcoinHashrates || !bitcoinDifficulty;

  const latestBlock = useMemo(() => bitcoinBlocks[0], [bitcoinBlocks]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(true);
  useEffect(() => {
    if (latestBlock && latestBlock.tx_count) {
      setIsLoadingTxs(true);
      bitcoinBlockTxs(latestBlock.id)
        .then((data) => {
          if (txs[0]?.txid === data[0]?.txid) {
            setIsLoadingTxs(false);
            return;
          }
          document.startViewTransition(() => {
            setTxs(data);
            setIsLoadingTxs(false);
          });
        })
        .catch((error) => {
          console.error('Error loading block transactions:', error);
          setIsLoadingTxs(false);
        });
    } else {
      setIsLoadingTxs(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestBlock]);

  // ? Debug
  useEffect(() => {
    // console.log('bitcoinBlocks', bitcoinBlocks);
  }, [bitcoinBlocks]);

  return (
    <div>
      <div>
        {bitcoinBlocks.length ? (
          <BitcoinBlocks
            bitcoinBlocks={bitcoinBlocks}
            estimatedNextBitcoinBlock={estimatedNextBitcoinBlock}
            className="pl-4 @lg:pl-8"
          />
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
          {!isLoading && (
            <BitcoinInfo
              bitcoinBlocks={bitcoinBlocks}
              bitcoinHashrates={bitcoinHashrates}
              bitcoinDifficulty={bitcoinDifficulty}
            />
          )}
          {!isLoading && (
            <BitcoinCongestion
              bitcoinBlocks={bitcoinBlocks}
              bitcoinFee={bitcoinFee}
              bitcoinMempool={bitcoinMempool}
            />
          )}
          {!isLoading && (
            <BitcoinLatestTxs
              isLoading={isLoadingTxs}
              latestBlock={latestBlock}
              txs={txs}
            />
          )}
        </div>
      </div>
    </div>
  );
}
