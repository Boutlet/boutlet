import { useEffect } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, useLoaderData } from 'react-router';

import { explorerLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { Network } from '~/common/network';
import { mergeMeta } from '~/lib/meta';

import BitcoinSection from './components/bitcoin-section';
import EvmSection from './components/evm-section';
import ExplorerSearch from './components/explorer-search';
import { useExplorerBoard } from './hooks/use-explorer-board';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(explorerLoader, args);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function ExplorerPage() {
  const {
    bitcoinBlocks: initialBitcoinBlocks,
    ethereumBlocks: initialEthereumBlocks,
    baseBlocks: initialBaseBlocks,
    bitcoinMempool: initialBitcoinMempool,
    bitcoinFee: initialBitcoinFee,
    bitcoinHashrates: promiseBitcoinHashrates,
    bitcoinDifficulty: promiseBitcoinDifficulty,
    ethereumApr: promiseEthereumApr,
  } = useLoaderData<typeof loader>();

  const {
    bitcoinBlocks,
    ethereumBlocks,
    baseBlocks,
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
    initialBitcoinMempool,
    initialBitcoinFee,
    promiseBitcoinHashrates,
    promiseBitcoinDifficulty,
    promiseEthereumApr,
  });

  // ? Debug
  useEffect(() => {
    // console.log('ethereumBlocks', ethereumBlocks);
  }, [ethereumBlocks]);

  return (
    <div className="relative pb-30">
      <div className="flex w-full items-center justify-center px-4 py-10 md:pt-12 md:pb-17 @lg:px-6">
        <div className="w-full max-w-[700px]">
          <ExplorerSearch />
        </div>
      </div>
      <div className="@container px-4">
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
          <EvmSection
            isLoading={!baseBlocks.length}
            network={Network.BASE}
            evmBlocks={baseBlocks}
          />
        </div>
      </div>
    </div>
  );
}
