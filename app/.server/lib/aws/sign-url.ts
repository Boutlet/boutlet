import { getSignedUrl } from '@aws-sdk/cloudfront-signer';

import { env } from '../utils';
import { loadCfPrivateKey } from './aws-utils';

const CF_KEY_PAIR_ID = env('AWS_CF_PUBLIC_KEY_ID');

export async function signCfUrl(url: string, ttlSeconds = 120) {
  const expires = new Date(Date.now() + ttlSeconds * 1000);
  const privateKey = await loadCfPrivateKey();

  return getSignedUrl({
    url,
    keyPairId: CF_KEY_PAIR_ID,
    privateKey,
    dateLessThan: expires.toISOString(),
  });
}
