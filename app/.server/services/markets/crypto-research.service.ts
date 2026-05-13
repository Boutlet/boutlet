import { RedisClientOf, RedisDB } from '~/.server/db/redis/redis';
import { REDIS_KEY_CRYPTO_RESEARCH_RELATED_ASSETS } from '~/common/redis-keys';

export const availableCryptoResearchAssets = async () => {
  const client = RedisClientOf(RedisDB.DATA);
  const members = await client.smembers(REDIS_KEY_CRYPTO_RESEARCH_RELATED_ASSETS);
  return members;
};
