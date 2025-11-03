import type { AddressTxsUtxo } from '@mempool/mempool.js/lib/interfaces/bitcoin/addresses';
import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';
import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { address, networks } from 'bitcoinjs-lib';

type BtcBlock = {
  id: string;
  height: number;
  size: number; // bytes
  weight: number; // WU
};

export function calcBlockUtilization(block: BtcBlock) {
  const MAX_WEIGHT = 4_000_000;
  const vSize = Math.ceil(block.weight / 4); // in vbytes
  const utilization = Math.min(100, (block.weight / MAX_WEIGHT) * 100);
  return {
    vSize, // 가상 크기 (vbytes)
    utilization: Number(utilization.toFixed(2)), // 0~100%
  };
}

export function calcTxVSize(tx: Tx) {
  const vSize = Math.ceil(tx.weight / 4);
  return vSize;
}

export function estimateNextBlockTimestamp(
  blocks: Block[],
  opts: { useMedianTime?: boolean } = {},
): number {
  if (!Array.isArray(blocks) || blocks.length < 2) {
    // 데이터가 적으면 지금 시각 기준 10분 후
    return Math.floor(Date.now() / 1000) + 600;
  }

  const useMedianTime = !!opts.useMedianTime;

  // 오래된 → 최신 순으로 정렬
  const recent = [...blocks].sort((a, b) => a.height - b.height);

  // 연속 간격 계산
  const dts: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    const tB =
      useMedianTime && recent[i].mediantime ? recent[i].mediantime! : recent[i].timestamp;
    const tA =
      useMedianTime && recent[i - 1].mediantime
        ? recent[i - 1].mediantime!
        : recent[i - 1].timestamp;
    const dt = tB - tA;
    if (dt > 1 && dt < 3600) dts.push(dt);
  }

  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const n = s.length;
    if (n === 0) return 600;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  };

  const medianInterval = dts.length ? median(dts) : 600;

  // 마지막 블록 시각
  const last = recent[recent.length - 1];
  const lastTime = useMedianTime && last.mediantime ? last.mediantime : last.timestamp;

  // 예측된 다음 블록 timestamp(초)
  return Math.round(lastTime + medianInterval);
}

export function estimateNextBlock(mempool: Mempool, blocks: Block[]) {
  // mempool summary + fee histogram
  const { count, vsize, total_fee, fee_histogram } = mempool;

  const MAX_VBYTES = 1_000_000;
  // 코인베이스/오버헤드 여유분(대략 수백 vB). 넉넉하게 1k vB 비워두기:
  const COINBASE_HEADROOM_VB = 1_000;

  // 방어적으로 높은 수수료부터 내림차순 정렬
  const sorted: [feeRate: number, vsize: number][] = [
    ...(fee_histogram as unknown as [number, number][]),
  ].sort((a, b) => b[0] - a[0]);

  const targetCap = Math.max(0, MAX_VBYTES - COINBASE_HEADROOM_VB);
  let takenVsize = 0;
  let feeWeightedSum = 0; // Σ (feeRate * vsizeTaken)
  let totalFeesNextBlock = 0;

  for (const [feeRate, binVsize] of sorted) {
    if (takenVsize >= targetCap) break;
    const remain = targetCap - takenVsize;
    const take = Math.min(binVsize, remain);
    takenVsize += take;
    feeWeightedSum += feeRate * take;
    totalFeesNextBlock += feeRate * take; // sats
  }

  const expectedVsize = takenVsize; // 다음 블록에 실릴 것으로 추정되는 vBytes
  const utilizationPct = Math.min(100, (expectedVsize / MAX_VBYTES) * 100);
  const avgFeeRateNextBlock = expectedVsize > 0 ? feeWeightedSum / expectedVsize : 0; // sats/vB

  const timestampNextBlock = estimateNextBlockTimestamp(blocks);

  return {
    mempoolSummary: { txCount: count, mempoolVsize: vsize, mempoolTotalFees: total_fee },
    expectedVsize, // ≈ 다음 블록 vBytes (coinbase 여유분 제외)
    utilizationPct: Number(utilizationPct.toFixed(2)), // 0~100%
    avgFeeRateNextBlock: Number(avgFeeRateNextBlock.toFixed(2)), // sats/vB
    totalFeesNextBlock: Math.round(totalFeesNextBlock), // sats
    assumptions: {
      coinbaseHeadroomVb: COINBASE_HEADROOM_VB,
      strategy: 'fee_descending_fill_until_cap',
    },
    timestampNextBlock,
  };
}

export const toBtc = (sats: number | bigint): number => {
  const satsNum = typeof sats === 'bigint' ? Number(sats) : sats;
  return Number((satsNum / 1e8).toFixed(8));
};

export function calcSatPerVb(fee: number, weight: number): number {
  if (weight <= 0) throw new Error('Weight must be greater than 0');
  const vSize = Math.ceil(weight / 4);
  const satPerVb = fee / vSize;
  return Math.round(satPerVb * 100) / 100;
}

export const calcSatsFromUtxos = (utxos: AddressTxsUtxo[]): number => {
  return utxos.reduce((acc, utxo) => acc + Number(utxo.value), 0);
};

type AddrType = 'P2PKH' | 'P2SH' | 'P2WPKH' | 'P2WSH' | 'P2TR' | 'Unknown';
type Net = 'mainnet' | 'testnet' | 'regtest' | 'unknown';

export function detectBitcoinAddress(addr: string): {
  type: AddrType;
  network: Net;
  encoding: 'base58' | 'bech32' | 'unknown';
  hrp?: string; // bc / tb / bcrt
  witnessVersion?: number; // for bech32
} {
  // 1) Base58Check (legacy)
  try {
    const { version } = address.fromBase58Check(addr);
    if (version === networks.bitcoin.pubKeyHash) {
      return { type: 'P2PKH', network: 'mainnet', encoding: 'base58' };
    }
    if (version === networks.bitcoin.scriptHash) {
      return { type: 'P2SH', network: 'mainnet', encoding: 'base58' };
    }
    if (version === networks.testnet.pubKeyHash) {
      return { type: 'P2PKH', network: 'testnet', encoding: 'base58' };
    }
    if (version === networks.testnet.scriptHash) {
      return { type: 'P2SH', network: 'testnet', encoding: 'base58' };
    }
    if (version === networks.regtest?.pubKeyHash) {
      return { type: 'P2PKH', network: 'regtest', encoding: 'base58' };
    }
    if (version === networks.regtest?.scriptHash) {
      return { type: 'P2SH', network: 'regtest', encoding: 'base58' };
    }
    return { type: 'Unknown', network: 'unknown', encoding: 'base58' };
  } catch {
    /* not base58 */
  }

  // 2) bech32 / bech32m (SegWit)
  try {
    const { version, data, prefix } = address.fromBech32(addr);
    const progLen = data.length; // bytes
    const network: Net =
      prefix === 'bc'
        ? 'mainnet'
        : prefix === 'tb'
          ? 'testnet'
          : prefix === 'bcrt'
            ? 'regtest'
            : 'unknown';

    // v0 rules
    if (version === 0) {
      if (progLen === 20)
        return {
          type: 'P2WPKH',
          network,
          encoding: 'bech32',
          hrp: prefix,
          witnessVersion: version,
        };
      if (progLen === 32)
        return {
          type: 'P2WSH',
          network,
          encoding: 'bech32',
          hrp: prefix,
          witnessVersion: version,
        };
      return {
        type: 'Unknown',
        network,
        encoding: 'bech32',
        hrp: prefix,
        witnessVersion: version,
      };
    }

    // v1 (bech32m) Taproot
    if (version === 1 && progLen === 32) {
      return {
        type: 'P2TR',
        network,
        encoding: 'bech32',
        hrp: prefix,
        witnessVersion: version,
      };
    }

    // future versions
    return {
      type: 'Unknown',
      network,
      encoding: 'bech32',
      hrp: prefix,
      witnessVersion: version,
    };
  } catch {
    /* not bech32 */
  }

  // 3) unknown
  return { type: 'Unknown', network: 'unknown', encoding: 'unknown' };
}
