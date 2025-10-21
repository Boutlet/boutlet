import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { bitcoinLatestBlocks, bitcoinMempool } from '~/lib/nodes/mempool/mempool-blocks';

const mempoolCacheKey = `bitcoin:mempool`;
const latestBlocksCacheKey = `bitcoin:latest-blocks`;

export const getBitcoinMempool = async () => {
  const cached = await getRedisJson<Mempool>(mempoolCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const data = await bitcoinMempool();
  await setRedisJson(mempoolCacheKey, data, { db: RedisDB.CACHE, expire: 10 });
  return data;
};

export const getBitcoinLatestBlocks = async () => {
  const cached = await getRedisJson<Block[]>(latestBlocksCacheKey, RedisDB.CACHE);
  if (cached) return { items: cached };
  const data = await bitcoinLatestBlocks();
  await setRedisJson(latestBlocksCacheKey, data, { db: RedisDB.CACHE, expire: 15 });
  return { items: data };
};
