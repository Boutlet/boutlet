import type { Block } from 'ethers';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/db/redis/redis';
import { jsonify } from '~/.server/lib/utils';
import { Network } from '~/common/network';
import type { ToJson } from '~/common/types/serialize.types';
import { serverEvmProvider } from '~/lib/nodes/ethers/ethers.server';
import { evmLatestBlockNumber, evmLatestBlocks } from '~/lib/nodes/ethers/ethers-blocks';

export const getEvmMempoolStatus = async (network: Network) => {
  const cacheKey = `${network}:mempool-status`;
  const cached = await getRedisJson(cacheKey, RedisDB.CACHE);
  if (cached) return cached;
  const provider = serverEvmProvider(network);
  const status = await provider.send('txpool_status', []);
  await setRedisJson(cacheKey, status, { db: RedisDB.CACHE, expireTime: 5 });
  return status;
};

export const getEvmLatestBlocks = async (
  network: Network,
): Promise<{ items: ToJson<Block>[]; ts: number }> => {
  let expireTime: number;
  switch (network) {
    case Network.BASE:
    case Network.GIWA_SEPOLIA:
      expireTime = 20;
      break;
    case Network.ETHEREUM:
    default:
      expireTime = 150;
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
        expireTime,
      }),
      setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
    ]);
    return jsonify(blocks) as any;
  }

  // 캐시 블록 있는 경우 최신 블록 넘버 가져오기
  let latestBlockNumber = await getRedisJson<number>(
    latestBlockNumberCacheKey,
    RedisDB.CACHE,
  );
  // 최신 블록 넘버가 없으면 가져와서 캐시에 저장하고, 블록 보충
  if (!latestBlockNumber) {
    const blockNumber = await evmLatestBlockNumber(provider);
    await setRedisJson(latestBlockNumberCacheKey, blockNumber, {
      db: RedisDB.CACHE,
      expireTime,
    });
    latestBlockNumber = blockNumber;
    let diff = latestBlockNumber - blocks.items[0].number;
    if (diff > 30) diff = 30; // 최대 30개 블록까지만 보충
    const evmBlocks = await evmLatestBlocks(provider, diff);
    blocks = {
      items: [...evmBlocks, ...blocks.items].slice(0, 30), // 최신 30개 블록만 유지
      ts: Date.now(),
    };
    await Promise.all([
      setRedisJson(latestBlockNumberCacheKey, blocks.items[0].number, {
        db: RedisDB.CACHE,
        expireTime,
      }),
      setRedisJson(latestBlocksCacheKey, blocks, { db: RedisDB.CACHE }),
    ]);
    return jsonify(blocks) as any;
  }

  return jsonify(blocks) as any;
};
