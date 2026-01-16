import { generateJwt } from '@coinbase/cdp-sdk/auth';
import { HTTPFacilitatorClient } from '@x402/core/server';

const CDP_API_KEY_ID = process.env.COINBASE_API_KEY!;
const CDP_API_KEY_SECRET = process.env.COINBASE_API_SECRET!;

const CDP_HOST = 'api.cdp.coinbase.com';
const BASE_PATH = '/platform/v2/x402';

const makeBearer = (method: 'GET' | 'POST', path: string) => {
  return generateJwt({
    apiKeyId: CDP_API_KEY_ID,
    apiKeySecret: CDP_API_KEY_SECRET,
    requestMethod: method,
    requestHost: CDP_HOST,
    requestPath: path,
  });
};

export const getFacilitatorClient = async () => {
  const [supportedJwt, verifyJwt, settleJwt] = await Promise.all([
    makeBearer('GET', `${BASE_PATH}/supported`),
    makeBearer('POST', `${BASE_PATH}/verify`),
    makeBearer('POST', `${BASE_PATH}/settle`),
  ]);
  return new HTTPFacilitatorClient({
    url: `https://${CDP_HOST}${BASE_PATH}`,
    createAuthHeaders: async () => ({
      supported: { Authorization: `Bearer ${supportedJwt}` },
      verify: { Authorization: `Bearer ${verifyJwt}` },
      settle: { Authorization: `Bearer ${settleJwt}` },
    }),
  });
};
