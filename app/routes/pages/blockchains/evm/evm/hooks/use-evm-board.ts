import { useCallback, useEffect, useRef, useState } from 'react';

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
  const initializedEvmBlocks = useRef(false);
  useEffect(() => {
    if (initialEvmBlocks instanceof Promise && !initializedEvmBlocks.current) {
      initialEvmBlocks
        .then(({ items }) => {
          if (!items) return;
          document.startViewTransition(() => {
            setEvmBlocks(items.filter((block) => !!block && block.number));
          });
          initializedEvmBlocks.current = true;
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
        case 'base-latest-blocks':
          setEvmBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        default:
          break;
      }
    },
    [],
  );
  useSSE<SseHubData<{ items: any[]; ts: number }>>(
    `/blockchain/blocks?network=${network}`,
    sseCallback,
  );

  return {
    evmBlocks,
    ethereumApr,
  };
};
