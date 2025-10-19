import { useEffect, useRef, useState } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, useLoaderData } from 'react-router';

import { explorerLoader } from '~/.server/controllers/onchain.controller';
import { control } from '~/.server/lib/utils';
import { Network } from '~/common/network';
import { mergeMeta } from '~/lib/meta';

import type { ClientBitcoinBlock } from '../types/explorer';
import BitcoinSection from './components/bitcoin-section';
import EvmSection from './components/evm-section';
import ExplorerSearch from './components/explorer-search';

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
  } = useLoaderData<typeof loader>();
  const [bitcoinBlocks, setBitcoinBlocks] = useState<ClientBitcoinBlock[]>([]);
  const [ethereumBlocks, setEthereumBlocks] = useState([]);
  const [baseBlocks, setBaseBlocks] = useState([]);
  const initializedBitcoinBlocks = useRef(false);
  const initializedEthereumBlocks = useRef(false);
  const initializedBaseBlocks = useRef(false);
  useEffect(() => {
    if (initialBitcoinBlocks instanceof Promise && !initializedBitcoinBlocks.current) {
      initialBitcoinBlocks
        .then(({ items }) => {
          if (!items) return;
          setBitcoinBlocks(items);
          initializedBitcoinBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBitcoinBlocks]);
  useEffect(() => {
    if (initialEthereumBlocks instanceof Promise && !initializedEthereumBlocks.current) {
      initialEthereumBlocks
        .then(({ items }) => {
          if (!items) return;
          setEthereumBlocks(items);
          initializedEthereumBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialEthereumBlocks]);
  useEffect(() => {
    if (initialBaseBlocks instanceof Promise && !initializedBaseBlocks.current) {
      initialBaseBlocks
        .then(({ items }) => {
          if (!items) return;
          setBaseBlocks(items);
          initializedBaseBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBaseBlocks]);

  // ? Debug
  useEffect(() => {
    console.log('Bitcoin Blocks:', bitcoinBlocks);
    console.log('Ethereum Blocks:', ethereumBlocks);
    console.log('Base Blocks:', baseBlocks);
  }, [bitcoinBlocks, ethereumBlocks, baseBlocks]);

  return (
    <div className="relative pb-8">
      <div className="flex w-full items-center justify-center px-6 py-10">
        <div className="w-full max-w-[700px]">
          <ExplorerSearch />
        </div>
      </div>
      <div className="@container px-4">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-2 @6xl:grid-cols-3 @12xl:grid-cols-4">
          <BitcoinSection bitcoinBlocks={bitcoinBlocks} />
          <EvmSection network={Network.ETHEREUM} evmBlocks={ethereumBlocks} />
          <EvmSection network={Network.BASE} evmBlocks={baseBlocks} />
        </div>
      </div>
    </div>
  );
}
