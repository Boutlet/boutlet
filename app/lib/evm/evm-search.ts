import type { Block, TransactionResponse } from 'ethers';

import type { Network } from '~/common/network';

import { evmCode, evmGetBlock, evmTransaction } from '../nodes/ethers/ethers-blocks';
import { withEvmProviderRetry } from '../nodes/ethers/ethers-retry';
import { sanitizeNumber } from '../utils';

export type EvmKeywordType =
  | 'address'
  | 'contract'
  | 'block-number'
  | 'block-hash'
  | 'transaction'
  | 'unknown';

/**
 * 입력된 키워드가 주소, 블록, 트랜잭션 중 어느 것인지 판별합니다.
 */
export function classifyEvmKeyword(keyword: string): EvmKeywordType {
  const trimmed = keyword.trim();

  // 1️⃣ 이더리움 주소 (0x + 40 hex)
  if (/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
    return 'address';
  }

  // 2️⃣ 트랜잭션 해시 (0x + 64 hex)
  if (/^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
    return 'transaction';
  }

  // 3️⃣ 블록 번호 (정수)
  if (/^\d+$/.test(trimmed)) {
    return 'block-number';
  }

  // 4️⃣ 블록 해시 (0x + 64 hex, 일부 RPC에서 블록 해시로도 사용됨)
  if (/^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
    return 'block-hash';
  }

  return 'unknown';
}

export interface SearchEvmResult {
  type: EvmKeywordType;
  data?: TransactionResponse | Block | string;
}

export const searchEvm = async (
  network: Network,
  keyword: string,
): Promise<SearchEvmResult> => {
  keyword = sanitizeNumber(keyword.trim());
  const type = classifyEvmKeyword(keyword);
  try {
    if (type === 'address') {
      const code = await withEvmProviderRetry(network, evmCode, [keyword]);
      const isContract = code && code !== '0x' && code !== '0x0';
      return {
        type: isContract ? 'contract' : 'address',
        data: keyword,
      };
    }
    if (type === 'transaction') {
      const tx = await withEvmProviderRetry(network, evmTransaction, [keyword]);
      if (tx) {
        return { type, data: tx };
      } else {
        return { type: 'unknown' };
      }
    }
    if (type === 'block-number' || type === 'block-hash') {
      const block = await withEvmProviderRetry(network, evmGetBlock, [
        type === 'block-number' ? Number(keyword) : keyword,
      ]);
      if (block) {
        return { type, data: block };
      } else {
        return { type: 'unknown' };
      }
    }
  } catch (error) {
    console.error(error);
    return { type: 'unknown' };
  }
};
