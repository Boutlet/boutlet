import { CRYPTO_RESEARCH_SLUG } from './channel';

/** Redis `DATA` DB: crypto-research 채널 글로벌 relatedAssets (SET, SMEMBERS로 조회) */
export const REDIS_KEY_CRYPTO_RESEARCH_RELATED_ASSETS = `channel:${CRYPTO_RESEARCH_SLUG}:related-assets`;
