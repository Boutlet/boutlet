/** Class selectors shared by structured data and the visible paywall boundaries. */
export const POST_PAID_CONTENT_CLASS = 'post-paid-content';
export const POST_PAID_BLOCK_CLASS = 'post-paid-block';

export type PublicPaywallPolicy = {
  scope?: string;
  freeUnlockEnabled?: boolean;
  freeUnlockAt?: string | Date | null;
  deletedAt?: string | Date | null;
};

type PublicAccessInput = {
  accessMode?: string | null;
  document?: { blocks?: readonly { type?: string; key?: string }[] } | null;
  paywallsByKey?: Record<string, PublicPaywallPolicy>;
  lockedPaywallsByKey?: Record<string, PublicPaywallPolicy>;
  /** Use the response's fetchedAt for both JSON-LD and its rendered document. */
  now: number;
};

/** Purchases and author privileges never make a paywall public. */
export function isPaywallPubliclyAccessible(
  paywall: PublicPaywallPolicy | undefined,
  now: number,
): boolean {
  if (!paywall || paywall.deletedAt || !paywall.freeUnlockEnabled) return false;
  const unlockAt = paywall.freeUnlockAt;
  const unlockTime =
    unlockAt instanceof Date ? unlockAt.getTime() : Date.parse(unlockAt ?? '');
  return Number.isFinite(now) && Number.isFinite(unlockTime) && unlockTime <= now;
}

export function getPostPublicAccess({
  accessMode,
  document,
  paywallsByKey,
  lockedPaywallsByKey,
  now,
}: PublicAccessInput): { isAccessibleForFree: boolean; paidCssSelectors: string[] } {
  if (!accessMode || accessMode === 'FREE') {
    return { isAccessibleForFree: true, paidCssSelectors: [] };
  }

  // An accessible resource may be a purchase; preserve its public schedule only.
  const paywalls = { ...lockedPaywallsByKey, ...paywallsByKey };
  if (accessMode === 'PREMIUM') {
    const postPaywalls = Object.values(paywalls).filter(
      (paywall) => paywall.scope === 'POST' && !paywall.deletedAt,
    );
    const isAccessibleForFree =
      postPaywalls.length > 0 &&
      postPaywalls.every((paywall) => isPaywallPubliclyAccessible(paywall, now));
    return {
      isAccessibleForFree,
      paidCssSelectors: isAccessibleForFree ? [] : [`.${POST_PAID_CONTENT_CLASS}`],
    };
  }

  if (accessMode === 'BLOCK_PAYWALL') {
    // Only paywalls actually present in the document are part of this work.
    // Missing/deleted metadata for a referenced block fails closed.
    const keys = document?.blocks
      ? document.blocks
          .filter((block) => block.type === 'paywall')
          .map((block) => block.key)
      : Object.keys(paywalls).filter((key) => paywalls[key].scope === 'BLOCK');
    const isAccessibleForFree =
      (document?.blocks !== undefined || keys.length > 0) &&
      keys.every((key) =>
        isPaywallPubliclyAccessible(key ? paywalls[key] : undefined, now),
      );
    return {
      isAccessibleForFree,
      paidCssSelectors: isAccessibleForFree ? [] : [`.${POST_PAID_BLOCK_CLASS}`],
    };
  }

  return { isAccessibleForFree: false, paidCssSelectors: [] };
}
