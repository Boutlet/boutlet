import { useEffect, useLayoutEffect } from 'react';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { explorerPageLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { Network } from '~/common/network';
import useQueries from '~/hooks/use-queries';
import { useRecentSearches } from '~/hooks/use-recent-search';
import { mergeMeta } from '~/lib/meta';
import { scrollToInstantNoRaf } from '~/lib/scroll';
import { shouldRevalidateBySearchParams } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import BitcoinSection from './components/bitcoin-section';
import EvmSection from './components/evm-section';
import ExplorerSearch from './components/explorer-search';
import SearchResults from './components/search-results';
import { useExplorerBoard } from './hooks/use-explorer-board';

export const loader = explorerPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['post']);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function ExplorerPage() {
  const {
    bitcoinBlocks: initialBitcoinBlocks,
    ethereumBlocks: initialEthereumBlocks,
    baseBlocks: initialBaseBlocks,
    giwaBlocks: initialGiwaBlocks,
    bitcoinMempool: initialBitcoinMempool,
    bitcoinFee: initialBitcoinFee,
    bitcoinHashrates: promiseBitcoinHashrates,
    bitcoinDifficulty: promiseBitcoinDifficulty,
    ethereumApr: promiseEthereumApr,
  } = useLoaderData<typeof loader>();

  // 이전 페이지의 root scrollTop을 인계받지 않도록 첫 paint 전에 초기화한다.
  useLayoutEffect(() => {
    const rootEl = useRootScrollStore.getState().getRootEl();
    if (rootEl) scrollToInstantNoRaf(rootEl, 0);
  }, []);

  const {
    bitcoinBlocks,
    ethereumBlocks,
    baseBlocks: _baseBlocks,
    giwaBlocks,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
    bitcoinMempool,
    estimatedNextBitcoinBlock,
    ethereumApr,
  } = useExplorerBoard({
    initialBitcoinBlocks,
    initialEthereumBlocks,
    initialBaseBlocks,
    initialGiwaBlocks,
    initialBitcoinMempool,
    initialBitcoinFee,
    promiseBitcoinHashrates,
    promiseBitcoinDifficulty,
    promiseEthereumApr,
  });

  const [queries, setQueries] = useQueries<{ keyword?: string }>();

  const handleSubmitSearch = (keyword?: string) => {
    if (keyword.length > 500) keyword = keyword.slice(0, 500);
    if (keyword.trim()) {
      setQueries((params) => {
        params.set('keyword', keyword);
        return params;
      });
    } else {
      setQueries((params) => {
        params.delete('keyword');
        return params;
      });
    }
  };

  const searches = useRecentSearches({
    scope: 'blockchains/explorer',
    maxItems: 24,
    normalizer: (s) => s.trim(),
  });

  // ? Debug
  useEffect(() => {
    // console.log('ethereumBlocks', ethereumBlocks);
  }, [ethereumBlocks]);

  return (
    <div className="relative pb-30">
      <div className="flex w-full items-center justify-center px-4 pt-10 md:pt-12 @lg:px-6">
        <div className="w-full max-w-175">
          <ExplorerSearch searches={searches} onSubmit={handleSubmitSearch} />
        </div>
      </div>
      {!queries.keyword ? (
        <div className="@container mt-10 px-4 md:mt-14">
          <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-2 @7xl:grid-cols-3">
            <BitcoinSection
              isLoading={
                !bitcoinBlocks.length ||
                !bitcoinFee ||
                !bitcoinHashrates ||
                !bitcoinDifficulty ||
                !bitcoinMempool
              }
              bitcoinBlocks={bitcoinBlocks}
              bitcoinFee={bitcoinFee}
              bitcoinHashrates={bitcoinHashrates}
              bitcoinDifficulty={bitcoinDifficulty}
              bitcoinMempool={bitcoinMempool}
              estimatedNextBitcoinBlock={estimatedNextBitcoinBlock}
            />
            <EvmSection
              isLoading={!ethereumBlocks.length}
              network={Network.ETHEREUM}
              evmBlocks={ethereumBlocks}
              stakingApr={ethereumApr}
            />
            {/* <EvmSection
              isLoading={!baseBlocks.length}
              network={Network.BASE}
              evmBlocks={baseBlocks}
            /> */}
            <EvmSection
              isLoading={!giwaBlocks.length}
              network={Network.GIWA_SEPOLIA}
              evmBlocks={giwaBlocks}
            />
          </div>
        </div>
      ) : (
        <div className="mt-6 flex w-full items-center justify-center px-4 md:mt-8 @lg:px-6">
          <div className="w-full max-w-175">
            <SearchResults searches={searches} />
          </div>
        </div>
      )}
    </div>
  );
}
