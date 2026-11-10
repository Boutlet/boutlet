/** Ranking policy shared with Server, WebApp and Worker. TESTNET must be selected explicitly. */
export type CurationFeedPolicy = 'curation-v1:MAINNET' | 'curation-v1:TESTNET';
export function curationFeedPolicy(
  sort: string,
  env: Record<string, string | undefined> = process.env,
): CurationFeedPolicy | null {
  if (sort !== 'recommended' || env.CURATION_FEED_ENABLED !== 'true') return null;
  const environment = env.CURATION_FEED_ENVIRONMENT === 'TESTNET' ? 'TESTNET' : 'MAINNET';
  return `curation-v1:${environment}`;
}
export const CURATION_FEED_MAX_BOOST = 2;
