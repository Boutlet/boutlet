import * as cookie from 'cookie';

import { Currency, DEFAULT_CURRENCY, Language } from '~/common/config';
import { isCurrency } from '~/hooks/use-currency';
import { isLanguage } from '~/hooks/use-language';
import { isTheme, type Theme } from '~/hooks/use-theme';

import { currencyForAcceptLanguage, getAcceptLanguage } from '../../lib/request-language';
import { env } from '../../lib/utils';
import { signCookie, verifySignedCookie } from './utils/cookie-utils';

type CookieOptions = {
  getSecret: () => string;
  isSecure: () => boolean;
};

const defaultOptions: CookieOptions = {
  getSecret: () => env('SESSION_SECRET'),
  isSecure: () => env('NODE_ENV') === 'production',
};

/** One instance per request. Reads are lazy; setters also update this request. */
export function createRequestCookies(request: Request, options = defaultOptions) {
  let parsed: ReturnType<typeof cookie.parse> | undefined;
  const verified = new Map<string, string | null>();
  let acceptedLanguage: Language | undefined;
  let language: Language | undefined;
  let theme: Theme | null | undefined;
  let currency: Currency | undefined;

  function read(name: string): string | null {
    if (verified.has(name)) return verified.get(name)!;
    parsed ??= cookie.parse(request.headers.get('Cookie') || '');
    const signedValue = parsed[name];
    const value = signedValue
      ? verifySignedCookie(signedValue, options.getSecret())
      : null;
    verified.set(name, value);
    return value;
  }

  function acceptLanguage() {
    return (acceptedLanguage ??= getAcceptLanguage(request));
  }

  function serialize(name: string, value: string) {
    return cookie.serialize(name, signCookie(value, options.getSecret()), {
      secure: options.isSecure(),
      sameSite: 'lax',
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return {
    getLanguage(): Language {
      if (language === undefined) {
        const value = read('language');
        language = isLanguage(value) ? (value as Language) : acceptLanguage();
      }
      return language;
    },
    getTheme(): Theme | null {
      if (theme === undefined) {
        const value = read('theme');
        theme = isTheme(value) ? value : null;
      }
      return theme;
    },
    getCurrency(): Currency {
      if (currency === undefined) {
        const value = read('currency');
        // Preserve missing/invalid signature vs. signed unsupported currency.
        currency = !value
          ? currencyForAcceptLanguage(request.headers.get('accept-language'))
          : isCurrency(value as Currency)
            ? (value as Currency)
            : DEFAULT_CURRENCY;
      }
      return currency;
    },
    getUserSessionKey: () => read('user'),
    getVisitorSessionKey: () => read('visitor'),
    setLanguage(value: Language) {
      const header = serialize('language', value);
      language = value;
      return header;
    },
    setTheme(value: Theme) {
      const header = serialize('theme', value);
      theme = value;
      return header;
    },
    setCurrency(value: Currency) {
      const header = serialize('currency', value);
      currency = value;
      return header;
    },
  };
}

// Compatibility for non-router callers. Route loaders/actions use RequestContext
// so all reads share a single reader instead of creating one per helper call.
export const languageCookie = async (request: Request) => {
  const cookies = createRequestCookies(request);
  return { language: cookies.getLanguage(), setLanguage: cookies.setLanguage };
};

export const themeCookie = async (request: Request) => {
  const cookies = createRequestCookies(request);
  return { theme: cookies.getTheme(), setTheme: cookies.setTheme };
};

export const currencyCookie = async (request: Request) => {
  const cookies = createRequestCookies(request);
  return { currency: cookies.getCurrency(), setCurrency: cookies.setCurrency };
};

export const visitorSessionCookie = async (request: Request) => ({
  sessionKey: createRequestCookies(request).getVisitorSessionKey(),
});

export const userSessionCookie = async (request: Request) => ({
  sessionKey: createRequestCookies(request).getUserSessionKey(),
});
