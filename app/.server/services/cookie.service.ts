import * as cookie from 'cookie';
import { createCookie } from 'react-router';

import {
  Currency,
  DEFAULT_CURRENCY,
  DEFAULT_SIDE_PANEL_WIDTH,
  Language,
} from '~/common/config';
import { Exchange } from '~/common/constants';
import type { ChartMode } from '~/components/motion/chart/chart';
import { isCurrency } from '~/hooks/use-currency';
import { isLanguage } from '~/hooks/use-language';
import { isTheme, type Theme } from '~/hooks/use-theme';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';

import { signCookie, verifySignedCookie } from '../lib/cookie';
import { getAcceptLanguage } from '../lib/localization';
import { env } from '../lib/utils';

// * 언어 쿠키
export const languageCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.language;
  let value: string | null = null;
  if (signedValue) {
    value = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    language: (isLanguage(value) ? value : getAcceptLanguage(request)) as Language,
    setLanguage: (newValue: string) => {
      const signedValue = signCookie(newValue, env('SESSION_SECRET'));
      return cookie.serialize('language', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    },
  };
};

// * 테마 쿠키
export const themeCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.theme;
  let value: string | null = null;
  if (signedValue) {
    value = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    theme: isTheme(value) ? value : null,
    setTheme: (newValue: Theme) => {
      const signedValue = signCookie(newValue, env('SESSION_SECRET'));
      return cookie.serialize('theme', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    },
  };
};

// * 통화 쿠키
export const currencyCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.currency;
  let value: string | null = null;
  if (signedValue) {
    value = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  if (!value) {
    const lang = getAcceptLanguage(request);
    if (lang === Language.KO) {
      value = Currency.KRW;
    } else if (lang === Language.JA) {
      value = Currency.JPY;
    } else {
      value = DEFAULT_CURRENCY;
    }
  }
  return {
    currency: isCurrency(value as Currency) ? value : DEFAULT_CURRENCY,
    setCurrency: (newValue: string) => {
      const signedValue = signCookie(newValue, env('SESSION_SECRET'));
      return cookie.serialize('currency', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    },
  };
};

// * 사이드바 설정 쿠키
interface SideBarCookieValue {
  tab: SideBarTab | null;
  width: number;
  position: SideBarPosition;
}

export const sideBarCookie = async (request: Request) => {
  const sideBarCookie = createCookie('side-bar', {
    secure: true,
    sameSite: 'lax',
    httpOnly: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  const value = ((await sideBarCookie.parse(
    request.headers.get('Cookie'),
  )) as SideBarCookieValue) ?? {
    tab: SideBarTab.FEED, // 피드 기본 탭
    width: DEFAULT_SIDE_PANEL_WIDTH,
    position: SideBarPosition.RIGHT,
  };
  return {
    sideBar: value,
    setSideBar: (newValue: {
      tab?: SideBarTab | null;
      width?: number;
      position?: SideBarPosition;
    }) => {
      return sideBarCookie.serialize({
        ...value,
        ...newValue,
      } as SideBarCookieValue);
    },
  };
};

// * 마켓 티커 설정 쿠키
interface CryptoTickerCookieValue {
  exchanges?: Exchange[];
  bookmarks?: string[]; // 즐겨찾기 심볼
  chartUnit?: CommonCandleUnit;
  mode?: ChartMode;
}

export const cryptoTickerCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.cryptoTickerV1_1;
  let value: CryptoTickerCookieValue | null = null;
  if (signedValue) {
    value = JSON.parse(verifySignedCookie(signedValue, env('SESSION_SECRET')));
  } else {
    const lang = getAcceptLanguage(request);
    if (lang === Language.KO) {
      value = {
        exchanges: [
          Exchange.UPBIT,
          Exchange.COINBASE,
          Exchange.BINANCE,
          Exchange.BITHUMB,
          Exchange.BITBANK,
          Exchange.KRAKEN,
          Exchange.OKX,
        ],
      };
    } else if (lang === Language.JA) {
      value = {
        exchanges: [
          Exchange.BITBANK,
          Exchange.COINBASE,
          Exchange.BINANCE,
          Exchange.UPBIT,
          Exchange.KRAKEN,
          Exchange.OKX,
          Exchange.BITHUMB,
        ],
      };
    } else {
      value = {
        exchanges: [
          Exchange.COINBASE,
          Exchange.BINANCE,
          Exchange.UPBIT,
          Exchange.KRAKEN,
          Exchange.BITBANK,
          Exchange.OKX,
          Exchange.BITHUMB,
        ],
      };
    }
  }
  return {
    cryptoTicker: value,
    setCryptoTicker: (newValue: CryptoTickerCookieValue) => {
      const signedValue = signCookie(
        JSON.stringify({ ...value, ...newValue }),
        env('SESSION_SECRET'),
      );
      return cookie.serialize('cryptoTicker', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    },
  };
};

// * 방문 체크 쿠키
export const visitedCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.visited;
  let value: boolean | null = null;
  if (signedValue) {
    value = verifySignedCookie(signedValue, env('SESSION_SECRET')) === 'true';
  }
  return {
    visited: value,
    setVisited: (newValue: boolean) => {
      const signedValue = signCookie(newValue.toString(), env('SESSION_SECRET'));
      return cookie.serialize('visited', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 12, // 12시간(초단위) 뒤 만료
      });
    },
  };
};

// * 방문자 세션 쿠키
export const visitorSessionCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.visitor;
  let sessionId: string | null = null;
  if (signedValue) {
    sessionId = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    sessionId,
    setSessionId: (newValue: string) => {
      const signedValue = signCookie(newValue, env('SESSION_SECRET'));
      return cookie.serialize('visitor', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 30, // 30일 유지
      });
    },
  };
};

// * 유저 세션 쿠키
export const USER_SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7일
export const USER_SESSION_REFRESH_MIN_SEC = 60 * 60 * 24; // 24시간

export const userSessionCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.user;
  let sessionId: string | null = null;
  if (signedValue) {
    sessionId = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    sessionId,
    setSessionId: (newValue: string) => {
      const signedValue = signCookie(newValue, env('SESSION_SECRET'));
      return cookie.serialize('user', signedValue, {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: USER_SESSION_TTL_SEC,
      });
    },
    clearSessionId: () => {
      return cookie.serialize('user', '', {
        secure: env('NODE_ENV') === 'production',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 0,
      });
    },
  };
};
