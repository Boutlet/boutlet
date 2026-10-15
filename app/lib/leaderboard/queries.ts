import type { LeaderboardQuery } from './types';

/** Bound URL state before it reaches the database; identity always comes from the session. */
export function parseLeaderboardQuery(params: URLSearchParams): LeaderboardQuery | null {
  if (['season', 'view', 'page'].some((key) => params.getAll(key).length > 1))
    return null;
  const season = params.get('season') || null;
  const view = params.get('view') || 'all';
  const pageValue = params.get('page') || '1';
  if (season && (season.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(season)))
    return null;
  if (view !== 'all' && view !== 'nearby') return null;
  if (!/^[1-9]\d{0,6}$/.test(pageValue) || Number(pageValue) > 1_000_000) return null;
  // Legacy nearby links now open the first page of the overall leaderboard.
  return { season, view: 'all', page: view === 'nearby' ? 1 : Number(pageValue) };
}

/** Format ledger integers without losing even the smallest fractional unit. */
export function formatLeaderboardAmount(
  units: string,
  decimals: number,
  language: string,
): string {
  if (
    !/^\d+$/.test(units) ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 18
  )
    throw new RangeError('Invalid leaderboard amount');
  const normalized = BigInt(units)
    .toString()
    .padStart(decimals + 1, '0');
  const whole = decimals ? normalized.slice(0, -decimals) : normalized;
  const fraction = decimals ? normalized.slice(-decimals).replace(/0+$/, '') : '';
  const locale = language?.toLowerCase().split('-')[0];
  const format = new Intl.NumberFormat(
    locale === 'ko' || locale === 'ja' ? locale : 'en',
  );
  const integer = format.format(BigInt(whole));
  const decimal = format
    .formatToParts(1.1)
    .find((part) => part.type === 'decimal')?.value;
  return fraction ? `${integer}${decimal ?? '.'}${fraction}` : integer;
}
