import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { SseHubData } from '~/common/types';
import { useSSE } from '~/hooks/use-sse';
import { estimateNextBlock } from '~/lib/bitcoin/bitcoin';

import type {
  ClientBitcoinBlock,
  ClientBitcoinDifficulty,
  ClientBitcoinFee,
  ClientBitcoinHashrates,
  ClientBitcoinMempool,
} from '../../../types/explorer';

interface UseExplorerBoardArgs {
  initialBitcoinBlocks: Promise<{ items: ClientBitcoinBlock[] }>;
  initialBitcoinMempool: Promise<ClientBitcoinMempool>;
  initialBitcoinFee: Promise<ClientBitcoinFee>;
  promiseBitcoinHashrates: Promise<ClientBitcoinHashrates>;
  promiseBitcoinDifficulty: Promise<ClientBitcoinDifficulty>;
}

export const useBitcoinBoard = ({
  initialBitcoinBlocks,
  initialBitcoinMempool,
  initialBitcoinFee,
  promiseBitcoinHashrates,
  promiseBitcoinDifficulty,
}: UseExplorerBoardArgs) => {
  // * 데이터 및 초기화
  const [bitcoinBlocks, setBitcoinBlocks] = useState<ClientBitcoinBlock[]>([]);
  const [bitcoinMempool, setBitcoinMempool] = useState<ClientBitcoinMempool | null>(null);
  const [bitcoinFee, setBitcoinFee] = useState<ClientBitcoinFee | null>(null);
  const [bitcoinHashrates, setBitcoinHashrates] = useState<ClientBitcoinHashrates | null>(
    null,
  );
  const [bitcoinDifficulty, setBitcoinDifficulty] =
    useState<ClientBitcoinDifficulty | null>(null);
  const initializedBitcoinBlocks = useRef(false);
  const initializedBitcoinMempool = useRef(false);
  const initializedBitcoinFee = useRef(false);
  const initializedBitcoinHashrates = useRef(false);
  useEffect(() => {
    if (initialBitcoinBlocks instanceof Promise && !initializedBitcoinBlocks.current) {
      initialBitcoinBlocks
        .then(({ items }) => {
          if (!items) return;
          document.startViewTransition(() => {
            setBitcoinBlocks(items.filter((block) => !!block && block.height));
          });
          initializedBitcoinBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBitcoinBlocks]);
  useEffect(() => {
    if (initialBitcoinMempool instanceof Promise && !initializedBitcoinMempool.current) {
      initialBitcoinMempool
        .then((mempool) => {
          setBitcoinMempool(mempool);
          initializedBitcoinMempool.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBitcoinMempool]);
  useEffect(() => {
    if (initialBitcoinFee instanceof Promise && !initializedBitcoinFee.current) {
      initialBitcoinFee
        .then((fee) => {
          setBitcoinFee(fee);
          initializedBitcoinFee.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBitcoinFee]);
  useEffect(() => {
    if (
      promiseBitcoinHashrates instanceof Promise &&
      !initializedBitcoinHashrates.current
    ) {
      promiseBitcoinHashrates
        .then((hashrates) => {
          setBitcoinHashrates(hashrates);
          initializedBitcoinHashrates.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [promiseBitcoinHashrates]);
  useEffect(() => {
    if (promiseBitcoinDifficulty instanceof Promise) {
      promiseBitcoinDifficulty
        .then((difficulty) => {
          setBitcoinDifficulty(difficulty);
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [promiseBitcoinDifficulty]);

  // * SSE 연결
  const sseCallback = useCallback(
    ({ data }: { data: SseHubData<{ items: any[]; ts: number }> }) => {
      switch (data.topic) {
        case 'bitcoin-latest-blocks':
          setBitcoinBlocks(data.data.items.filter((block) => !!block && block.height));
          break;
        default:
          break;
      }
    },
    [],
  );
  useSSE<SseHubData<{ items: any[]; ts: number }>>(
    '/blockchain/blocks?network=bitcoin',
    sseCallback,
  );

  // * 비트코인 다음 블록 크기 예상
  const estimatedNextBitcoinBlock = useMemo(() => {
    if (!bitcoinMempool || !bitcoinBlocks || !bitcoinBlocks.length) return null;
    return estimateNextBlock(bitcoinMempool, bitcoinBlocks);
  }, [bitcoinMempool, bitcoinBlocks]);

  return {
    bitcoinBlocks,
    bitcoinMempool,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
    estimatedNextBitcoinBlock,
  };
};
