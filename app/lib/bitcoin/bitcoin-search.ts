import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';

import {
  bitcoinAddressById,
  bitcoinAddressTxs,
  bitcoinAddressUtxos,
  bitcoinBlockByHash,
  bitcoinBlockByHeight,
  bitcoinBlockTxs,
  bitcoinLatestBlockHeight,
  bitcoinTxById,
} from '../nodes/mempool/mempool-blocks';
import { sanitizeNumber } from '../utils';

/** 검색 결과 타입 (discriminated union) */
export type BitcoinOnchainSearchResult =
  | {
      type: 'block';
      keyword: string;
      block: Awaited<ReturnType<typeof bitcoinBlockByHash>>;
      blockTxs?: Tx[];
    }
  | {
      type: 'height';
      keyword: string;
      height: number;
      block: Awaited<ReturnType<typeof bitcoinBlockByHeight>>;
      blockTxs?: Tx[];
    }
  | { type: 'tx'; keyword: string; tx: Awaited<ReturnType<typeof bitcoinTxById>> }
  | {
      type: 'address';
      keyword: string;
      address: Awaited<ReturnType<typeof bitcoinAddressById>>;
      addressTxs?: Awaited<ReturnType<typeof bitcoinAddressTxs>>;
      addressUtxos?: Awaited<ReturnType<typeof bitcoinAddressUtxos>>;
    }
  | { type: 'unknown'; keyword: string; reason: string };

/** 추가 로딩 옵션 */
export type BitcoinOnchainSearchOptions = {
  /** 블록 검색 시 트랜잭션도 같이 가져올지 */
  includeBlockTxs?: boolean;
  /** 블록 트랜잭션 시작 인덱스 (페이지네이션) */
  blockTxStartIndex?: number;

  /** 주소 검색 시 트랜잭션도 같이 가져올지 */
  includeAddressTxs?: boolean;
  /** 주소 트랜잭션 after_txid (페이지네이션 커서) */
  addressAfterTxid?: string;

  /** 주소 검색 시 UTXO도 같이 가져올지 */
  includeAddressUtxos?: boolean;
};

const HEX64 = /^[0-9a-f]{64}$/i;
const ONLY_DIGITS = /^\d+$/;

/** 대충 맞는 주소 판별기 (P2PKH/P2SH Base58, bech32 bc1q/bc1p 등) */
function looksLikeBitcoinAddress(s: string): boolean {
  // bech32: bc1 + [qpzry9x8gf2tvdw0s3jn54khce6mua7l] (대소문자 혼용 금지)
  const bech32 = /^bc1[02-9ac-hj-np-z]{25,87}$/; // 단순화(충분히 실용적)
  // base58 P2PKH(1...), P2SH(3...) – 길이 대략 25~35
  const base58 = /^[13][1-9A-HJ-NP-Za-km-z]{24,34}$/;
  return bech32.test(s) || base58.test(s);
}

/** 안전 try 래퍼 */
async function tryOrNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

/**
 * keyword로 비트코인 온체인 검색
 * - 숫자만: 블록 높이로 간주
 * - 주소 패턴: 주소로 간주
 * - 64-hex: 블록해시 또는 TXID 순서로 탐색
 * - 그 외: unknown
 */
export async function searchBitcoin(
  keywordRaw: string,
  opts: BitcoinOnchainSearchOptions = {},
): Promise<BitcoinOnchainSearchResult> {
  const keyword = sanitizeNumber(keywordRaw.trim());

  // 1) 숫자만 → 블록 높이
  if (ONLY_DIGITS.test(keyword)) {
    const height = Number(keyword);
    // 간단 유효성: 최신 높이보다 크면 잘못된 입력일 가능성
    const tip = await tryOrNull(bitcoinLatestBlockHeight());
    if (tip != null && (height < 0 || height > tip)) {
      return {
        type: 'unknown',
        keyword,
        reason: `height ${height} is out of range (tip=${tip})`,
      };
    }

    const block = await tryOrNull(bitcoinBlockByHeight(height));
    if (!block) {
      return { type: 'unknown', keyword, reason: 'block not found for given height' };
    }

    let blockTxs: Tx[] | undefined;
    if (opts.includeBlockTxs) {
      blockTxs =
        (await tryOrNull(bitcoinBlockTxs(block.id, opts.blockTxStartIndex))) ?? undefined;
    }
    return { type: 'height', keyword, height, block, blockTxs };
  }

  // 2) 주소 패턴
  if (looksLikeBitcoinAddress(keyword)) {
    const address = await tryOrNull(bitcoinAddressById(keyword));
    if (!address) {
      return { type: 'unknown', keyword, reason: 'address not found' };
    }

    const [addressTxs, addressUtxos] = await Promise.all([
      opts.includeAddressTxs
        ? tryOrNull(bitcoinAddressTxs(keyword, opts.addressAfterTxid))
        : Promise.resolve(null),
      opts.includeAddressUtxos
        ? tryOrNull(bitcoinAddressUtxos(keyword))
        : Promise.resolve(null),
    ]);

    return {
      type: 'address',
      keyword,
      address,
      ...((addressTxs ?? undefined) ? { addressTxs: addressTxs ?? undefined } : {}),
      ...((addressUtxos ?? undefined) ? { addressUtxos: addressUtxos ?? undefined } : {}),
    };
  }

  // 3) 64-hex → 블록 해시 먼저 시도, 실패 시 TXID
  if (HEX64.test(keyword)) {
    // 블록 해시
    const block = await tryOrNull(bitcoinBlockByHash(keyword));
    if (block) {
      let blockTxs: Tx[] | undefined;
      if (opts.includeBlockTxs) {
        blockTxs =
          (await tryOrNull(bitcoinBlockTxs(block.id, opts.blockTxStartIndex))) ??
          undefined;
      }
      return { type: 'block', keyword, block, blockTxs };
    }

    // TXID
    const tx = await tryOrNull(bitcoinTxById(keyword));
    if (tx) {
      return { type: 'tx', keyword, tx };
    }

    return { type: 'unknown', keyword, reason: 'no block or tx matched 64-hex keyword' };
  }

  // 4) 그 외
  return { type: 'unknown', keyword, reason: 'unrecognized keyword format' };
}
