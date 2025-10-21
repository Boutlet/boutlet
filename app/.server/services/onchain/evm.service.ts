import type { Block } from 'ethers';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { jsonify } from '~/.server/lib/utils';
import type { Network } from '~/common/network';
import type { ToJson } from '~/common/types';
import { serverEvmProvider } from '~/lib/nodes/ethers/ethers.server';
import { evmLatestBlocks } from '~/lib/nodes/ethers/ethers-blocks';

export const getEvmMempoolStatus = async (network: Network) => {
  const cacheKey = `${network}:mempool-status`;
  const cached = await getRedisJson(cacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const provider = serverEvmProvider(network);
  const status = await provider.send('txpool_status', []);
  await setRedisJson(cacheKey, status, { db: RedisDB.CACHE, expire: 5 });
  return status;
};

export const getEvmLatestBlocks = async (
  network: Network,
): Promise<{ items: ToJson<Block>[] }> => {
  const cacheKey = `${network}:latest-blocks`;
  const cached = await getRedisJson<Block[]>(cacheKey, RedisDB.CACHE);
  if (cached) return { items: cached };
  const provider = serverEvmProvider(network);
  const data = await evmLatestBlocks(provider);
  await setRedisJson(cacheKey, data, { db: RedisDB.CACHE, expire: 10 });
  return jsonify({ items: data });
};
