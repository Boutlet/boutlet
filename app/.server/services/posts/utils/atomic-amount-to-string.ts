/** Atomic database amounts are scale-zero Decimals; toFixed avoids exponent notation. */
export function atomicAmountToString(
  value: bigint | { toFixed(decimalPlaces: number): string },
): string {
  return typeof value === 'bigint' ? value.toString() : value.toFixed(0);
}
