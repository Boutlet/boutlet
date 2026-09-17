/** The channels promoted on /channels, in their display order. */
export const CURATED_CHANNELS = [
  { slug: 'why-trending', category: '실시간 이슈' },
  { slug: 'crypto-research', category: '트레이딩' },
  { slug: 'ai-frontier', category: 'AI' },
  { slug: 'onchain-lounge', category: 'Web3 소식' },
  { slug: 'indie-launch', category: '새로운 프로젝트' },
  { slug: 'dev-hub', category: '개발' },
] as const;

export type CuratedChannelSlug = (typeof CURATED_CHANNELS)[number]['slug'];
