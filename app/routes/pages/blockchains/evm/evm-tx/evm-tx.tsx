import type { Block, TransactionReceipt, TransactionResponse } from 'ethers';
import { useEffect, useMemo, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { blockchainPageLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { evmTxClientLoader } from '~/client/evm.client';
import { parseTokenLogs } from '~/lib/evm/parse-tx-logs';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import { evmGetBlock } from '~/lib/nodes/ethers/ethers-blocks';
import { withEvmProviderRetry } from '~/lib/nodes/ethers/ethers-retry';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import EvmTxInfo from './components/evm-tx-info';
import EvmTxInfoSkeleton from './components/evm-tx-info-skeleton';
import EvmTxTokenTransfers from './components/evm-tx-token-transfers';
import EvmTxTransfers from './components/evm-tx-transfers';
import EvmTxTransfersSkeleton from './components/evm-tx-transfers-skeleton';

export const loader = blockchainPageLoader;

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof evmTxClientLoader>(args, evmTxClientLoader);
};
clientLoader.hydrate = true as const;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function EvmTx() {
  const {
    network,
    tx: promiseTx,
    receipt: promiseReceipt,
  } = useLoaderData<typeof clientLoader>();
  const [tx, setTx] = useState<TransactionResponse | null>(null);
  const [isLoadingTx, setIsLoadingTx] = useState(true);
  const [receipt, setReceipt] = useState<TransactionReceipt | null>(null);
  const [isLoadingReceipt, setIsLoadingReceipt] = useState(true);

  // * 데이터 로드
  useEffect(() => {
    if (promiseTx && promiseTx instanceof Promise) {
      promiseTx
        .then((data) => {
          document.startViewTransition(() => {
            setTx(data);
            setIsLoadingTx(false);
          });
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingTx(false);
        });
    }
  }, [promiseTx]);
  useEffect(() => {
    if (promiseReceipt && promiseReceipt instanceof Promise) {
      promiseReceipt
        .then((data) => {
          document.startViewTransition(() => {
            setReceipt(data);
            setIsLoadingReceipt(false);
          });
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingReceipt(false);
        });
    }
  }, [promiseReceipt]);

  const isLoading = isLoadingTx || isLoadingReceipt;

  // 블록 데이터 로드
  const [block, setBlock] = useState<Block | null>(null);
  useEffect(() => {
    if (tx && tx.blockNumber) {
      requestAnimationFrame(() => {
        setBlock(null);
        withEvmProviderRetry(network, evmGetBlock as any, [tx.blockNumber]).then(
          (data) => {
            document.startViewTransition(() => {
              setBlock(data as any);
            });
          },
        );
      });
    }
  }, [network, tx]);

  const parsedLogs = useMemo(() => {
    if (!receipt) return null;
    return parseTokenLogs(receipt);
  }, [receipt]);

  const erc20Transfers = useMemo(() => {
    if (!parsedLogs || !parsedLogs.erc20) return null;
    return parsedLogs.erc20.filter((log) => log.type === 'erc20_transfer');
  }, [parsedLogs]);

  const erc721Transfers = useMemo(() => {
    if (!parsedLogs || !parsedLogs.erc721) return null;
    return parsedLogs.erc721.filter((log) => log.type === 'erc721_transfer');
  }, [parsedLogs]);

  // ? Debug
  useEffect(() => {
    // console.log('tx', tx);
    // console.log('receipt', receipt);
    // console.log('parsedLogs', parsedLogs);
  }, [tx, receipt, parsedLogs]);

  return (
    <div className="space-y-12">
      {isLoading && <EvmTxInfoSkeleton />}
      {isLoading && <EvmTxTransfersSkeleton />}
      {!isLoading && tx && receipt && (
        <EvmTxInfo network={network} tx={tx} receipt={receipt} block={block} />
      )}
      {!isLoading && tx && <EvmTxTransfers network={network} tx={tx} />}
      {!isLoading &&
        receipt &&
        (erc20Transfers.length > 0 || erc721Transfers.length > 0) && (
          <EvmTxTokenTransfers
            network={network}
            erc20Transfers={erc20Transfers}
            erc721Transfers={erc721Transfers}
          />
        )}
    </div>
  );
}
