import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { jsonify } from '~/.server/lib/utils';
import type { ToJson } from '~/common/types';
import {
  bitcoinLatestBlockHeight,
  bitcoinLatestBlocks,
  bitcoinMempool,
  bitcoinRecommendedFee,
} from '~/lib/nodes/mempool/mempool-blocks';

const mempoolCacheKey = `bitcoin:mempool`;
const recommendedFeeCacheKey = `bitcoin:recommended-fee`;
const latestBlocksCacheKey = 'bitcoin:latest-blocks';
const latestBlockHeightCacheKey = 'bitcoin:latest-block-height';

export const getBitcoinMempool = async () => {
  const cached = await getRedisJson<Mempool>(mempoolCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const data = await bitcoinMempool();
  await setRedisJson(mempoolCacheKey, data, { db: RedisDB.CACHE, expire: 10 });
  return data;
};

export const getBitcoinRecommendedFee = async () => {
  const cached = await getRedisJson<FeesRecommended>(
    recommendedFeeCacheKey,
    RedisDB.CACHE,
  );
  if (cached) return cached;
  const data = await bitcoinRecommendedFee();
  await setRedisJson(recommendedFeeCacheKey, data, { db: RedisDB.CACHE, expire: 10 });
  return data;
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
        expire: 5,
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
      expire: 5,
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
      expire: 5,
    }),
    setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
  ]);
  return blocks;
};
