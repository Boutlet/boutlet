import {
  createContext,
  type MiddlewareFunction,
  type Params,
  type RouterContextProvider,
} from 'react-router';

import type { Language } from '~/common/config';
import type { UserSessionData } from '~/common/types/data.types';
import {
  applyHomeLocaleHeaders,
  getHomeLocaleRedirect,
} from '~/lib/i18n/home-locale-redirect';
import { readUiLanguageHeader } from '~/lib/i18n/request-language';
import { getHomePathLanguage, getUiRouteLanguage } from '~/lib/i18n/site-path';
import { normalizeLocale } from '~/lib/utils';

import { createRequestCookies } from '../services/cookies/cookie.service';
import type { LoadLocale, Localizer, NamespaceInput } from './locale-loader';

type RequestDependencies = {
  readSession: (key: string) => Promise<{ id: string } | null>;
  readUser: (id: string) => Promise<UserSessionData | null>;
  loadLocale: LoadLocale;
  createCookies?: typeof createRequestCookies;
};

export function createRequestContext(
  request: Request,
  params: Params,
  dependencies: RequestDependencies,
  url = new URL(request.url),
) {
  const cookies = (dependencies.createCookies ?? createRequestCookies)(request);
  // React Router normalizes .data requests in its middleware URL argument.
  const pathname = url.pathname;
  const isPostPath = /^\/posts(?:\/|$)/i.test(pathname);
  // A post suffix selects its content, never the surrounding site UI.
  const urlLanguage =
    getUiRouteLanguage(pathname) ??
    (isPostPath
      ? null
      : (normalizeLocale(params.lang ?? params.langOrSlug ?? '') as Language | null));
  let userPromise: Promise<UserSessionData | null> | undefined;

  const resourceLanguage = pathname.startsWith('/resources/markets/')
    ? readUiLanguageHeader(request.headers)
    : null;
  const getLanguage = () => urlLanguage || resourceLanguage || cookies.getLanguage();
  const localize = ((namespaces: NamespaceInput = 'common') =>
    dependencies.loadLocale(getLanguage(), namespaces)) as Localizer;

  return {
    getLanguage,
    getTheme: cookies.getTheme,
    getCurrency: cookies.getCurrency,
    localize,
    getUser(): Promise<UserSessionData | null> {
      return (userPromise ??= Promise.resolve().then(async () => {
        const key = cookies.getUserSessionKey();
        if (!key) return null;
        const session = await dependencies.readSession(key);
        if (!session?.id) return null;
        return dependencies.readUser(session.id);
      }));
    },
    // Only updates this request; authentication actions must persist their own
    // session/cookie changes before replacing the value for subsequent loaders.
    setUser(user: UserSessionData | null) {
      userPromise = Promise.resolve(user);
    },
    // Return Set-Cookie headers and update values read by document POST loaders.
    // localize() uses the effective language on every call, including URL priority.
    setLanguage: cookies.setLanguage,
    setTheme: cookies.setTheme,
    setCurrency: cookies.setCurrency,
  };
}

export type RequestContext = ReturnType<typeof createRequestContext>;

// Only the key is global. The value is installed separately for every request.
const requestContext = createContext<RequestContext>();

export const getRequestContext = (context: Readonly<RouterContextProvider>) =>
  context.get(requestContext);

export function createRequestMiddleware(
  dependencies: RequestDependencies,
): MiddlewareFunction<Response> {
  return async ({ request, params, context, url }, next) => {
    // Resource aliases must not become single-fetch document requests: that would
    // run the personalized root loader for a publicly cached XML resource.
    const resourcePath = new URL(request.url).pathname;
    let decodedResourcePath = resourcePath;
    try {
      decodedResourcePath = resourcePath
        .split('/')
        .map((segment) => decodeURIComponent(segment).replace(/\//g, '%2F'))
        .join('/');
    } catch {
      // Malformed paths keep the router's ordinary not-found/error handling.
    }
    if (
      resourcePath !== '/docs/sitemap.xml' &&
      [
        '/docs/sitemap.xml',
        '/docs/sitemap.xml/',
        '/docs/sitemap.xml.data',
        '/docs/sitemap.xml/_.data',
      ].includes(decodedResourcePath.toLowerCase())
    ) {
      if (!['GET', 'HEAD'].includes(request.method))
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(null, {
        status: 308,
        headers: {
          Location: '/docs/sitemap.xml',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }
    const ctx = createRequestContext(request, params, dependencies, url);
    context.set(requestContext, ctx);
    // Normalize the home before root/feed loaders or a root-only .data request can run.
    const homeRedirect = getHomeLocaleRedirect(url, ctx.getLanguage, request.method);
    if (homeRedirect) return homeRedirect;

    const response = await next();
    const homeLanguage = getHomePathLanguage(url.pathname);
    if (request.method === 'GET' && response.ok && homeLanguage) {
      // Append after route headers are resolved, preserving other cookies.
      response.headers.append('Set-Cookie', ctx.setLanguage(homeLanguage));
      applyHomeLocaleHeaders(response.headers);
    }
    return response;
  };
}
