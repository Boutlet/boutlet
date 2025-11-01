import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  useLoaderData,
} from 'react-router';

import { blockchainLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { bitcoinBlockClientLoader } from '~/client/bitcoin.client';
import useQueries from '~/hooks/use-queries';
import { hydrateData } from '~/lib/hydrate';
import { bitcoinBlockTxs } from '~/lib/nodes/mempool/mempool-blocks';

import BitcoinBlockInfo from './components/bitcoin-block-info';
import BitcoinTransactionsInfo from './components/bitcoin-transactions-info';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof bitcoinBlockClientLoader>(
    args,
    bitcoinBlockClientLoader,
  );
};
clientLoader.hydrate = true as const;

export default function BitcoinBlockPage() {
  const { block: promiseBlock } = useLoaderData<typeof clientLoader>();
  const [block, setBlock] = useState<Block | null>(null);
  const [isLoadingBlock, setIsLoadingBlock] = useState(true);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(true);
  const [startIndex, setStartIndex] = useState<number | null>(null);
  const [queries] = useQueries<{ page?: string }>();

  useEffect(() => {
    if (queries.page) {
      const page = parseInt(queries.page);
      if (!isNaN(page) && page > 0) {
        setStartIndex((page - 1) * 25);
      } else {
        setStartIndex(0);
      }
    }
  }, [queries.page]);

  useEffect(() => {
    if (promiseBlock && promiseBlock instanceof Promise && isLoadingBlock) {
      promiseBlock
        .then((data) => {
          setBlock(data);
          setIsLoadingBlock(false);
        })
        .catch((error) => {
          console.error('Error loading block:', error);
          setIsLoadingBlock(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseBlock]);
  useEffect(() => {
    if (block && block.tx_count && startIndex !== null) {
      bitcoinBlockTxs(block.id, startIndex)
        .then((data) => {
          setTxs(data);
          setIsLoadingTxs(false);
        })
        .catch((error) => {
          console.error('Error loading block transactions:', error);
          setIsLoadingTxs(false);
        });
    } else {
      setIsLoadingTxs(false);
    }
  }, [block, startIndex]);

  // ? Debug
  useEffect(() => {
    // console.log('block', block);
    // console.log('txs', txs);
  }, [block, txs]);

  return (
    <div className="space-y-12">
      {isLoadingBlock && <p>Loading block...</p>}
      {!isLoadingBlock && block && <BitcoinBlockInfo block={block} />}
      {isLoadingTxs && !isLoadingBlock && <p>Loading transactions...</p>}
      {!isLoadingTxs && !isLoadingBlock && block && (
        <BitcoinTransactionsInfo txCount={block.tx_count} txs={txs} />
      )}
      {!isLoadingBlock && !block && <p>Block not found.</p>}
    </div>
  );
}
