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
  ClientEthereumApr,
  ClientEvmBlock,
} from '../../types/explorer';

interface UseExplorerBoardArgs {
  initialBitcoinBlocks: Promise<{ items: ClientBitcoinBlock[] }>;
  initialEthereumBlocks: Promise<{ items: ClientEvmBlock[] }>;
  initialBaseBlocks: Promise<{ items: ClientEvmBlock[] }>;
  initialGiwaBlocks: Promise<{ items: ClientEvmBlock[] }>;
  initialBitcoinMempool: Promise<ClientBitcoinMempool>;
  initialBitcoinFee: Promise<ClientBitcoinFee>;
  promiseBitcoinHashrates: Promise<ClientBitcoinHashrates>;
  promiseBitcoinDifficulty: Promise<ClientBitcoinDifficulty>;
  promiseEthereumApr: Promise<ClientEthereumApr>;
}

export const useExplorerBoard = ({
  initialBitcoinBlocks,
  initialEthereumBlocks,
  initialBaseBlocks,
  initialGiwaBlocks,
  initialBitcoinMempool,
  initialBitcoinFee,
  promiseBitcoinHashrates,
  promiseBitcoinDifficulty,
  promiseEthereumApr,
}: UseExplorerBoardArgs) => {
  // * 데이터 및 초기화
  const [bitcoinBlocks, setBitcoinBlocks] = useState<ClientBitcoinBlock[]>([]);
  const [ethereumBlocks, setEthereumBlocks] = useState<ClientEvmBlock[]>([]);
  const [baseBlocks, setBaseBlocks] = useState<ClientEvmBlock[]>([]);
  const [giwaBlocks, setGiwaBlocks] = useState<ClientEvmBlock[]>([]);
  const [bitcoinMempool, setBitcoinMempool] = useState<ClientBitcoinMempool | null>(null);
  const [bitcoinFee, setBitcoinFee] = useState<ClientBitcoinFee | null>(null);
  const [bitcoinHashrates, setBitcoinHashrates] = useState<ClientBitcoinHashrates | null>(
    null,
  );
  const [bitcoinDifficulty, setBitcoinDifficulty] =
    useState<ClientBitcoinDifficulty | null>(null);
  const [ethereumApr, setEthereumApr] = useState<ClientEthereumApr | null>(null);
  const initializedBitcoinBlocks = useRef(false);
  const initializedEthereumBlocks = useRef(false);
  const initializedBaseBlocks = useRef(false);
  const initializedGiwaBlocks = useRef(false);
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
    if (initialEthereumBlocks instanceof Promise && !initializedEthereumBlocks.current) {
      initialEthereumBlocks
        .then(({ items }) => {
          if (!items) return;
          document.startViewTransition(() => {
            setEthereumBlocks(items.filter((block) => !!block && block.number));
          });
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
          document.startViewTransition(() => {
            setBaseBlocks(items.filter((block) => !!block && block.number));
          });
          initializedBaseBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialBaseBlocks]);
  useEffect(() => {
    if (initialGiwaBlocks instanceof Promise && !initializedGiwaBlocks.current) {
      initialGiwaBlocks
        .then(({ items }) => {
          if (!items) return;
          document.startViewTransition(() => {
            setGiwaBlocks(items.filter((block) => !!block && block.number));
          });
          initializedGiwaBlocks.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialGiwaBlocks]);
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
  useEffect(() => {
    if (promiseEthereumApr instanceof Promise) {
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
        case 'bitcoin-latest-blocks':
          setBitcoinBlocks(data.data.items.filter((block) => !!block && block.height));
          break;
        case 'ethereum-latest-blocks':
          setEthereumBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        case 'base-latest-blocks':
          setBaseBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        case 'giwa-sepolia-latest-blocks':
          setGiwaBlocks(data.data.items.filter((block) => !!block && block.number));
          break;
        default:
          break;
      }
    },
    [],
  );
  useSSE<SseHubData<{ items: any[]; ts: number }>>('/blockchain/blocks', sseCallback);

  // * 비트코인 다음 블록 크기 예상
  const estimatedNextBitcoinBlock = useMemo(() => {
    if (!bitcoinMempool || !bitcoinBlocks || !bitcoinBlocks.length) return null;
    return estimateNextBlock(bitcoinMempool, bitcoinBlocks);
  }, [bitcoinMempool, bitcoinBlocks]);

  return {
    bitcoinBlocks,
    ethereumBlocks,
    baseBlocks,
    giwaBlocks,
    bitcoinMempool,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
    ethereumApr,
    estimatedNextBitcoinBlock,
  };
};
