import { getRedisJson, RedisDB, setRedisJson } from '~/.server/db/redis/redis';
import { fetchLidoEthApr } from '~/lib/fetchers/lido/lido-apr-fetcher';
import type { LidoApr } from '~/lib/fetchers/lido/types/lido-apr';

const lidoAprCacheKey = 'ethereum:lido-apr';

export const getLidoApr = async () => {
  const cached = await getRedisJson<LidoApr['data']>(lidoAprCacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const data = await fetchLidoEthApr();
  await setRedisJson(lidoAprCacheKey, data, { db: RedisDB.CACHE, expireTime: 360_000 });
  return data;
};
