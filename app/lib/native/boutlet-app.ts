/**
 * 네이티브 앱 WebView가 User-Agent에 붙이는 표식.
 * `applicationNameForUserAgent="BoutletApp/1.0"`.
 */
export const BOUTLET_APP_USER_AGENT_TOKEN = 'BoutletApp/';

/** 이 요청이 앱 WebView에서 온 페이지 로드인지. 일반 브라우저는 false. */
export function isBoutletAppUserAgent(userAgent: string | null | undefined): boolean {
  return !!userAgent?.includes(BOUTLET_APP_USER_AGENT_TOKEN);
}
