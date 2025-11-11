import { Block } from 'ethers';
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
import { evmBlockClientLoader } from '~/client/evm.client';
import { Skeleton } from '~/components/ui/skeleton';
import useQueries from '~/hooks/use-queries';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import EvmTransactionSkeleton from '../components/evm-transaction-skeleton';
import EvmTransactionsInfo from '../components/evm-transactions-info';
import EvmTransactionsInfoHeader from '../components/evm-transactions-info-header';
import EvmBlockInfo from './components/evm-block-info';
import EvmBlockInfoSkeleton from './components/evm-block-info-skeleton';

const TXS_PAGE_SIZE = 25;

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof evmBlockClientLoader>(
    args,
    evmBlockClientLoader,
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

export default function EvmBlockPage() {
  const { network, block: promiseBlock } = useLoaderData<typeof clientLoader>();
  const [block, setBlock] = useState<Block | null>(null);
  const [isLoadingBlock, setIsLoadingBlock] = useState(true);
  const [queries, setQueries] = useQueries<{ page?: string }>();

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
          console.error(error);
          setIsLoadingBlock(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseBlock]);

  // * 페이지네이션
  const currentPage = useMemo(() => {
    return queries.page ? parseInt(queries.page) : 1;
  }, [queries.page]);
  const totalPages = useMemo(() => {
    return block ? Math.ceil(block.prefetchedTransactions.length / TXS_PAGE_SIZE) : 1;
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
  const txsPerPage = useMemo(() => {
    if (!block) return [];
    const start = (currentPage - 1) * TXS_PAGE_SIZE;
    return block.prefetchedTransactions.slice(start, start + TXS_PAGE_SIZE);
  }, [block, currentPage]);
  const handlePageChange = (page: number) => {
    setQueries((params) => {
      params.set('page', page.toString());
      return params;
    });
  };

  // ? Debug
  useEffect(() => {
    // console.log('block', block);
  }, [block]);

  return (
    <div className="space-y-12">
      {isLoadingBlock && <EvmBlockInfoSkeleton />}
      {!isLoadingBlock && block && <EvmBlockInfo block={block} />}
      <div className="space-y-5">
        {isLoadingBlock && <Skeleton className="h-8 w-1/4" />}
        {!isLoadingBlock && block && (
          <EvmTransactionsInfoHeader
            txCount={block.prefetchedTransactions.length}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
        {isLoadingBlock &&
          Array.from({ length: TXS_PAGE_SIZE }).map((_, i) => (
            <EvmTransactionSkeleton key={i} />
          ))}
        {!isLoadingBlock && block && (
          <EvmTransactionsInfo
            network={network}
            block={block}
            txs={txsPerPage}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </div>
    </div>
  );
}
