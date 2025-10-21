import { useEffect, useMemo, useRef, useState } from 'react';

import { estimateNextBlock } from '~/lib/bitcoin';

import type {
  ClientBitcoinBlock,
  ClientBitcoinFee,
  ClientBitcoinMempool,
  ClientEvmBlock,
  ClientEvmMempoolStatus,
} from '../../types/explorer';

interface UseExplorerBoardArgs {
  initialBitcoinBlocks: Promise<{ items: ClientBitcoinBlock[] }>;
  initialEthereumBlocks: Promise<{ items: ClientEvmBlock[] }>;
  initialBaseBlocks: Promise<{ items: ClientEvmBlock[] }>;
  initialBitcoinMempool: Promise<ClientBitcoinMempool>;
  initialBitcoinFee: Promise<ClientBitcoinFee>;
  initialEthereumMempoolStatus: Promise<ClientEvmMempoolStatus>;
}

export const useExplorerBoard = ({
  initialBitcoinBlocks,
  initialEthereumBlocks,
  initialBaseBlocks,
  initialBitcoinMempool,
  initialBitcoinFee,
  initialEthereumMempoolStatus,
}: UseExplorerBoardArgs) => {
  // * 데이터 및 초기화
  const [bitcoinBlocks, setBitcoinBlocks] = useState<ClientBitcoinBlock[]>([]);
  const [ethereumBlocks, setEthereumBlocks] = useState<ClientEvmBlock[]>([]);
  const [baseBlocks, setBaseBlocks] = useState<ClientEvmBlock[]>([]);
  const [bitcoinMempool, setBitcoinMempool] = useState<ClientBitcoinMempool | null>(null);
  const [bitcoinFee, setBitcoinFee] = useState<ClientBitcoinFee | null>(null);
  const [ethereumMempoolStatus, setEthereumMempoolStatus] =
    useState<ClientEvmMempoolStatus | null>(null);
  const initializedBitcoinBlocks = useRef(false);
  const initializedEthereumBlocks = useRef(false);
  const initializedBaseBlocks = useRef(false);
  const initializedBitcoinMempool = useRef(false);
  const initializedBitcoinFee = useRef(false);
  const initializedEthereumMempoolStatus = useRef(false);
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
      initialEthereumMempoolStatus instanceof Promise &&
      !initializedEthereumMempoolStatus.current
    ) {
      initialEthereumMempoolStatus
        .then((status) => {
          setEthereumMempoolStatus(status);
          initializedEthereumMempoolStatus.current = true;
        })
        .catch((error) => {
          console.error(error);
        });
    }
  }, [initialEthereumMempoolStatus]);

  // * 비트코인 다음 블록 크기 예상
  const estimatedNextBitcoinBlock = useMemo(() => {
    if (!bitcoinMempool || !bitcoinBlocks || !bitcoinBlocks.length) return null;
    return estimateNextBlock(bitcoinMempool, bitcoinBlocks);
  }, [bitcoinMempool, bitcoinBlocks]);

  return {
    bitcoinBlocks,
    ethereumBlocks,
    baseBlocks,
    bitcoinMempool,
    bitcoinFee,
    ethereumMempoolStatus,
    loadingBitcoinBlocks: !initializedBitcoinBlocks.current,
    loadingEthereumBlocks: !initializedEthereumBlocks.current,
    loadingBaseBlocks: !initializedBaseBlocks.current,
    loadingBitcoinMempool: !initializedBitcoinMempool.current,
    loadingBitcoinFee: !initializedBitcoinFee.current,
    loadingEthereumMempoolStatus: !initializedEthereumMempoolStatus.current,
    estimatedNextBitcoinBlock,
  };
};
