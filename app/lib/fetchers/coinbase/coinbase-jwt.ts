import { generateJwt } from '@coinbase/cdp-sdk/auth';

import { getRedisJson, RedisDB, setRedisJson } from '~/.server/db/redis/redis';
import { env } from '~/.server/lib/utils';

export const coinbaseJwt = async (path: string, method: string = 'GET') => {
  let jwt = await getRedisJson<string>(`coinbase:jwt:${path}`, RedisDB.DATA);
  if (jwt) return jwt;
  const key = env('COINBASE_API_KEY');
  const secret = env('COINBASE_API_SECRET');
  jwt = await generateJwt({
    apiKeyId: key,
    apiKeySecret: secret,
    requestMethod: method,
    requestHost: 'https://api.coinbase.com',
    requestPath: path,
    expiresIn: 120,
  });
  await setRedisJson(`coinbase:jwt:${path}`, jwt, { db: RedisDB.DATA, expireTime: 90 });
  return jwt;
};
