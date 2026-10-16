import { Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  isRouteErrorResponse,
  Link,
  Outlet,
  useLocation,
  useNavigationType,
} from 'react-router';

import {
  docsLayoutLoader,
  docsPageHeaders,
} from '~/.server/controllers/docs/docs.controller';
import { GlobeIcon } from '~/components/icons/globe-icon';
import { MoonIcon } from '~/components/icons/moon-icon';
import { SunIcon } from '~/components/icons/sun-icon';
import { PageSeo } from '~/components/page-seo';
import Logo from '~/components/svg/logo.svg?react';
import LogoIcon from '~/components/svg/logo-icon.svg?react';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerContent,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { useLanguage } from '~/hooks/use-language';
import { Theme, useTheme } from '~/hooks/use-theme';
import { resolveDocsLocale } from '~/lib/docs/locales';
import { docsPath } from '~/lib/docs/paths';
import { useUiLanguage } from '~/lib/i18n/context';

import type { Route } from './+types/docs-layout';
import { DocsNavigation } from './components/docs-navigation';
import { DocsSearchForm } from './components/docs-search-form';
import docsStyles from './docs.css?url';
import type { DocsOutletContext } from './docs.types';

export const handle = { suppressPublicShell: true };
export const loader = docsLayoutLoader;
export const headers = docsPageHeaders;
export const links = () => [{ rel: 'stylesheet', href: docsStyles }];

export default function DocsLayout({ loaderData }: Route.ComponentProps) {
  const { locale, copy, documents, languages } = loaderData;
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const [, setLanguage, changingLanguage] = useLanguage();
  const location = useLocation();
  const navigationType = useNavigationType();
  const searching = location.pathname.endsWith('/search');
  const query = new URLSearchParams(location.search).get('q') ?? '';
  const context = { locale, copy, documents } satisfies DocsOutletContext;

  useEffect(() => {
    const container = document.getElementById('root');
    if (!container) return;
    const storageKey = `boutlet:docs-scroll:${location.key}:${location.pathname}${location.search}${location.hash}`;
    const hash = location.hash.slice(1);
    let anchor: HTMLElement | null = null;
    try {
      anchor = hash ? document.getElementById(decodeURIComponent(hash)) : null;
    } catch {
      /* Invalid URL fragment has no target. */
    }
    let saved: number | undefined;
    try {
      const value = sessionStorage.getItem(storageKey);
      if (value !== null && Number.isFinite(Number(value))) saved = Number(value);
    } catch {
      /* Documents remain usable when session storage is disabled. */
    }
    const frame = requestAnimationFrame(() => {
      if (navigationType === 'POP' && saved !== undefined)
        container.scrollTo({ top: saved, behavior: 'instant' });
      else if (anchor) anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
      else container.scrollTo({ top: 0, behavior: 'instant' });
    });
    const save = () => {
      try {
        sessionStorage.setItem(storageKey, String(container.scrollTop));
      } catch {
        /* Storage is optional. */
      }
    };
    container.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', save);
    };
  }, [location.key, location.pathname, location.search, location.hash, navigationType]);

  return (
    <div
      data-docs-workspace
      lang={locale}
      className="min-h-full bg-background text-foreground"
    >
      <a href="#docs-main" className="docs-skip-link">
        {copy.skipToContent}
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[96rem] flex-wrap items-center justify-between gap-3 px-4 py-3 t:px-7 d:px-10">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              prefetch="none"
              aria-label="Boutlet"
              className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogoIcon
                aria-hidden="true"
                focusable="false"
                className="size-6 text-brand t:hidden"
              />
              <Logo
                aria-hidden="true"
                focusable="false"
                className="hidden h-4.25 w-auto text-brand t:block"
              />
            </Link>
            <span aria-hidden="true" className="h-5 border-l border-border" />
            <Link
              to={`/docs/${locale}`}
              prefetch="none"
              className="rounded-md text-[17px] font-medium text-foreground outline-none focus-visible:ring-ring"
            >
              {copy.documentation}
            </Link>
          </div>
          <div className="hidden min-w-0 flex-1 px-6 d:block d:max-w-xl">
            <DocsSearchForm {...context} query={searching ? query : ''} />
          </div>
          <div className="flex items-center gap-1">
            <Select
              value={locale}
              items={languages.map(({ code, label }) => ({
                value: code,
                label,
              }))}
              disabled={changingLanguage}
              onValueChange={(language) => {
                if (language !== null && language !== locale) setLanguage(language);
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label={copy.language}
                className="min-w-0 gap-2 border-transparent bg-transparent px-2.5 text-sm font-semibold text-neutral-text shadow-none hover:border-transparent hover:bg-neutral-soft"
              >
                <GlobeIcon className="size-4.5" />
                <SelectValue className="flex-none">
                  {() => locale.toUpperCase()}
                </SelectValue>
              </SelectTrigger>
              <SelectPortal>
                <SelectPositioner align="end" sideOffset={6} alignItemWithTrigger={false}>
                  <SelectPopup className="min-w-40">
                    <SelectList>
                      {languages.map(({ code, label }) => (
                        <SelectItem key={code} value={code}>
                          <SelectItemText>{label}</SelectItemText>
                          <SelectItemIndicator />
                        </SelectItem>
                      ))}
                    </SelectList>
                  </SelectPopup>
                </SelectPositioner>
              </SelectPortal>
            </Select>
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              aria-label={theme === Theme.dark ? copy.themeLight : copy.themeDark}
              onClick={() => setTheme(theme === Theme.dark ? Theme.light : Theme.dark)}
            >
              {theme === Theme.dark ? (
                <SunIcon className="size-4.5" />
              ) : (
                <MoonIcon className="size-4.5" />
              )}
            </Button>
            <div className="d:hidden">
              <Drawer open={open} onOpenChange={setOpen} swipeDirection="right">
                <DrawerTrigger
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  aria-label={copy.navigation}
                >
                  <Menu aria-hidden="true" />
                </DrawerTrigger>
                <DrawerPanel
                  showGrip={false}
                  closeButtonProps={{ label: copy.closeNavigation }}
                  className="max-w-80"
                >
                  <DrawerContent className="px-5 py-7">
                    <DrawerTitle className="mb-6 text-base font-semibold">
                      {copy.documentation}
                    </DrawerTitle>
                    <DocsNavigation {...context} onNavigate={() => setOpen(false)} />
                  </DrawerContent>
                </DrawerPanel>
              </Drawer>
            </div>
          </div>
          <div className="basis-full d:hidden">
            <DocsSearchForm {...context} query={searching ? query : ''} />
          </div>
        </div>
      </header>
      <noscript>
        <div className="border-b border-border px-5 py-5 d:hidden">
          <DocsNavigation {...context} />
        </div>
      </noscript>
      <div className="mx-auto grid max-w-[96rem] d:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-[4.5rem] hidden h-[calc(100dvh-4.5rem)] flex-col overflow-y-auto border-r border-border px-5 py-9 d:flex d:px-7">
          <DocsNavigation {...context} />
        </aside>
        <main
          id="docs-main"
          tabIndex={-1}
          className="min-w-0 px-5 py-9 outline-none t:px-10 t:py-12 d:px-12"
        >
          <Outlet context={context} />
        </main>
      </div>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const language = useUiLanguage();
  const copy =
    language === 'ko'
      ? {
          title: '문서를 찾을 수 없습니다',
          description: '요청한 문서나 언어를 확인해 주세요.',
          back: 'Overview 읽기',
          unavailable: '문서를 잠시 불러올 수 없습니다',
        }
      : language === 'ja'
        ? {
            title: 'ドキュメントが見つかりません',
            description: 'ドキュメントと言語をご確認ください。',
            back: '概要を読む',
            unavailable: 'ドキュメントを一時的に表示できません',
          }
        : {
            title: 'Document not found',
            description: 'Check the document address and language.',
            back: 'Read the overview',
            unavailable: 'Documentation is temporarily unavailable',
          };
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="mx-auto max-w-2xl px-6 py-20">
      <PageSeo
        title={`${notFound ? copy.title : copy.unavailable} · Boutlet`}
        description={copy.description}
        locale={language}
        robots="noindex,follow"
      />
      <p className="text-sm text-muted-foreground">
        Boutlet Docs · {notFound ? '404' : '500'}
      </p>
      <h1 className="mt-4 text-3xl font-semibold">
        {notFound ? copy.title : copy.unavailable}
      </h1>
      <p className="mt-4 text-muted-foreground">{copy.description}</p>
      <Link
        to={docsPath(resolveDocsLocale(language))}
        prefetch="none"
        className="mt-8 inline-block text-brand-text underline"
      >
        {copy.back}
      </Link>
    </main>
  );
}
