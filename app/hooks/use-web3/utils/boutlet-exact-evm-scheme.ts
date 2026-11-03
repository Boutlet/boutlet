import type {
  PaymentPayloadResult,
  PaymentRequirements,
  SchemeNetworkClient,
} from '@x402/core/types';
import type { Address, Chain, Hex, Transport } from 'viem';
import { createPublicClient, getAddress, keccak256, parseAbi, toHex } from 'viem';

import type { X402EvmSigner } from './build-x402-signer';

const BOUTLET_X402_VERSION = 2;
const BOUTLET_SCHEME = 'boutlet-exact';
const BOUTLET_AUTHORIZATION_TYPE = 'ReceiveWithAuthorization';
const BOUTLET_NONCE_SCHEME_V1 = 'boutlet-settlement-v1';
const BOUTLET_NONCE_SCHEME_V2 = 'boutlet-settlement-v2';
const CHAIN_TIMESTAMP_SKEW_SECONDS = 10n;

const RECEIVE_WITH_AUTHORIZATION_TYPES = {
  ReceiveWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
} as const;

const REVENUE_ROUTER_V1_ABI = parseAbi([
  'function settlementNonce(bytes32 postId, bytes32 paywallKey, bytes32 purchaseId, address creator, address payer, uint256 value, uint256 validAfter, uint256 validBefore) view returns (bytes32)',
]);
const REVENUE_ROUTER_V2_ABI = parseAbi([
  'function settlementNonce(bytes32 postId, bytes32 paywallKey, bytes32 purchaseId, bytes32 checkoutId, address creator, address payer, uint256 value, uint256 validAfter, uint256 validBefore) view returns (bytes32)',
]);

function getRequiredExtra(requirements: PaymentRequirements, key: string): string {
  const value = requirements.extra?.[key];
  if (typeof value !== 'string' || !value) {
    throw new Error(`Missing Boutlet payment requirement field: ${key}`);
  }
  return value;
}

function parseEip155ChainId(network: string): number {
  const [namespace, reference] = network.split(':');
  const chainId = Number(reference);

  if (namespace !== 'eip155' || !reference || !Number.isSafeInteger(chainId)) {
    throw new Error(`Unsupported Boutlet x402 network: ${network}`);
  }

  return chainId;
}

function toId32(value: string): Hex {
  return keccak256(toHex(value));
}

/**
 * Boutlet의 RevenueRouter 정산 규약에 맞는 x402 client scheme.
 *
 * 공식 exact scheme과 달리 Router에서 결정론적 nonce를 조회하고
 * EIP-3009 ReceiveWithAuthorization 메시지를 서명한다.
 */
export class BoutletExactEvmScheme implements SchemeNetworkClient {
  readonly scheme = BOUTLET_SCHEME;

  constructor(
    private readonly signer: X402EvmSigner,
    private readonly chain: Chain,
    private readonly transport: Transport,
  ) {}

  async createPaymentPayload(
    x402Version: number,
    requirements: PaymentRequirements,
  ): Promise<PaymentPayloadResult> {
    if (x402Version !== BOUTLET_X402_VERSION) {
      throw new Error(`Unsupported Boutlet x402 version: ${x402Version}`);
    }
    if (requirements.scheme !== this.scheme) {
      throw new Error(`Unsupported Boutlet x402 scheme: ${requirements.scheme}`);
    }

    const chainId = parseEip155ChainId(requirements.network);
    if (chainId !== this.chain.id) {
      throw new Error(
        `Boutlet x402 chain mismatch: expected ${this.chain.id}, received ${chainId}`,
      );
    }

    const authorizationType = getRequiredExtra(requirements, 'authorizationType');
    const nonceScheme = getRequiredExtra(requirements, 'nonceScheme');
    const routerVersion = requirements.extra?.routerVersion ?? 1;
    if (routerVersion !== 1 && routerVersion !== 2) {
      throw new Error(`Unsupported Boutlet router version: ${routerVersion}`);
    }
    if (authorizationType !== BOUTLET_AUTHORIZATION_TYPE) {
      throw new Error(`Unsupported Boutlet authorization type: ${authorizationType}`);
    }
    if (
      nonceScheme !==
      (routerVersion === 2 ? BOUTLET_NONCE_SCHEME_V2 : BOUTLET_NONCE_SCHEME_V1)
    ) {
      throw new Error(`Unsupported Boutlet nonce scheme: ${nonceScheme}`);
    }

    const postId = getRequiredExtra(requirements, 'postId');
    const paywallKey = getRequiredExtra(requirements, 'paywallKey');
    const purchaseId = getRequiredExtra(requirements, 'purchaseId');
    const checkoutId =
      routerVersion === 2 ? getRequiredExtra(requirements, 'checkoutId') : null;
    const creator = getAddress(getRequiredExtra(requirements, 'creator')) as Address;
    const tokenName = getRequiredExtra(requirements, 'name');
    const tokenVersion = getRequiredExtra(requirements, 'version');

    const payer = getAddress(this.signer.address);
    const router = getAddress(requirements.payTo);
    const token = getAddress(requirements.asset);
    const value = BigInt(requirements.amount);
    const timeoutSeconds = BigInt(requirements.maxTimeoutSeconds);
    if (value <= 0n) {
      throw new Error('Boutlet payment amount must be greater than zero');
    }
    if (timeoutSeconds <= 0n) {
      throw new Error('Boutlet payment timeout must be greater than zero');
    }

    const publicClient = createPublicClient({
      chain: this.chain,
      transport: this.transport,
    });
    const latestBlock = await publicClient.getBlock({ blockTag: 'latest' });
    const validAfter =
      latestBlock.timestamp > CHAIN_TIMESTAMP_SKEW_SECONDS
        ? latestBlock.timestamp - CHAIN_TIMESTAMP_SKEW_SECONDS
        : 0n;
    const validityWindow =
      timeoutSeconds > CHAIN_TIMESTAMP_SKEW_SECONDS
        ? timeoutSeconds - CHAIN_TIMESTAMP_SKEW_SECONDS
        : timeoutSeconds;
    const defaultValidBefore = latestBlock.timestamp + validityWindow;
    const expiresAt = requirements.extra?.authorizationExpiresAt;
    let cap = defaultValidBefore;
    if (expiresAt !== undefined) {
      if (typeof expiresAt !== 'string' || !/^\d+$/.test(expiresAt))
        throw new Error('Invalid payment authorization expiry');
      cap = BigInt(expiresAt);
    }
    const validBefore = cap < defaultValidBefore ? cap : defaultValidBefore;
    if (validBefore <= latestBlock.timestamp)
      throw new Error('Payment authorization has expired');

    // Router와 동일한 입력으로 nonce를 계산해 결제 시도를 post/paywall/purchase에
    // 결속시킨다. 임의 nonce를 사용하는 공식 exact scheme과의 핵심 차이점이다.
    const nonce = (await publicClient.readContract({
      address: router,
      abi: routerVersion === 2 ? REVENUE_ROUTER_V2_ABI : REVENUE_ROUTER_V1_ABI,
      functionName: 'settlementNonce',
      args: [
        toId32(postId),
        toId32(paywallKey),
        toId32(purchaseId),
        ...(checkoutId ? [toId32(checkoutId)] : []),
        creator,
        payer,
        value,
        validAfter,
        validBefore,
      ],
    } as never)) as Hex;

    const authorization = {
      from: payer,
      to: router,
      value: value.toString(),
      validAfter: validAfter.toString(),
      validBefore: validBefore.toString(),
      nonce,
    };

    const signature = await this.signer.signTypedData({
      domain: {
        name: tokenName,
        version: tokenVersion,
        chainId,
        verifyingContract: token,
      },
      types: RECEIVE_WITH_AUTHORIZATION_TYPES,
      primaryType: BOUTLET_AUTHORIZATION_TYPE,
      message: {
        from: payer,
        to: router,
        value,
        validAfter,
        validBefore,
        nonce,
      },
    });

    return {
      x402Version,
      payload: {
        authorization,
        signature,
      },
    };
  }
}
