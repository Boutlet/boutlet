import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';
import Big from 'big.js';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/db/redis/redis';
import { jsonify } from '~/.server/lib/utils';
import type { ToJson } from '~/common/types/serialize.types';
import {
  bitcoinDifficulty,
  bitcoinDifficultyAdjustment,
  bitcoinHashrate,
  bitcoinLatestBlockHeight,
  bitcoinLatestBlocks,
  bitcoinMempool,
  bitcoinRecommendedFee,
} from '~/lib/nodes/mempool/mempool-blocks';
import type { MempoolHashrate } from '~/lib/nodes/mempool/types/mempool-hash-rate';

const mempoolCacheKey = `bitcoin:mempool`;
const recommendedFeeCacheKey = `bitcoin:recommended-fee`;
const hashRateCacheKey = 'bitcoin:hash-rate';
const difficultyCacheKey = 'bitcoin:difficulty';
const latestBlocksCacheKey = 'bitcoin:latest-blocks';
const latestBlockHeightCacheKey = 'bitcoin:latest-block-height';

export const getBitcoinMempool = async () => {
  const cached = await getRedisJson<Mempool>(mempoolCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const data = await bitcoinMempool();
  await setRedisJson(mempoolCacheKey, data, { db: RedisDB.CACHE, expireTime: 10 });
  return data;
};

export const getBitcoinRecommendedFee = async () => {
  const cached = await getRedisJson<FeesRecommended>(
    recommendedFeeCacheKey,
    RedisDB.CACHE,
  );
  if (cached) return cached;
  const data = await bitcoinRecommendedFee();
  await setRedisJson(recommendedFeeCacheKey, data, { db: RedisDB.CACHE, expireTime: 10 });
  return data;
};

interface BitcoinHashrate extends MempoolHashrate {
  currentHashratePerZh: number;
  hashratePerZhChange24h: number;
  hashratePerZhChangePercent24h: number;
}

export const getBitcoinHashrate = async () => {
  const cached = await getRedisJson<BitcoinHashrate>(hashRateCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const data = await bitcoinHashrate();
  const currentHashrate = Big(data.currentHashrate);
  const prevAvgHashrate = data.hashrates[data.hashrates.length - 1].avgHashrate;
  const hashrateChange24h = currentHashrate.minus(prevAvgHashrate);
  const currentHashratePerZh = currentHashrate.div(1e21).round(8, Big.roundDown);
  const hashratePerZhChange24h = hashrateChange24h.div(1e21).round(8, Big.roundDown);
  const hashratePerZhChangePercent24h = prevAvgHashrate
    ? hashrateChange24h.div(prevAvgHashrate).mul(100).round(4, Big.roundDown)
    : 0;
  const result: BitcoinHashrate = {
    ...data,
    currentHashratePerZh: currentHashratePerZh.toNumber(),
    hashratePerZhChange24h: hashratePerZhChange24h.toNumber(),
    hashratePerZhChangePercent24h: hashratePerZhChangePercent24h.toNumber(),
  };
  await setRedisJson(hashRateCacheKey, result, { db: RedisDB.CACHE, expireTime: 600 });
  return result;
};

interface BitcoinDifficulty {
  timestamp: number;
  height: number;
  difficulty: number;
  adjustment: number;
  changePercent: number;
  nextHeight: number;
  nextEstimatedDate: number;
  nextEstimatedChangePercent: number;
}

export const getBitcoinDifficulty = async () => {
  const cached = await getRedisJson<BitcoinDifficulty>(difficultyCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const [difficulty, adjustment] = await Promise.all([
    bitcoinDifficulty(),
    bitcoinDifficultyAdjustment(),
  ]);
  const result: BitcoinDifficulty = {
    timestamp: difficulty[0][0],
    height: difficulty[0][1],
    difficulty: difficulty[0][2],
    adjustment: difficulty[0][3],
    changePercent: adjustment.previousRetarget,
    nextHeight: adjustment.nextRetargetHeight,
    nextEstimatedDate: adjustment.estimatedRetargetDate,
    nextEstimatedChangePercent: adjustment.difficultyChange,
  };
  await setRedisJson(difficultyCacheKey, result, { db: RedisDB.CACHE, expireTime: 600 });
  return result;
};

export const getBitcoinLatestBlocks = async (): Promise<{
  items: ToJson<Block>[];
  ts: number;
}> => {
  // 캐시 블록 확인해서 없으면 저장하고 바로 리턴
  let blocks = (await getRedisJson<{ items: Block[]; ts: number }>(
    latestBlocksCacheKey,
    RedisDB.CACHE,
  )) as unknown as { items: Block[]; ts: number };
  if (!blocks) {
    const btcBlocks = await bitcoinLatestBlocks();
    blocks = {
      items: btcBlocks,
      ts: Date.now(),
    };
    await Promise.all([
      setRedisJson(latestBlockHeightCacheKey, blocks.items[0].height, {
        db: RedisDB.CACHE,
        expireTime: 5,
      }),
      setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
    ]);
    return jsonify(blocks);
  }

  // 캐시 블록 있는 경우 최신 블록 높이 가져오기
  let latestBlockHeight = await getRedisJson<number>(
    latestBlockHeightCacheKey,
    RedisDB.CACHE,
  );
  if (!latestBlockHeight) {
    const height = await bitcoinLatestBlockHeight();
    await setRedisJson(latestBlockHeightCacheKey, height, {
      db: RedisDB.CACHE,
      expireTime: 5,
    });
    latestBlockHeight = height;
  }

  // 캐시 블록이 최신인지 확인하고 아니면 보충
  if (blocks.items[0].height === latestBlockHeight) {
    return jsonify(blocks);
  }
  const btcBlocks = await bitcoinLatestBlocks();
  blocks = {
    items: btcBlocks,
    ts: Date.now(),
  };
  await Promise.all([
    setRedisJson(latestBlockHeightCacheKey, blocks.items[0].height, {
      db: RedisDB.CACHE,
      expireTime: 5,
    }),
    setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
  ]);
  return blocks;
};
