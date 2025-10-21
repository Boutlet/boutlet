import type { Block } from 'ethers';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { jsonify } from '~/.server/lib/utils';
import { Network } from '~/common/network';
import type { ToJson } from '~/common/types';
import { serverEvmProvider } from '~/lib/nodes/ethers/ethers.server';
import { evmLatestBlockNumber, evmLatestBlocks } from '~/lib/nodes/ethers/ethers-blocks';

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
): Promise<{ items: ToJson<Block>[]; ts: number }> => {
  let expire: number;
  switch (network) {
    case Network.BASE:
      expire = 1;
      break;
    case Network.ETHEREUM:
    default:
      expire = 3;
      break;
  }
  const latestBlocksCacheKey = `${network}:latest-blocks`;
  const latestBlockNumberCacheKey = `${network}:latest-block-number`;
  const provider = serverEvmProvider(network);

  // 캐시 블록 확인해서 없으면 저장하고 바로 리턴
  let blocks = (await getRedisJson<{ items: Block[]; ts: number }>(
    latestBlocksCacheKey,
    RedisDB.CACHE,
  )) as unknown as { items: Block[]; ts: number };
  if (!blocks) {
    const evmBlocks = await evmLatestBlocks(provider);
    blocks = {
      items: evmBlocks,
      ts: Date.now(),
    };
    await Promise.all([
      setRedisJson(latestBlockNumberCacheKey, blocks.items[0].number, {
        db: RedisDB.CACHE,
        expire,
      }),
      setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
    ]);
    return jsonify(blocks);
  }

  // 캐시 블록 있는 경우 최신 블록 넘버 가져오기
  let latestBlockNumber = await getRedisJson<number>(
    latestBlockNumberCacheKey,
    RedisDB.CACHE,
  );
  if (!latestBlockNumber) {
    const blockNumber = await evmLatestBlockNumber(provider);
    await setRedisJson(latestBlockNumberCacheKey, blockNumber, {
      db: RedisDB.CACHE,
      expire,
    });
    latestBlockNumber = blockNumber;
  }

  // 블록 넘버 비교하여 동일하면 캐시 블록 리턴, 다르면 최신 블록 다시 가져와서 캐싱 후 리턴
  if (blocks.items[0].number === latestBlockNumber) {
    return jsonify(blocks);
  }
  let diff = latestBlockNumber - blocks.items[0].number;
  if (diff > 10) diff = 10; // 최대 10개 블록까지만 보충
  const evmBlocks = await evmLatestBlocks(provider, diff);
  blocks = {
    items: [...evmBlocks, ...blocks.items].slice(0, 10), // 최신 10개 블록만 유지
    ts: Date.now(),
  };
  await Promise.all([
    setRedisJson(latestBlockNumberCacheKey, blocks.items[0].number, {
      db: RedisDB.CACHE,
      expire,
    }),
    setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
  ]);
  return jsonify(blocks);
};
