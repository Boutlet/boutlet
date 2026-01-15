import { generateJwt } from '@coinbase/cdp-sdk/auth';
import {
  HTTPFacilitatorClient,
  type ResourceConfig,
  x402ResourceServer,
} from '@x402/core/server';
import type { PaymentRequirements } from '@x402/core/types';
import { ExactEvmScheme } from '@x402/evm/exact/server';

// const evmAddress = '0xe39858a45A53ff096fB388E065EA80F750d3B2f5';

const CDP_API_KEY_ID = process.env.COINBASE_API_KEY!;
const CDP_API_KEY_SECRET = process.env.COINBASE_API_SECRET!;

// CDP x402 facilitator REST host/path (문서 기준)
const CDP_HOST = 'api.cdp.coinbase.com';
const BASE_PATH = '/platform/v2/x402';

async function makeBearer(method: 'GET' | 'POST', path: string) {
  // generateJwt는 apiKeySecret이 EC(ES256) 또는 Ed25519(EdDSA) 모두 지원하고,
  // requestMethod/requestHost/requestPath를 넣으면 'uris' claim 포함 JWT를 만들어줍니다.  [oai_citation:3‡Coinbase Cloud](https://coinbase-cloud.mintlify.app/sdks/cdp-sdks-v2/typescript/auth/JWT)
  return generateJwt({
    apiKeyId: CDP_API_KEY_ID,
    apiKeySecret: CDP_API_KEY_SECRET,
    requestMethod: method,
    requestHost: CDP_HOST,
    requestPath: path,
    // expiresIn: 120, // 기본 120초  [oai_citation:4‡Coinbase Cloud](https://coinbase-cloud.mintlify.app/sdks/cdp-sdks-v2/typescript/auth/JWT)
  });
}

// Define route configurations (will be converted to PaymentRequirements at runtime)
interface PaymentConfig extends ResourceConfig {
  description?: string;
  mimeType: string;
}

interface MakeRequirementsArgs {
  price: string;
  payTo: string;
}

export const makeRequirements = async ({ price, payTo }: MakeRequirementsArgs) => {
  const facilitatorClient = new HTTPFacilitatorClient({
    url: `https://${CDP_HOST}${BASE_PATH}`,
    createAuthHeaders: async () => {
      const supportedJwt = await makeBearer('GET', `${BASE_PATH}/supported`);
      const verifyJwt = await makeBearer('POST', `${BASE_PATH}/verify`);
      const settleJwt = await makeBearer('POST', `${BASE_PATH}/settle`);

      return {
        supported: { Authorization: `Bearer ${supportedJwt}` },
        verify: { Authorization: `Bearer ${verifyJwt}` },
        settle: { Authorization: `Bearer ${settleJwt}` },
      };
    },
  });
  const server = new x402ResourceServer(facilitatorClient);
  await server.initialize();
  server.register('eip155:84532', new ExactEvmScheme());
  const config: PaymentConfig = {
    scheme: 'exact',
    price: `$${price}`,
    network: 'eip155:84532',
    payTo,
    description: '',
    mimeType: 'application/json',
  };
  const builtRequirements = await server.buildPaymentRequirements(config);
  const requirement = builtRequirements[0];
  return requirement;
};

interface MakeRequirementsHeaderArgs {
  price: string;
  payTo: string;
}

export const makeRequirementsHeader = async ({
  price,
  payTo,
}: MakeRequirementsHeaderArgs) => {
  const facilitatorClient = new HTTPFacilitatorClient({
    url: `https://${CDP_HOST}${BASE_PATH}`,
    createAuthHeaders: async () => {
      const supportedJwt = await makeBearer('GET', `${BASE_PATH}/supported`);
      const verifyJwt = await makeBearer('POST', `${BASE_PATH}/verify`);
      const settleJwt = await makeBearer('POST', `${BASE_PATH}/settle`);

      return {
        supported: { Authorization: `Bearer ${supportedJwt}` },
        verify: { Authorization: `Bearer ${verifyJwt}` },
        settle: { Authorization: `Bearer ${settleJwt}` },
      };
    },
  });
  const server = new x402ResourceServer(facilitatorClient);
  await server.initialize();
  server.register('eip155:84532', new ExactEvmScheme());
  const config: PaymentConfig = {
    scheme: 'exact',
    price: `$${price}`,
    network: 'eip155:84532',
    payTo,
    mimeType: 'application/json',
  };
  const builtRequirements = await server.buildPaymentRequirements(config);
  const requirement = builtRequirements[0];

  const paymentRequired = server.createPaymentRequiredResponse([requirement], {
    url: '', // not used
    description: config.description,
    mimeType: config.mimeType,
  });
  const requirementsHeader = Buffer.from(JSON.stringify(paymentRequired)).toString(
    'base64',
  );
  return requirementsHeader;
};

interface settlePaymentArgs {
  payload: any;
  requirement: PaymentRequirements;
}

export const settlePayment = async ({ payload, requirement }: settlePaymentArgs) => {
  const facilitatorClient = new HTTPFacilitatorClient({
    url: `https://${CDP_HOST}${BASE_PATH}`,
    createAuthHeaders: async () => {
      const supportedJwt = await makeBearer('GET', `${BASE_PATH}/supported`);
      const verifyJwt = await makeBearer('POST', `${BASE_PATH}/verify`);
      const settleJwt = await makeBearer('POST', `${BASE_PATH}/settle`);

      return {
        supported: { Authorization: `Bearer ${supportedJwt}` },
        verify: { Authorization: `Bearer ${verifyJwt}` },
        settle: { Authorization: `Bearer ${settleJwt}` },
      };
    },
  });
  const server = new x402ResourceServer(facilitatorClient);
  await server.initialize();

  const verifyResult = await server.verifyPayment(payload, requirement);
  if (!verifyResult.isValid) {
    console.info(`❌ Payment verification failed: ${verifyResult.invalidReason}`);
    throw new Error('Payment verification failed');
  }
  console.info('✅ Payment verified successfully');

  console.info('💰 Settling payment on-chain...');
  const settleResult = await server.settlePayment(payload, requirement);
  console.info(`✅ Payment settled: ${settleResult.transaction}`);

  const settlementHeader = Buffer.from(JSON.stringify(settleResult)).toString('base64');
  return settlementHeader;
};
