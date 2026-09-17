export const CURATED_CHANNEL_POST_LIMIT = 6;

/** The channels promoted on /channels, in their display order. */
export const CURATED_CHANNELS = [
  { slug: 'why-trending', category: '실시간 이슈' },
  { slug: 'crypto-research', category: '트레이딩' },
  { slug: 'ai-frontier', category: 'AI' },
  { slug: 'indie-launch', category: '프로젝트' },
  { slug: 'dev-hub', category: '개발' },
  { slug: 'onchain-lounge', category: 'Web3' },
] as const;

export type CuratedChannelSlug = (typeof CURATED_CHANNELS)[number]['slug'];

export function getCuratedChannelSlug(value: string | null): CuratedChannelSlug {
  return (
    CURATED_CHANNELS.find((channel) => channel.slug === value)?.slug ??
    CURATED_CHANNELS[0].slug
  );
}
