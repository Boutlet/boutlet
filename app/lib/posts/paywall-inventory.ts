export type PaywallInventory = {
  maxSupply: number;
  available: number;
  sold: number;
};

/** Omitted and null values are supported during a rolling deployment. */
export function parsePaywallInventory(value: unknown): PaywallInventory | null {
  if (!value || typeof value !== 'object') return null;
  const { maxSupply, available, sold } = value as Partial<PaywallInventory>;
  if (
    typeof maxSupply !== 'number' ||
    !Number.isInteger(maxSupply) ||
    maxSupply < 1 ||
    typeof available !== 'number' ||
    !Number.isInteger(available) ||
    available < 0 ||
    typeof sold !== 'number' ||
    !Number.isInteger(sold) ||
    sold < 0 ||
    available > Math.max(0, maxSupply - sold)
  )
    return null;
  return { maxSupply, available, sold };
}

export function getPaywallInventoryState(inventory: PaywallInventory) {
  if (inventory.sold >= inventory.maxSupply) return 'soldOut';
  return inventory.available > 0 ? 'available' : 'reserved';
}
