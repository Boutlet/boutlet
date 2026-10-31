import { getLocalizedSitePath, stripSitePathLanguage } from '~/lib/i18n/site-path';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import { userProfilePath } from '~/lib/users/user-profile.types';

/*
 * Boutlet React Native 앱 하단 탭의 `web-action`을 웹 라우트와 연결하는 계약.
 *
 * 앱은 웹을 WebView로 띄운다. 하단 탭(홈, 탐색, 채널, 알림, 마이페이지)은 `destinations.ts`에서
 * `type: 'web-action'`으로 정의되어 있고, 눌러도 앱이 URL을 직접 바꾸지 않는다.
 * 대신 WebView 문서에 커스텀 이벤트를 주입하고, 이동은 이 웹앱이 처리한다.
 *
 * 1. 문서 로드가 끝나면 앱이 `boutlet:request-mobile-bar` 이벤트를 보낸다.
 * 2. 웹은 `window.ReactNativeWebView.postMessage`로 아래 JSON을 돌려준다.
 *      { "type": "boutlet:mobile-bar", "ready": true, "tab": "<MobileTab>",
 *        "language": "<ko | en | ja>", "labels": { "home": "…", … },
 *        "theme": "<light | dark>" }
 *    `tab`은 `home | explore | channels | notifications | profile` 중 하나여야 한다.
 *    `language`와 `labels`는 웹에서 확정한 UI 언어/사이드 메뉴 문구다.
 *    `theme`은 현재 웹 테마이고, 확정되지 않은 경우 생략한다.
 *    예전 앱은 추가 필드를 무시한다. 탐색 탭은 업데이트된 앱에서 지원한다.
 *    값이 다르거나 `ready`가 true가 아니면 앱은 탭 입력을 적용하지 않고,
 *    15초 동안 준비가 안 되면 "메뉴를 열 수 없습니다"를 띄운다.
 *    `ready: false`는 그 대기를 다시 거는 신호라 여기서는 보내지 않는다.
 * 3. 준비가 끝난 뒤 탭을 누르면 앱이 `boutlet:select-mobile-tab` 이벤트를 보낸다.
 *      detail: { tab: "<MobileTab>" }
 *    웹이 이 탭에 해당하는 경로로 이동한다.
 * 4. 앱 하단의 선택 표시는 2번 메시지에 실어 보낸 `tab`만 본다.
 *    라우트가 바뀌면 맞는 탭을 다시 보내야 강조가 현재 페이지를 따라간다.
 *
 * `ReactNativeWebView`는 앱 WebView 안에만 있다. 일반 브라우저에서는
 * 송신 함수가 아무 것도 하지 않고, 위 이벤트도 오지 않는다.
 *
 * 네이티브 쪽 구현: `src/lib/web-navigation.ts`의 `getMobileTabScript`,
 * `src/components/boutlet-webview.tsx`의 `onMessage`.
 */

export const MOBILE_TABS = [
  'home',
  'explore',
  'channels',
  'notifications',
  'profile',
] as const;

export type MobileTab = (typeof MOBILE_TABS)[number];

/** 앱이 탭을 눌렀을 때 WebView에 주입하는 이벤트. `detail.tab`이 목적지다. */
export const SELECT_MOBILE_TAB_EVENT = 'boutlet:select-mobile-tab';

/**
 * 앱이 문서 로드 직후 보내는 이벤트. 이 이벤트에 답해야 이후의
 * `boutlet:select-mobile-tab` 주입이 시작된다.
 */
export const REQUEST_MOBILE_BAR_EVENT = 'boutlet:request-mobile-bar';

/** 웹 → 앱 준비/선택 탭 메시지의 `type`. */
export const MOBILE_BAR_MESSAGE_TYPE = 'boutlet:mobile-bar';

/** Web → native unread count for the in-app notification icon only. */
export const NOTIFICATION_BADGE_MESSAGE_TYPE = 'boutlet:notification-badge';

export function isMobileTab(value: unknown): value is MobileTab {
  return MOBILE_TABS.some((tab) => tab === value);
}

type NativeWebViewBridge = {
  postMessage: (message: string) => void;
};

function nativeWebView(): NativeWebViewBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as Window & { ReactNativeWebView?: NativeWebViewBridge })
    .ReactNativeWebView;
  if (!bridge || typeof bridge.postMessage !== 'function') return null;
  return bridge;
}

/** Do not attach native-only scroll listeners in ordinary browsers. */
export function hasNativeMobileBarBridge(): boolean {
  return nativeWebView() !== null;
}

export type MobileTabLabels = Record<MobileTab, string>;

/** Context provider 밖의 루트에서도 서버가 확정한 웹 UI 언어를 그대로 쓴다. */
export function mobileBarCopy(language?: string) {
  const locale = uiLanguage(language);
  const ui = createUiTranslator(locale);
  const labels: MobileTabLabels = {
    home: ui('shell.home_13a46'),
    explore: ui('shell.explore_f1357'),
    channels: ui('shell.channels_0bbf7'),
    notifications: ui('shell.notifications_e29d1'),
    profile: ui('shell.myPage_f5c32'),
  };
  return { language: locale, labels };
}

/**
 * 앱에 "모바일 탭을 받아도 된다"와 현재 탭/웹 UI 문구를 함께 알린다.
 * 브라우저(브리지 없음)에서는 호출해도 효과가 없다.
 */
export function postMobileBarReady(
  tab: MobileTab,
  language?: string,
  theme?: 'light' | 'dark' | null,
) {
  nativeWebView()?.postMessage(
    JSON.stringify({
      type: MOBILE_BAR_MESSAGE_TYPE,
      ready: true,
      tab,
      ...mobileBarCopy(language),
      ...(theme === 'light' || theme === 'dark' ? { theme } : {}),
    }),
  );
}

/** Only the count crosses the bridge; account/session details remain in the web. */
export function postNativeNotificationBadge(unreadCount: number) {
  if (!Number.isSafeInteger(unreadCount) || unreadCount < 0) return;
  nativeWebView()?.postMessage(
    JSON.stringify({ type: NOTIFICATION_BADGE_MESSAGE_TYPE, unreadCount }),
  );
}

/** Main-root scrolling controls the native bar without remounting the WebView. */
export function postMobileBarVisibility(visible: boolean) {
  if (typeof visible !== 'boolean') return;
  nativeWebView()?.postMessage(
    JSON.stringify({ type: 'boutlet:mobile-bar-visibility', visible }),
  );
}

/** 앱이 주입한 select 이벤트에서 탭 이름을 꺼낸다. 계약 밖 값은 null. */
export function mobileTabFromEvent(event: Event): MobileTab | null {
  if (!(event instanceof CustomEvent)) return null;
  const tab = (event.detail as { tab?: unknown } | null)?.tab;
  return isMobileTab(tab) ? tab : null;
}

function normalizePathname(pathname: string): string {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    path = pathname;
  }
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

/** Matches post detail, excluding separately matched edit and connection-list routes. */
export function isPostDetailPathname(pathname: string): boolean {
  const segments = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '').split('/');
  if (
    (segments.length !== 3 && segments.length !== 4) ||
    segments[0] !== '' ||
    !segments[1] ||
    !segments[2] ||
    (segments.length === 4 && !segments[3])
  )
    return false;
  const decodeSegment = (value: string) => {
    try {
      return decodeURIComponent(value).toLowerCase();
    } catch {
      return value.toLowerCase();
    }
  };
  // Decode individual segments so an encoded slash inside postId remains one
  // route parameter. A malformed locale still belongs to the detail URL, even
  // when React Router renders its error boundary. UI locale prefixes do not apply.
  return (
    decodeSegment(segments[1]) === 'posts' &&
    (segments.length === 3 ||
      !['edit', 'connections'].includes(decodeSegment(segments[3])))
  );
}

/**
 * 현재 주소가 어떤 하단 탭에 속하는지.
 * 글쓰기와 내 활동 화면은 프로필 탭으로 분류하고, 글 상세 등 다른 주소는 null이다.
 * 호출하는 쪽이 이전에 보고한 탭을 유지해 강조가 홈으로 튀지 않게 한다.
 */
export function tabForPathname(
  pathname: string,
  profilePath: string | null,
): MobileTab | null {
  const path = normalizePathname(
    stripSitePathLanguage(pathname.split(/[?#]/, 1)[0]),
  ).replace(/^\/(?:en|ja|ko)(?=\/explore(?:\/|$))/, '');
  if (path === '/') return 'home';
  if (path === '/explore' || path.startsWith('/explore/')) return 'explore';
  if (path === '/channels' || path.startsWith('/channels/')) return 'channels';
  if (path === '/notifications') return 'notifications';
  if (path === '/compose' || path === '/activity') return 'profile';
  if (profilePath) {
    const profile = normalizePathname(profilePath);
    if (path === profile || path.startsWith(`${profile}/`)) return 'profile';
  }
  if (path.startsWith('/@')) return 'home';
  return null;
}

/**
 * `web-action` 탭이 이동할 경로.
 * 알림과 프로필은 로그인이 필요하다. 그때는 null을 반환하고,
 * 호출하는 쪽이 로그인 다이얼로그를 연다. 홈, 탐색, 채널은 항상 이동한다.
 */
export function pathForMobileTab(
  tab: MobileTab,
  user: { handle: string } | null,
  language?: string,
): string | null {
  switch (tab) {
    case 'home':
      return getLocalizedSitePath('/', uiLanguage(language));
    case 'explore':
      return '/explore';
    case 'channels':
      return '/channels';
    case 'notifications':
      return user ? '/notifications' : null;
    case 'profile':
      return user?.handle ? userProfilePath(user.handle) : null;
  }
}
