// * 언어 설정
export const LANGUAGES = ['en-US', 'ko-KR', 'ja-JP'] as const;
export const DEFAULT_LANGUAGE = 'en-US'; // 기본 언어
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
export const COMMENTS_PAGE_SIZE = 40;
export const NOTIFICATIONS_PAGE_SIZE = 40;

// * Protected 리소스 TTL
export const PROTECTED_RESOURCE_TTL_SEC = 900; // 15분
