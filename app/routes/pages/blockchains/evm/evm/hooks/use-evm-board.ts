import { useCallback, useEffect, useState } from 'react';

import type { Network } from '~/common/network';
import type { SseHubData } from '~/common/types';
import { useSSE } from '~/hooks/use-sse';

import type { ClientEthereumApr, ClientEvmBlock } from '../../../types/explorer';

interface UseEvmBoardArgs {
  network: Network;
  initialEvmBlocks: Promise<{ items: ClientEvmBlock[] }>;
  promiseEthereumApr?: Promise<ClientEthereumApr>;
}

export const useEvmBoard = ({
  network,
  initialEvmBlocks,
  promiseEthereumApr,
}: UseEvmBoardArgs) => {
  // * 데이터 및 초기화
  const [evmBlocks, setEvmBlocks] = useState<ClientEvmBlock[]>([]);
  const [ethereumApr, setEthereumApr] = useState<ClientEthereumApr | null>(null);
  useEffect(() => {
    if (initialEvmBlocks instanceof Promise) {
      initialEvmBlocks
        .then(({ items }) => {
          if (!items) return;
          document.startViewTransition(() => {
            setEvmBlocks(items.filter((block) => !!block && block.number));
          });
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialEvmBlocks]);
  useEffect(() => {
    if (promiseEthereumApr && promiseEthereumApr instanceof Promise) {
      promiseEthereumApr
        .then((apr) => {
          setEthereumApr(apr);
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [promiseEthereumApr]);

  // * SSE 연결
  const sseCallback = useCallback(
    ({ data }: { data: SseHubData<{ items: any[]; ts: number }> }) => {
      switch (data.topic) {
        case 'ethereum-latest-blocks':
          if (network !== 'ethereum') return;
          setEvmBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        case 'base-latest-blocks':
          if (network !== 'base') return;
          setEvmBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        case 'giwa-sepolia-latest-blocks':
          if (network !== 'giwa-sepolia') return;
          setEvmBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        default:
          break;
      }
    },
    [network],
  );
  useSSE<SseHubData<{ items: any[]; ts: number }>>(
    `/blockchain/blocks?network=${network}`,
    sseCallback,
  );

  // * 네트워크 변경 시 초기화
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEvmBlocks([]);
    setEthereumApr(null);
  }, [network]);

  return {
    evmBlocks,
    ethereumApr,
  };
};
