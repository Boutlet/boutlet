import type { Network } from '~/common/network';
import { NETWORK_EXPLORERS } from '~/common/network-explorer';
import type {
  BundlePaywallAccess,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';

export type PaywallAccessView =
  | { kind: 'author' }
  | { kind: 'purchased'; purchase: NonNullable<BundlePaywallAccess['purchase']> }
  | { kind: 'available' | 'public' };

/** Describes an already-authorized server bundle; never grants access. A gift, another form of access grant,
 * or a scheduled public unlock must not be rendered as a purchase receipt. */
export function getPaywallAccessView(
  paywall: DraftBundlePaywall,
  now = Date.now(),
): PaywallAccessView {
  const accesses = (paywall.accesses ?? []).filter(
    (access) =>
      access.isActive &&
      !access.revokedAt &&
      (!access.expiresAt || Date.parse(access.expiresAt) > now),
  );
  if (accesses.some((access) => access.grantType === 'AUTHOR')) return { kind: 'author' };
  const purchase = accesses.find(
    (access) => access.grantType === 'PURCHASE' && access.purchase,
  )?.purchase;
  if (purchase) return { kind: 'purchased', purchase };
  if (
    paywall.freeUnlockEnabled &&
    paywall.freeUnlockAt &&
    Date.parse(paywall.freeUnlockAt) <= now
  )
    return { kind: 'public' };
  return { kind: 'available' };
}

export function paywallTransactionHref(network: string, txHash: string | null) {
  const explorer = NETWORK_EXPLORERS[network as Network]?.tx;
  return explorer && txHash ? `${explorer}/${encodeURIComponent(txHash)}` : null;
}

export function formatPaywallDate(value: string | null, language: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
}
