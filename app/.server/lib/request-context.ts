import {
  createContext,
  type MiddlewareFunction,
  type Params,
  type RouterContextProvider,
} from 'react-router';

import type { Language } from '~/common/config';
import type { UserSessionData } from '~/common/types/data.types';
import { readUiLanguageHeader } from '~/lib/i18n/request-language';
import { getUiRouteLanguage } from '~/lib/i18n/site-path';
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
) {
  const cookies = (dependencies.createCookies ?? createRequestCookies)(request);
  const pathname = new URL(request.url).pathname;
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
  return ({ request, params, context }) => {
    context.set(requestContext, createRequestContext(request, params, dependencies));
  };
}
