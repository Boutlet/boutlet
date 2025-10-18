import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { bitcoinLatestBlocks } from '~/lib/nodes/mempool/mempool-blocks';

const latestBlocksCacheKey = `bitcoin:latest-blocks`;

export const findBitcoinLatestBlocks = async () => {
  const cached = await getRedisJson<Block[]>(latestBlocksCacheKey, RedisDB.CACHE);
  if (cached) return { items: cached };
  const data = await bitcoinLatestBlocks();
  await setRedisJson(latestBlocksCacheKey, data, { db: RedisDB.CACHE, expire: 15 });
  return { items: data };
};
