export const maxPriceFractionDigits = 3;

/** Allow intermediate edits without rounding a monetary amount. */
export function isPriceInput(value: string, decimals = maxPriceFractionDigits) {
  const match = /^\d{0,78}(?:\.(\d*))?$/.exec(value);
  if (!match) return false;
  const fraction = match[1];
  return (
    fraction === undefined ||
    (decimals > 0 && fraction.length <= Math.min(decimals, maxPriceFractionDigits))
  );
}
