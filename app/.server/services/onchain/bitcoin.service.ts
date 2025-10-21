import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import {
  bitcoinLatestBlocks,
  bitcoinMempool,
  bitcoinRecommendedFee,
} from '~/lib/nodes/mempool/mempool-blocks';

const mempoolCacheKey = `bitcoin:mempool`;
const recommendedFeeCacheKey = `bitcoin:recommended-fee`;
const latestBlocksCacheKey = `bitcoin:latest-blocks`;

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

export const getBitcoinLatestBlocks = async () => {
  const cached = await getRedisJson<Block[]>(latestBlocksCacheKey, RedisDB.CACHE);
  if (cached) return { items: cached };
  const data = await bitcoinLatestBlocks();
  await setRedisJson(latestBlocksCacheKey, data, { db: RedisDB.CACHE, expire: 15 });
  return { items: data };
};
