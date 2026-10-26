import type { FetchJsonResult } from '~/lib/fetch';

import type { ProtectedPaywallContentResponse } from '../types/protected.types';
import type { X402PaymentStatus } from '../types/x402.types';

export class PaywallContentError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'PaywallContentError';
  }
}

/** A signed request may have settled even if its HTTP response was lost. */
export class PaywallPaymentPendingError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'PaywallPaymentPendingError';
  }
}

/** The server explicitly rejected the authorization before any successful transfer. */
export class PaywallPaymentRejectedError extends PaywallContentError {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message, 403);
    this.name = 'PaywallPaymentRejectedError';
  }
}

export class PaywallAccountChangedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaywallAccountChangedError';
  }
}

type ContentTarget = { postId: string; key: string };
type ContentResult = FetchJsonResult<ProtectedPaywallContentResponse, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const definitelyUnsettledReasons = new Set([
  'unsupported_x402_version',
  'unsupported_scheme',
  'unsupported_network',
  'asset_mismatch',
  'pay_to_must_be_revenue_router',
  'recipient_mismatch',
  'zero_amount',
  'amount_mismatch',
  'missing_binding_fields',
  'invalid_creator',
  'authorization_not_yet_valid',
  'authorization_expired',
  'validity_window_too_long',
  'invalid_signature',
  'invalid_settlement_nonce',
  'insufficient_balance',
  'transaction_reverted',
]);

function rejectedPaymentReason(response: ContentResult) {
  if (response.ok !== false || response.status !== 403) return;
  const error = isRecord(response.data) ? response.data.error : undefined;
  if (!isRecord(error) || typeof error.message !== 'string') return;
  const match = /^Payment (?:verification|settlement) failed: ([a-z_]+)$/.exec(
    error.message,
  );
  // A generic 4xx does not prove that nothing settled. In particular used nonce
  // and already-settled purchase responses must keep the recovery-only guard.
  return match && definitelyUnsettledReasons.has(match[1]) ? match[1] : undefined;
}

/** Reject error/empty JSON responses instead of showing a false purchase success. */
export function requirePaywallContent(
  response: ContentResult,
  target: ContentTarget,
  message: string,
): ProtectedPaywallContentResponse {
  if (response.ok === false) throw new PaywallContentError(message, response.status);
  const data = response.data;
  const paywall = data?.paywallsByKey?.[target.key];
  if (
    !isRecord(data?.filesById) ||
    !isRecord(data?.codeHtmlsById) ||
    !isRecord(data?.paywallsByKey) ||
    !isRecord(paywall) ||
    paywall.key !== target.key ||
    paywall.postId !== target.postId
  ) {
    throw new PaywallContentError(message, response.status);
  }
  return data;
}

/**
 * The unsigned request checks access first; existing access never opens a wallet.
 * Once a signed request has been sent, recovery only checks access and never signs
 * a second payment. The caller keeps a retry-content action for uncertain results.
 */
export async function runPaywallPayment({
  target,
  request,
  sign,
  assertCurrent,
  onStatus,
  unavailableMessage,
  pendingMessage,
  allowPayment = true,
  onSettlementRequested = () => {},
  onSettlementRejected = () => {},
}: {
  target: ContentTarget;
  request: (signature?: string) => Promise<ContentResult>;
  sign: (response: Extract<ContentResult, { ok: false }>) => Promise<string>;
  assertCurrent: () => void;
  onStatus: (status: X402PaymentStatus) => void;
  unavailableMessage: string;
  pendingMessage: string;
  allowPayment?: boolean;
  onSettlementRequested?: () => void;
  onSettlementRejected?: () => void;
}): Promise<ProtectedPaywallContentResponse> {
  assertCurrent();
  const initial = await request();
  assertCurrent();
  if (initial.ok === true) {
    return requirePaywallContent(initial, target, unavailableMessage);
  }
  if (initial.status !== 402) {
    throw new PaywallContentError(unavailableMessage, initial.status);
  }
  if (!allowPayment) throw new PaywallPaymentPendingError(pendingMessage);

  const signature = await sign(initial);
  assertCurrent();
  onStatus('settle');
  onSettlementRequested();
  try {
    const paid = await request(signature);
    assertCurrent();
    const rejectedReason = rejectedPaymentReason(paid);
    if (rejectedReason) {
      throw new PaywallPaymentRejectedError(unavailableMessage, rejectedReason);
    }
    return requirePaywallContent(paid, target, unavailableMessage);
  } catch (cause) {
    // Do not request protected data under a newly selected application account.
    assertCurrent();
    if (cause instanceof PaywallPaymentRejectedError) {
      onSettlementRejected();
      throw cause;
    }
    try {
      const recovered = await request();
      assertCurrent();
      return requirePaywallContent(recovered, target, unavailableMessage);
    } catch {
      assertCurrent();
      throw new PaywallPaymentPendingError(pendingMessage, cause);
    }
  }
}

type PendingPayment = {
  promise: Promise<ProtectedPaywallContentResponse>;
  status: X402PaymentStatus;
  listeners: Set<(status: X402PaymentStatus) => void>;
};

/** Shared by all mounted cards in one QueryClient, keyed by viewer/session/section. */
export function createPaywallPaymentCoordinator() {
  const pending = new Map<string, PendingPayment>();
  // Kept separately from in-flight tasks so remounting a card cannot start a
  // second payment while the first signed request still needs confirmation.
  const unconfirmed = new Set<string>();
  return {
    needsConfirmation(key: string) {
      return unconfirmed.has(key);
    },
    markUnconfirmed(key: string) {
      unconfirmed.add(key);
    },
    confirmAccess(key: string) {
      unconfirmed.delete(key);
    },
    confirmNotSettled(key: string) {
      unconfirmed.delete(key);
    },
    run(
      key: string,
      task: (
        onStatus: (status: X402PaymentStatus) => void,
      ) => Promise<ProtectedPaywallContentResponse>,
      onStatus: (status: X402PaymentStatus) => void,
    ) {
      const existing = pending.get(key);
      if (existing) {
        existing.listeners.add(onStatus);
        onStatus(existing.status);
        return existing.promise;
      }
      const entry: PendingPayment = {
        promise: undefined!,
        status: 'idle',
        listeners: new Set([onStatus]),
      };
      const publish = (status: X402PaymentStatus) => {
        entry.status = status;
        entry.listeners.forEach((listener) => listener(status));
      };
      // Register synchronously before the task starts so rapid or cross-card clicks
      // share both the wallet request and the one toast owned by this task.
      entry.promise = Promise.resolve()
        .then(() => task(publish))
        .finally(() => {
          publish('idle');
          pending.delete(key);
          entry.listeners.clear();
        });
      pending.set(key, entry);
      return entry.promise;
    },
  };
}

export function isWalletRequestCancelled(error: unknown): boolean {
  let current = error;
  const seen = new Set<unknown>();
  while (isRecord(current) && !seen.has(current)) {
    seen.add(current);
    if (
      current.code === 4001 ||
      current.code === 'ACTION_REJECTED' ||
      (typeof current.message === 'string' &&
        /user rejected|user denied|request rejected|connection request cancelled/i.test(
          current.message,
        ))
    ) {
      return true;
    }
    current = current.cause;
  }
  return false;
}
