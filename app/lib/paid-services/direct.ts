import { type Address, type Hex, keccak256, sha256, stringToHex } from 'viem';

import { ServiceApiError } from './client';
import { serviceResourcePath } from './paths';
import { type ServiceChallenge, validatedServiceAuthorization } from './payment';
import type { ServicePlanDto, ServiceWorkspace } from './types';

const scheme = 'boutlet-service-escrow-v1';
const identifier = /^[A-Za-z0-9_-]{1,64}$/;
export type DirectBody = {
  serviceVersionId: string;
  planId: string;
  locale: string;
  input: Record<string, unknown>;
  payerAddress: Address;
};
export type DirectStatus = {
  requestId: string;
  orderId: string;
  statusUrl: string;
  resultUrl: string | null;
  workspace?: ServiceWorkspace | null;
  paymentPhase?:
    | 'awaiting_signature'
    | 'signed'
    | 'submitted'
    | 'mined'
    | 'confirmed'
    | 'expired'
    | 'failed';
  depositTxHash?: string | null;
  refundStatus?: string | null;
  paymentStatus:
    | 'payment_required'
    | 'payment_confirming'
    | 'funded'
    | 'expired'
    | 'failed';
  runStatus: string | null;
  runId: string | null;
  resultId: string | null;
};
type Requirement = {
  scheme: string;
  network: string;
  amount: string;
  asset: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: Pick<ServiceChallenge, 'terms' | 'typedData' | 'authorization'> & {
    paymentFlow: string;
    requestId: string;
    orderId: string;
    subject: string;
    requestSalt: string;
    expiresAt?: string;
    termsSnapshot: Record<string, unknown> & {
      direct: {
        scheme: string;
        method: string;
        path: string;
        requestId: string;
        commitment: string;
      };
    };
  };
};

export function encodePaymentHeader(value: unknown) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, sorted(record[key])]),
    );
  }
  return value;
}

function digest(value: unknown) {
  return sha256(stringToHex(JSON.stringify(sorted(value))));
}

function validId(value: unknown) {
  return typeof value === 'string' && identifier.test(value);
}

export function directPublished(status?: DirectStatus | null) {
  return (
    status?.paymentStatus === 'funded' &&
    (status.workspace?.status === 'PUBLISHED' || status.runStatus === 'succeeded')
  );
}

export function hasSavedResult(status?: DirectStatus | null) {
  return !!(
    status?.paymentStatus === 'funded' &&
    status.runStatus === 'succeeded' &&
    validId(status.resultId) &&
    status.resultUrl
  );
}

export function waitingForRefund(status?: DirectStatus | null) {
  return (
    !!status?.workspace &&
    ['FAILED', 'EXPIRED'].includes(status.workspace.status) &&
    status.refundStatus !== 'refunded' &&
    status.paymentStatus === 'funded'
  );
}

export function directFailed(status?: DirectStatus | null) {
  return !!(
    status &&
    (['expired', 'failed'].includes(status.paymentStatus) ||
      status.workspace?.status === 'EXPIRED' ||
      status.workspace?.status === 'FAILED' ||
      ['failed', 'failed_final', 'canceled', 'cancelled'].includes(status.runStatus))
  );
}

function readStatus(value: DirectStatus, expectedId?: string): DirectStatus {
  if (
    !validId(value?.requestId) ||
    !validId(value.orderId) ||
    (expectedId && value.requestId !== expectedId) ||
    !['payment_required', 'payment_confirming', 'funded', 'expired', 'failed'].includes(
      value.paymentStatus,
    ) ||
    (value.runId != null && !validId(value.runId)) ||
    (value.resultId != null && !validId(value.resultId))
  )
    throw new Error('INVALID_SERVICE_RESPONSE');
  return value;
}

/** The browser only follows paths derived from local request IDs, never URLs from a quote. */
export async function postDirect(
  serviceId: string,
  body: DirectBody,
  key: string,
  signature?: string,
  signal?: AbortSignal,
) {
  const path = `x402/services/${serviceId}/runs`;
  const response = await fetch(serviceResourcePath(path), {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
      ...(signature ? { 'Payment-Signature': signature } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  const terminal =
    response.status === 409 && ['failed', 'expired'].includes(data?.paymentStatus);
  if (!response.ok && !terminal && (response.status !== 402 || signature))
    throw new ServiceApiError(
      response.status,
      data?.error?.code ?? 'SERVICE_UNAVAILABLE',
      null,
      response.headers.get('Retry-After'),
    );
  return {
    status: readStatus(data),
    required:
      response.status === 402 ? (response.headers.get('Payment-Required') ?? '') : null,
  };
}

export async function getDirectStatus(requestId: string, signal?: AbortSignal) {
  const response = await fetch(
    serviceResourcePath(`x402/service-requests/${requestId}`),
    {
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal,
      headers: { Accept: 'application/json' },
    },
  );
  if (!response.ok)
    throw new ServiceApiError(response.status, 'SERVICE_STATUS_UNAVAILABLE', null);
  return {
    status: readStatus(await response.json(), requestId),
    retryMs: Math.min(
      60_000,
      Math.max(1_000, (Number(response.headers.get('Retry-After')) || 3) * 1000),
    ),
  };
}

export function verifyDirectQuote(
  header: string,
  status: DirectStatus,
  serviceId: string,
  viewerId: string,
  body: DirectBody,
  plan: ServicePlanDto,
  now = Date.now(),
) {
  if (!header || header.length > 16_384) throw new Error('INVALID_SERVICE_QUOTE');
  const quote = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(atob(header), (c) => c.charCodeAt(0)),
    ),
  );
  const path = `/api/x402/services/${serviceId}/runs`;
  const resource = new URL(quote.resource.url);
  const accepted: Requirement = quote.accepts?.[0];
  const extra = accepted?.extra;
  const direct = extra?.termsSnapshot?.direct;
  const subject = 'account:' + viewerId;
  if (
    quote.x402Version !== 2 ||
    quote.accepts.length !== 1 ||
    !(
      resource.protocol === 'https:' ||
      (resource.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(resource.hostname))
    ) ||
    resource.pathname !== path ||
    resource.username ||
    resource.password ||
    resource.search ||
    resource.hash ||
    !Number.isInteger(accepted.maxTimeoutSeconds) ||
    accepted.maxTimeoutSeconds < 1 ||
    accepted.maxTimeoutSeconds > 300 ||
    accepted.scheme !== scheme ||
    accepted.network !== `eip155:${plan.chainId}` ||
    accepted.amount !== plan.priceAtomic ||
    accepted.asset.toLowerCase() !== plan.tokenAddress.toLowerCase() ||
    !plan.escrowAddress ||
    accepted.payTo.toLowerCase() !== plan.escrowAddress.toLowerCase() ||
    body.planId !== plan.id ||
    extra.paymentFlow !== 'upfront' ||
    extra.requestId !== status.requestId ||
    extra.orderId !== status.orderId ||
    extra.subject !== subject ||
    !/^[0-9a-f]{64}$/.test(extra.requestSalt) ||
    direct?.scheme !== scheme ||
    direct.method !== 'POST' ||
    direct.path !== path ||
    direct.requestId !== status.requestId ||
    direct.commitment !==
      digest({
        ...body,
        serviceId,
        payerAddress: body.payerAddress.toLowerCase(),
        resultKeyHash: null,
        salt: extra.requestSalt,
        subject,
      }).slice(2) ||
    extra.terms.termsHash !== digest(extra.termsSnapshot) ||
    extra.terms.sliceId !==
      keccak256(stringToHex('boutlet:paid-service:slice:' + status.orderId))
  )
    throw new Error('INVALID_SERVICE_QUOTE');
  const order = { ...plan, id: status.orderId, escrowAddress: plan.escrowAddress };
  const challenge: ServiceChallenge = {
    state: 'SIGNATURE_REQUIRED',
    orderId: status.orderId,
    attemptId: status.requestId,
    terms: extra.terms,
    typedData: extra.typedData,
    authorization: extra.authorization,
    expiresAt:
      extra.expiresAt ??
      new Date(Number(extra.authorization.validBefore) * 1000).toISOString(),
  };
  validatedServiceAuthorization(order, body.payerAddress, challenge, now);
  return {
    order,
    challenge,
    signatureHeader: (signature: Hex) =>
      encodePaymentHeader({ x402Version: 2, accepted, payload: { signature } }),
  };
}

export type SignedDelivery = {
  body: DirectBody;
  key: string;
  header: string;
  requestId: string;
  expires: number;
};

/** A lost POST may be replayed only with its original authorization, after an owner-scoped GET. */
export async function reconcileDirectRun(
  serviceId: string,
  requestId: string,
  replay: SignedDelivery | null,
  signal?: AbortSignal,
) {
  const result = await getDirectStatus(requestId, signal);
  if (
    result.status.paymentStatus !== 'payment_required' ||
    !replay ||
    replay.requestId !== requestId ||
    Date.now() >= replay.expires
  )
    return result;
  const paid = await postDirect(
    serviceId,
    replay.body,
    replay.key,
    replay.header,
    signal,
  );
  if (paid.status.requestId !== requestId) throw new Error('INVALID_SERVICE_RESPONSE');
  return { ...result, status: paid.status };
}
