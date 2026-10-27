import { readUtcDateTime } from '~/components/ui/primitives/date-picker/date-picker-value';

export type PaywallEditorSalePolicy = {
  saleEndsAt: string | null;
  freeUnlockAfterSale: boolean;
};

/** Empty is deliberately different from explicit unlimited: older saved policies
 * must survive an editor round-trip until the author changes these controls. */
export function parsePaywallSalePolicy(
  raw?: string,
): PaywallEditorSalePolicy | undefined {
  if (raw === undefined || raw === '') return undefined;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('paywall:invalid-sale-policy');
  const fields = value as Record<string, unknown>;
  if (
    typeof fields.freeUnlockAfterSale !== 'boolean' ||
    !(
      fields.saleEndsAt === null ||
      (typeof fields.saleEndsAt === 'string' && readUtcDateTime(fields.saleEndsAt))
    ) ||
    (fields.freeUnlockAfterSale && fields.saleEndsAt === null)
  )
    throw new Error('paywall:invalid-sale-policy');
  return {
    saleEndsAt:
      fields.saleEndsAt === null
        ? null
        : new Date(fields.saleEndsAt as string).toISOString(),
    freeUnlockAfterSale: fields.freeUnlockAfterSale,
  };
}

export function paywallSalePolicySignature(raw?: string): string {
  const policy = parsePaywallSalePolicy(raw);
  return policy ? JSON.stringify(policy) : '';
}

export function hydratePaywallSalePolicy(paywall: {
  saleEndsAt: string | null;
  freeUnlockEnabled: boolean;
  freeUnlockAt: string | null;
  freeUnlockDelaySec: number | null;
}): string {
  const at = paywall.saleEndsAt;
  if (at && !readUtcDateTime(at)) return '';
  const sameInstant = Boolean(
    at && paywall.freeUnlockAt && Date.parse(at) === Date.parse(paywall.freeUnlockAt),
  );
  // A historical independent delay is not a sale-end policy. Omitting the new
  // field preserves that schedule, reserve window and other legacy settings.
  if (
    paywall.freeUnlockDelaySec != null ||
    (paywall.freeUnlockEnabled && !sameInstant) ||
    (!paywall.freeUnlockEnabled && paywall.freeUnlockAt != null)
  )
    return '';
  return JSON.stringify({
    saleEndsAt: at ? new Date(at).toISOString() : null,
    freeUnlockAfterSale: paywall.freeUnlockEnabled && sameInstant,
  } satisfies PaywallEditorSalePolicy);
}

/** Applying unchanged settings preserves the original wire value, including
 * omitted legacy policy. New or deliberately edited settings are explicit. */
export function settingsSalePolicyJson({
  initial,
  changed,
  published,
  enabled,
  saleEndsAt,
  freeUnlockAfterSale,
}: {
  initial?: string;
  changed: boolean;
  published: boolean;
  enabled: boolean;
  saleEndsAt: string;
  freeUnlockAfterSale: boolean;
}): string {
  if (published || (!changed && initial !== undefined)) return initial ?? '';
  const raw = JSON.stringify({
    saleEndsAt: enabled ? saleEndsAt : null,
    freeUnlockAfterSale: enabled && freeUnlockAfterSale,
  });
  return paywallSalePolicySignature(raw);
}
