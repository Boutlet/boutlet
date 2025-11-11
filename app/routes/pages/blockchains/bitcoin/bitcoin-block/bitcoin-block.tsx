import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect, useMemo, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { blockchainLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { bitcoinBlockClientLoader } from '~/client/bitcoin.client';
import { Skeleton } from '~/components/ui/skeleton';
import useQueries from '~/hooks/use-queries';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { bitcoinBlockTxs } from '~/lib/nodes/mempool/mempool-blocks';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinBlockInfo from './components/bitcoin-block-info';
import BitcoinBlockInfoSkeleton from './components/bitcoin-block-info-skeleton';
import BitcoinTransactionSkeleton from './components/bitcoin-transaction-skeleton';
import BitcoinTransactionsInfo from './components/bitcoin-transactions-info';
import BitcoinTransactionsInfoHeader from './components/bitcoin-transactions-info-header';

const TXS_PAGE_SIZE = 25;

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

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function BitcoinBlockPage() {
  const { t, block: promiseBlock } = useLoaderData<typeof clientLoader>();
  const [block, setBlock] = useState<Block | null>(null);
  const [isLoadingBlock, setIsLoadingBlock] = useState(true);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(true);
  const [startIndex, setStartIndex] = useState<number | null>(null);
  const [queries, setQueries] = useQueries<{ page?: string }>();

  // * 페이지네이션
  const currentPage = useMemo(() => {
    return queries.page ? parseInt(queries.page) : 1;
  }, [queries.page]);
  const totalPages = useMemo(() => {
    return block ? Math.ceil(block.tx_count / TXS_PAGE_SIZE) : 1;
  }, [block]);
  useEffect(() => {
    if (!queries.page) {
      setQueries((params) => {
        params.set('page', '1');
        return params;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
  const handlePageChange = (page: number) => {
    setQueries((params) => {
      params.set('page', page.toString());
      return params;
    });
  };

  // * 데이터 로드
  useEffect(() => {
    if (promiseBlock && promiseBlock instanceof Promise) {
      promiseBlock
        .then((data) => {
          document.startViewTransition(() => {
            setBlock(data);
            setIsLoadingBlock(false);
          });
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
      setIsLoadingTxs(true);
      bitcoinBlockTxs(block.id, startIndex)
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
  }, [block, startIndex]);

  // ? Debug
  useEffect(() => {
    // console.log('block', block);
    // console.log('txs', txs);
  }, [block, txs]);

  return (
    <div className="space-y-12">
      {isLoadingBlock && <BitcoinBlockInfoSkeleton />}
      {!isLoadingBlock && block && <BitcoinBlockInfo block={block} />}
      <div className="space-y-5">
        {isLoadingBlock && <Skeleton className="h-8 w-1/4" />}
        {!isLoadingBlock && block && (
          <BitcoinTransactionsInfoHeader
            txCount={block.tx_count}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
        {(isLoadingBlock || isLoadingTxs) &&
          Array.from({ length: TXS_PAGE_SIZE }).map((_, i) => (
            <BitcoinTransactionSkeleton key={i} />
          ))}
        {!isLoadingTxs && !isLoadingBlock && block && (
          <BitcoinTransactionsInfo
            txs={txs}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </div>
      {!isLoadingBlock && !block && (
        <div className="flex h-[150px] w-full items-center justify-center">
          <p className="text-sm text-foreground/70">{t.errors.blockNotFound}</p>
        </div>
      )}
    </div>
  );
}
