import './app.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  isRouteErrorResponse,
  Links,
  type LinksFunction,
  type LoaderFunctionArgs,
  Outlet,
  Scripts,
  ScrollRestoration,
  type ShouldRevalidateFunction,
  useMatches,
  useRevalidator,
  useRouteLoaderData,
} from 'react-router';
import { WagmiProvider } from 'wagmi';

import { LoginDialog } from '~/components/domain/auth/login-dialog';
import { NativeAuthProvider } from '~/components/domain/auth/native-auth-provider';
import { NativeShellProvider } from '~/components/domain/native-shell-provider';
import { NativePushProvider } from '~/components/domain/notifications/native-push-provider';
import { PostCurationUiContext } from '~/components/domain/post/curation/post-curation-ui-context';
import { ExternalWalletProvider } from '~/components/domain/user/wallets/external-wallet-provider';
import { isPageSeoRouteHandle, PageSeo } from '~/components/page-seo';
import { RouteJsonLd } from '~/components/route-json-ld';
import Logo from '~/components/svg/logo.svg?react';
import { browserUiLanguage, createUiTranslator, UiLocaleProvider } from '~/lib/i18n';
import { shouldRevalidateRouteLanguage } from '~/lib/i18n/route-language-revalidation';

import { rootLoader } from './.server/controllers/root.controller';
import { requestContextMiddleware } from './.server/middleware/request-context.middleware';
import type { Route } from './+types/root';
import { ToastProvider } from './components/ui/primitives/toast';
import { useMobileQuery } from './hooks/use-media-query';
import { useNativeMobileNavigation } from './hooks/use-native-mobile-navigation';
import { PreventFlashOnWrongTheme, ThemeProvider, useTheme } from './hooks/use-theme';
import { useUserActivity } from './hooks/use-user-activity';
import {
  LIST_SESSION_CHANNEL,
  resetListSession,
  setListSession,
} from './lib/lists/list-session';
import { getQueryClient } from './lib/query-client';
import { wagmiConfig } from './lib/web3/wagmi';
import { useRootScrollStore } from './stores/use-root-scroll-store';

export const middleware: Route.MiddlewareFunction[] = [requestContextMiddleware];

export const loader = async (args: LoaderFunctionArgs) => {
  return rootLoader(args);
};

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) => shouldRevalidateRouteLanguage(currentUrl, nextUrl, defaultShouldRevalidate);

export const links: LinksFunction = () => {
  return [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    {
      rel: 'preconnect',
      href: 'https://fonts.gstatic.com',
      crossOrigin: 'anonymous',
    },
    {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400&family=Noto+Sans+JP:wght@100..900&family=Noto+Sans+KR:wght@100..900&family=Roboto:ital,wght@0,100..900;1,100..900&display=swap',
    },
  ];
};

export const App = ({
  googleAnalyticsMeasurementId,
  curationUiEnabled,
  lang,
  ssrTheme,
  t,
}: Route.ComponentProps['loaderData']) => {
  const [theme] = useTheme();
  // Keep the native bridge inside ThemeProvider to follow the live web theme.
  useNativeMobileNavigation();
  const setRootEl = useRootScrollStore((s) => s.setRootEl);
  const matches = useMatches();
  const hasPageSeo = matches.some(({ handle }) => isPageSeoRouteHandle(handle));
  const suppressAnalytics = matches.some(
    ({ handle }) =>
      handle &&
      typeof handle === 'object' &&
      'suppressAnalytics' in handle &&
      handle.suppressAnalytics === true,
  );
  const suppressPublicShell = matches.some(
    ({ handle }) =>
      handle &&
      typeof handle === 'object' &&
      'suppressPublicShell' in handle &&
      handle.suppressPublicShell === true,
  );
  const manualScrollRestoration = matches.some(
    ({ handle }) =>
      handle &&
      typeof handle === 'object' &&
      'manualScrollRestoration' in handle &&
      handle.manualScrollRestoration === true,
  );
  const page = (
    <div
      id="root"
      className="root scroll-stable has-data-post-detail:pb-0"
      ref={setRootEl}
    >
      <PostCurationUiContext.Provider value={curationUiEnabled}>
        <Outlet />
      </PostCurationUiContext.Provider>
      {!suppressPublicShell && <LoginDialog />}
    </div>
  );

  return (
    // Native WebView owns overlay sizing attributes/styles on the document element.
    <html lang={lang} className={theme ?? ''} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        {!hasPageSeo && (
          <PageSeo title={t.meta.title} description={t.meta.description} locale={lang} />
        )}
        <PreventFlashOnWrongTheme ssrTheme={Boolean(ssrTheme)} />
        <RouteJsonLd />
        <Links />
        {googleAnalyticsMeasurementId && !suppressAnalytics && (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsMeasurementId}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', ${JSON.stringify(googleAnalyticsMeasurementId)});`,
              }}
            />
          </>
        )}
      </head>
      <body>
        <NativeShellProvider>
          {suppressPublicShell ? (
            page
          ) : (
            <ExternalWalletProvider>{page}</ExternalWalletProvider>
          )}
        </NativeShellProvider>
        {!manualScrollRestoration && <ScrollRestoration />}
        <Scripts />
      </body>
    </html>
  );
};

export default function AppWithProviders({ loaderData }: Route.ComponentProps) {
  const { ssrTheme, user, lang } = loaderData;
  useUserActivity(user?.id ?? null);
  const [queryClient] = useState(getQueryClient);
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(LIST_SESSION_CHANNEL);
    channel.onmessage = (event) => {
      if (event.data !== 'reset') return;
      resetListSession(queryClient, false);
      void revalidate();
    };
    return () => channel.close();
  }, [queryClient, revalidate]);
  // Reset caches before child passive effects restore the verified native session.
  // Otherwise an account change could suspend the native shell after it was restored.
  useLayoutEffect(() => {
    setListSession(queryClient, {
      viewerId: user?.id ?? null,
      language: lang,
    });
  }, [queryClient, user, lang, loaderData]);
  const isMobile = useMobileQuery();

  return (
    <UiLocaleProvider language={lang}>
      <ThemeProvider specifiedTheme={ssrTheme} themeAction="/api/theme">
        <ToastProvider limit={5} timeout={isMobile ? 2000 : 5000}>
          <WagmiProvider config={wagmiConfig}>
            <QueryClientProvider client={queryClient}>
              <NativePushProvider user={user} language={lang}>
                <NativeAuthProvider boutletApp={loaderData.boutletApp} language={lang}>
                  <App {...loaderData} />
                </NativeAuthProvider>
              </NativePushProvider>
            </QueryClientProvider>
          </WagmiProvider>
        </ToastProvider>
      </ThemeProvider>
    </UiLocaleProvider>
  );
}

export const ErrorBoundary = ({ error }: Route.ErrorBoundaryProps) => {
  const root = useRouteLoaderData<typeof loader>('root');
  const ui = createUiTranslator(root?.lang ?? browserUiLanguage());
  let message = ui('shared.errorTitle');
  let details = ui('shared.errorDescription');
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : ui('shared.errorTitle');
    details = error.status === 404 ? ui('shared.pageNotFound') : details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main
      data-native-error-page
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '1rem',
      }}
    >
      <a
        href="/"
        style={{
          color: 'oklch(0.6982 0.1189 196.89)',
        }}
      >
        <Logo style={{ height: '2rem', width: 'auto' }} />
      </a>
      <h1
        style={{
          fontSize: '2rem',
          fontWeight: 'bold',
          color: 'oklch(0.225 0.017 262.68)',
        }}
      >
        {message}
      </h1>
      <p style={{ fontSize: '1.125rem', color: 'oklch(0.225 0.017 262.68)' }}>
        {details}
      </p>
      <a href="/" style={{ color: 'oklch(0.4982 0.1189 196.89)' }}>
        {ui('shared.backHome')}
      </a>
      {stack && (
        <pre style={{ maxWidth: '90%', overflowX: 'auto', marginTop: '1rem' }}>
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
};
