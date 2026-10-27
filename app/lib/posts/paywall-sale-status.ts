export type PaywallSaleFields = {
  saleEndsAt?: string | null;
  freeUnlockEnabled?: boolean;
  freeUnlockAt?: string | null;
};

function timestamp(value?: string | null) {
  const result = value ? Date.parse(value) : NaN;
  return Number.isFinite(result) ? result : undefined;
}

/** Presentation only. The server independently decides purchase and read access. */
export function getPaywallSaleState(sale: PaywallSaleFields = {}, now = Date.now()) {
  const endsAt = timestamp(sale.saleEndsAt);
  const opensAt = sale.freeUnlockEnabled ? timestamp(sale.freeUnlockAt) : undefined;
  const publicDue = opensAt !== undefined && opensAt <= now;
  const ended = endsAt !== undefined && endsAt <= now;
  const freeAfterSale =
    endsAt !== undefined && opensAt !== undefined && opensAt <= endsAt;
  const nextBoundary = [endsAt, opensAt]
    .filter((value): value is number => value !== undefined && value > now)
    .sort((a, b) => a - b)[0];
  return {
    state: publicDue
      ? ('public' as const)
      : ended
        ? ('ended' as const)
        : ('selling' as const),
    showDeadline: endsAt !== undefined && !freeAfterSale && !publicDue,
    nextBoundary,
  };
}
