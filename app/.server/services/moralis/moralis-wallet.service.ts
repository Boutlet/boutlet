import { getRedisJson, RedisDB, setRedisJson } from '~/.server/db/redis/redis';
import { fetchMoralis } from '~/.server/lib/moralis';
import type { Network } from '~/common/network';
import { formatQuery } from '~/lib/utils';

import type { MoralisWalletHistoryResponse } from './types/moralis-wallet-history';
import type { MoralisWalletStats } from './types/moralis-wallet-stats';
import { moralisChainFromNetwork } from './utils/moralis-chains';

interface MoralisWalletHistoryArgs {
  address: string;
  network: Network;
  order?: 'ASC' | 'DESC';
  limit?: number;
  cursor?: string;
}

export const moralisWalletHistory = async ({
  address,
  network,
  order = 'DESC',
  limit = 10,
  cursor,
}: MoralisWalletHistoryArgs): Promise<MoralisWalletHistoryResponse> => {
  const redisKey = `moralis:wallet-history:${network}:${address}:${order}:${limit}:${cursor ?? 'start'}`;
  const cached = await getRedisJson<MoralisWalletHistoryResponse>(
    redisKey,
    RedisDB.CACHE,
  );
  if (cached) return cached;
  const query = formatQuery({
    chain: moralisChainFromNetwork(network),
    limit,
    order,
    cursor,
  });
  const endpoint = `/wallets/${address}/history?${query}`;
  const data = await fetchMoralis<MoralisWalletHistoryResponse>(endpoint);
  await setRedisJson(redisKey, data, { db: RedisDB.CACHE, expireTime: 10 });
  return data as any;
};

interface MoralisWalletStatsArgs {
  address: string;
  network: Network;
}

export const moralisWalletStats = async ({
  address,
  network,
}: MoralisWalletStatsArgs): Promise<MoralisWalletStats> => {
  const redisKey = `moralis:wallet-stats:${network}:${address}`;
  const cached = await getRedisJson<MoralisWalletStats>(redisKey, RedisDB.CACHE);
  if (cached) return cached;
  const query = formatQuery({
    chain: moralisChainFromNetwork(network),
  });
  const endpoint = `/wallets/${address}/stats?${query}`;
  const data = await fetchMoralis<MoralisWalletStats>(endpoint);
  await setRedisJson(redisKey, data, { db: RedisDB.CACHE, expireTime: 10 });
  return data;
};
