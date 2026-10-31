import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useNativeMobileBarVisibility } from '~/hooks/use-native-mobile-bar-visibility';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useTheme } from '~/hooks/use-theme';
import {
  type MobileTab,
  mobileTabFromEvent,
  pathForMobileTab,
  postMobileBarReady,
  REQUEST_MOBILE_BAR_EVENT,
  SELECT_MOBILE_TAB_EVENT,
  tabForPathname,
} from '~/lib/native/mobile-navigation';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

/**
 * 앱 하단 탭(`web-action`)을 웹 라우트 이동으로 처리한다.
 *
 * 루트에서 한 번만 호출한다. 등록 페이지는 앱 셸 밖에 있어서,
 * 레이아웃이 아니라 루트에 두어야 그 화면에서도 탭이 동작한다.
 *
 * 준비 메시지를 마운트 직후 보내는 이유: 앱은 네이티브 `onLoadEnd`에서
 * `boutlet:request-mobile-bar`를 던지는데, 그 시점이 React hydration보다
 * 빠를 수 있다. 리스너가 아직 없으면 그 이벤트는 사라지고, 탭 입력은
 * 15초 뒤 실패 알림으로 끝난다. 마운트될 때 먼저 준비 완료를 보내면
 * 앱이 대기 중이던 탭을 이어서 주입한다.
 */
export function useNativeMobileNavigation() {
  const navigate = useNavigate();
  const { pathname, key: locationKey } = useLocation();
  useNativeMobileBarVisibility(locationKey, pathname);
  const root = useRootLoaderData();
  const user = root?.user ?? null;
  const language = root?.lang;
  const [theme] = useTheme();
  const profilePath = user?.handle ? userProfilePath(user.handle) : null;
  // 탭에 속하지 않는 주소에서는 마지막으로 알려진 탭을 유지한다.
  const reportedTab = useRef<MobileTab>('home');

  useEffect(() => {
    const matched = tabForPathname(pathname, profilePath);
    const tab = matched ?? reportedTab.current;
    reportedTab.current = tab;
    postMobileBarReady(tab, language, theme);
  }, [pathname, profilePath, language, theme]);

  useEffect(() => {
    function onRequestBar() {
      postMobileBarReady(reportedTab.current, language, theme);
    }

    function onSelectTab(event: Event) {
      const tab = mobileTabFromEvent(event);
      if (!tab) return;

      const destination = pathForMobileTab(tab, user, language);
      // 로그인 전 알림/프로필은 페이지를 바꾸지 않는다.
      // 선택 표시도 현재 화면에 남겨 둔다.
      if (!destination) {
        openLoginDialog();
        return;
      }

      // 같은 주소를 다시 push하면 뒤로 가기가 중복된다.
      // 재탭은 선택 표시만 갱신하면 된다.
      const currentPathname =
        tab === 'home' ? pathname.replace(/\/+$/, '') || '/' : pathname;
      if (currentPathname !== destination) void navigate(destination);

      reportedTab.current = tab;
      postMobileBarReady(tab, language, theme);
    }

    window.addEventListener(REQUEST_MOBILE_BAR_EVENT, onRequestBar);
    window.addEventListener(SELECT_MOBILE_TAB_EVENT, onSelectTab);
    return () => {
      window.removeEventListener(REQUEST_MOBILE_BAR_EVENT, onRequestBar);
      window.removeEventListener(SELECT_MOBILE_TAB_EVENT, onSelectTab);
    };
  }, [navigate, pathname, user, language, theme]);
}
