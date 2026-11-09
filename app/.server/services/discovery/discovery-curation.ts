/** Ranking policy shared with Server, WebApp and Worker. Testnet never affects production ranking implicitly. */
export type CurationFeedPolicy = 'curation-v1:MAINNET' | 'curation-v1:TESTNET';
export function curationFeedPolicy(
  sort: string,
  env: Record<string, string | undefined> = process.env,
): CurationFeedPolicy | null {
  if (sort !== 'recommended' || env.CURATION_FEED_ENABLED !== 'true') return null;
  if (env.CURATION_FEED_ENVIRONMENT === 'TESTNET')
    return env.CURATION_TESTNET_FEED_ENABLED === 'true' ? 'curation-v1:TESTNET' : null;
  return 'curation-v1:MAINNET';
}
export const CURATION_FEED_MAX_BOOST = 2;
