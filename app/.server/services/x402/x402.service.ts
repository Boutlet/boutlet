import { type ResourceConfig, x402ResourceServer } from '@x402/core/server';
import type { PaymentRequirements } from '@x402/core/types';
import { ExactEvmScheme } from '@x402/evm/exact/server';

import { ForbiddenException } from '~/.server/lib/exceptions';

import { getFacilitatorClient } from './utils/facilitator-client';

// Define route configurations (will be converted to PaymentRequirements at runtime)
export interface PaymentConfig extends ResourceConfig {
  description?: string;
  mimeType: string;
}

// * x402 결제 요구사항 생성
interface MakeRequirementsArgs {
  price: string;
  payTo: string;
}

export const makeRequirements = async ({ price, payTo }: MakeRequirementsArgs) => {
  const facilitatorClient = await getFacilitatorClient();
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
  return { requirement, config };
};

// * x402 결제 요구사항 헤더 생성
export const makeRequirementsHeader = async (
  requirement: PaymentRequirements,
  config: PaymentConfig,
) => {
  const facilitatorClient = await getFacilitatorClient();
  const server = new x402ResourceServer(facilitatorClient);
  await server.initialize();
  server.register('eip155:84532', new ExactEvmScheme());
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

// * x402 결제 정산
interface settlePaymentArgs {
  payload: any;
  requirement: PaymentRequirements;
}

export const settlePayment = async ({ payload, requirement }: settlePaymentArgs) => {
  const facilitatorClient = await getFacilitatorClient();
  const server = new x402ResourceServer(facilitatorClient);
  await server.initialize();
  const verifyResult = await server.verifyPayment(payload, requirement);
  if (!verifyResult.isValid) {
    throw new ForbiddenException('Payment verification failed');
  }
  const settleResult = await server.settlePayment(payload, requirement);
  const settlementHeader = Buffer.from(JSON.stringify(settleResult)).toString('base64');
  return { result: settleResult, settlementHeader };
};
