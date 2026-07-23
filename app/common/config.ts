import { Network } from './network';

// * 언어 설정
export const LANGUAGES = ['en-US', 'ja-JP', 'ko-KR'] as const;
export const DEFAULT_LANGUAGE = 'ko-KR'; // 기본 언어
export enum Language {
  EN = 'en',
  KO = 'ko',
  JA = 'ja',
}

// * 통화 설정
export enum Currency {
  USD = 'USD',
  KRW = 'KRW',
  JPY = 'JPY',
}
export const DEFAULT_CURRENCY = Currency.USD; // 기본 통화

// * 사이드바 패널 너비 (단위: px)
export const MIN_PANEL_WIDTH = 360;
export const MAX_PANEL_WIDTH = 840;
export const DEFAULT_SIDE_PANEL_WIDTH = 460;

// * 한번에 불러오는 사이즈
export const NOTIFICATIONS_PAGE_SIZE = 40;

// * x402 결제 토큰
export enum PayableToken {
  T_USDC = 'tUSDC',
  // USDC = 'USDC',
  // USDT = 'USDT',
}

// * x402 결제 네트워크
export const PayableNetworks = [Network.GIWA_SEPOLIA] as const;

// * Protected 리소스 TTL
export const PROTECTED_RESOURCE_TTL_SEC = 900; // 15분

// * 채널 슬러그
export const CRYPTO_RESEARCH_SLUG = 'crypto-research';
export const CRYPTO_NEWS_SLUG = 'crypto-news';
export const BUG_BOUNTY_SLUG = 'bug-bounty';

// * Feed 메인 밴 채널 슬러그
export const FEED_MAIN_BANNED_CHANNEL_SLUGS: string[] = [
  /* BUG_BOUNTY_SLUG */
] as const;

// * Feed 메인 아티클만 조회 채널 슬러그
export const FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS: string[] = [
  // CRYPTO_RESEARCH_SLUG,
] as const;

// * 기본 프로필 색상
export const DEFAULT_PROFILE_COLORS = [
  '#2563EB', // blue
  '#7C3AED', // violet
  '#DB2777', // pink
  '#DC2626', // red
  '#EA580C', // orange
  '#CA8A04', // yellow-ish
  '#16A34A', // green
  '#059669', // emerald
  '#0891B2', // cyan
  '#4F46E5', // indigo
] as const;
