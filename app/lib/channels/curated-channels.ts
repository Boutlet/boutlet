/** The channels promoted on /channels, in their display order. */
export const CURATED_CHANNELS = [
  { slug: 'why-trending', category: 'channels.trendingNow_30d44' },
  { slug: 'crypto-research', category: 'channels.trading_ef33b' },
  { slug: 'ai-frontier', category: 'AI' },
  { slug: 'onchain-lounge', category: 'channels.web3News_df06d' },
  { slug: 'indie-launch', category: 'channels.newProjects_6fea1' },
  { slug: 'dev-hub', category: 'channels.development_18b41' },
] as const;

export type CuratedChannelSlug = (typeof CURATED_CHANNELS)[number]['slug'];
