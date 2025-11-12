import type { Block, TransactionResponse } from 'ethers';
import { useMemo } from 'react';

import { Network } from '~/common/network';
import { detectBitcoinAddress } from '~/lib/bitcoin/bitcoin';
import type { BitcoinOnchainSearchResult } from '~/lib/bitcoin/bitcoin-search';
import type { SearchEvmResult } from '~/lib/evm/evm-search';

export interface BlockResult {
  network: Network;
  linkText: string;
  heightOrNumber: number;
  hash: string;
  timestamp: number;
  txCount: number;
}

export interface TxResult {
  network: Network;
  linkText: string;
  idOrHash: string;
  timestamp?: number;
  from: string[];
  to: string[];
  value: string;
}

export interface AddressResult {
  network: Network;
  linkText: string;
  address: string;
  type: string;
}

interface Args {
  bitcoinResults?: BitcoinOnchainSearchResult;
  ethereumResults?: SearchEvmResult;
  baseResults?: SearchEvmResult;
}

export default function useExplorerSearchParser({
  bitcoinResults,
  ethereumResults,
  baseResults,
}: Args) {
  const results = useMemo(() => {
    const blocks: BlockResult[] = [];
    const txs: TxResult[] = [];
    const addresses: AddressResult[] = [];

    // Bitcoin 결과 파싱
    if (bitcoinResults) {
      if (
        (bitcoinResults.type === 'height' || bitcoinResults.type === 'block') &&
        bitcoinResults.block
      ) {
        blocks.push({
          network: Network.BITCOIN,
          linkText:
            bitcoinResults.type === 'height'
              ? `#${bitcoinResults.block.height}`
              : bitcoinResults.block.id,
          heightOrNumber: bitcoinResults.block.height,
          hash: bitcoinResults.block.id,
          timestamp: bitcoinResults.block.timestamp,
          txCount: bitcoinResults.block.tx_count,
        });
      }
      if (bitcoinResults.type === 'tx' && bitcoinResults.tx) {
        txs.push({
          network: Network.BITCOIN,
          linkText: bitcoinResults.tx.txid,
          idOrHash: bitcoinResults.tx.txid,
          timestamp: bitcoinResults.tx.status.block_time,
          from: bitcoinResults.tx.vin.map(
            (input) => input.prevout?.scriptpubkey_address ?? 'coinbase',
          ),
          to: bitcoinResults.tx.vout.map((output) => output.scriptpubkey_address),
          value: bitcoinResults.tx.vout
            .reduce((sum, output) => sum + output.value, 0)
            .toString(),
        });
      }
      if (bitcoinResults.type === 'address' && bitcoinResults.address) {
        addresses.push({
          network: Network.BITCOIN,
          linkText: bitcoinResults.address.address,
          address: bitcoinResults.address.address,
          type: detectBitcoinAddress(bitcoinResults.address.address).type,
        });
      }
    }

    // EVM 결과 파싱
    if (ethereumResults) {
      const evmParsed = parseEvmResults(ethereumResults, Network.ETHEREUM);
      if (evmParsed) {
        blocks.push(...evmParsed.blocks);
        txs.push(...evmParsed.txs);
        addresses.push(...evmParsed.addresses);
      }
    }

    if (baseResults) {
      const evmParsed = parseEvmResults(baseResults, Network.BASE);
      if (evmParsed) {
        blocks.push(...evmParsed.blocks);
        txs.push(...evmParsed.txs);
        addresses.push(...evmParsed.addresses);
      }
    }

    if (!blocks.length && !txs.length && !addresses.length) {
      return null;
    }
    return {
      blocks,
      txs,
      addresses,
    };
  }, [bitcoinResults, ethereumResults, baseResults]);

  return results;
}

const parseEvmResults = (evmResults: SearchEvmResult, network: Network) => {
  const blocks: BlockResult[] = [];
  const txs: TxResult[] = [];
  const addresses: AddressResult[] = [];

  if (evmResults.type === 'unknown') {
    return null;
  }

  if (
    (evmResults.type === 'block-number' || evmResults.type === 'block-hash') &&
    evmResults.data
  ) {
    const data = evmResults.data as Block;
    blocks.push({
      network,
      linkText: evmResults.type === 'block-number' ? `#${data.number}` : data.hash,
      heightOrNumber: data.number,
      hash: data.hash,
      timestamp: data.timestamp,
      txCount: data.transactions.length,
    });
  }

  if (evmResults.type === 'transaction' && evmResults.data) {
    const data = evmResults.data as TransactionResponse;
    txs.push({
      network,
      linkText: data.hash,
      idOrHash: data.hash,
      from: [data.from],
      to: data.to ? [data.to] : [],
      value: data.value.toString(),
    });
  }

  if (evmResults.type === 'address' || evmResults.type === 'contract') {
    const data = evmResults.data as string;
    addresses.push({
      network,
      linkText: data,
      address: data,
      type: evmResults.type,
    });
  }

  return { blocks, txs, addresses };
};
