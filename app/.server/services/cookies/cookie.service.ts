import * as cookie from 'cookie';

import { Currency, DEFAULT_CURRENCY, Language } from '~/common/config';
import { isCurrency } from '~/hooks/use-currency';
import { isLanguage } from '~/hooks/use-language';
import { isTheme, type Theme } from '~/hooks/use-theme';

import { getAcceptLanguage } from '../../lib/localization';
import { env } from '../../lib/utils';
import { signCookie, verifySignedCookie } from './utils/cookie-utils';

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

// * 방문자 세션 쿠키
export const visitorSessionCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.visitor;
  let sessionKey: string | null = null;
  if (signedValue) {
    sessionKey = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    sessionKey,
  };
};

// * 유저 세션 쿠키
export const userSessionCookie = async (request: Request) => {
  const cookies = cookie.parse(request.headers.get('Cookie') || '');
  const signedValue = cookies.user;
  let sessionKey: string | null = null;
  if (signedValue) {
    sessionKey = verifySignedCookie(signedValue, env('SESSION_SECRET'));
  }
  return {
    sessionKey,
  };
};
