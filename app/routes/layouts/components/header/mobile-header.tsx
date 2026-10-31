import { ArrowLeft, Menu, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useMatches, useNavigation } from 'react-router';
import { cn } from 'tailwind-variants';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import { ActivityIcon, SettingsIcon } from '~/components/icons';
import LogoIcon from '~/components/svg/logo-icon.svg?react';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerContent,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import { getMarketDetailBackLink } from '~/lib/markets/detail-navigation';
import type { MarketDetailData } from '~/lib/markets/types';
import { isPostDetailPathname } from '~/lib/native/mobile-navigation';
import { appHeaderKind } from '~/lib/native/native-shell';
import { getPostBoutContextPath } from '~/lib/posts/post-bout-presentation';
import { PostBackButton } from '~/routes/pages/post/components/post-back-button';
import { useLoginDialogStore } from '~/stores/use-login-dialog-store';

import SideMenuContent from '../side-menu/side-menu-content';
import { useHeaderBackVisible } from './header-back-context';
import {
  type HeaderBackNavigation,
  reconcileHeaderBackNavigation,
} from './header-back-navigation';

const appHeaderActionClassName = 'h-11 gap-2 text-sm [&_svg]:size-7';
const appHeaderIconActionClassName = cn(appHeaderActionClassName, 'w-11');
const appHeaderBackActionClassName = cn(
  appHeaderActionClassName,
  'font-normal text-muted-foreground [&_svg]:size-5',
);

export default function MobileHeader() {
  const root = useRootLoaderData();
  const homePath = getLocalizedSitePath('/', uiLanguage(root?.lang));
  const shell = useNativeShell();
  const ui = useUiTranslation();
  const location = useLocation();
  const navigation = useNavigation();
  const matches = useMatches();
  const marketMatch = matches.find(
    (match) =>
      (match.handle as { mobileHeaderBack?: string } | undefined)?.mobileHeaderBack ===
      'markets',
  );
  const marketBackLink = marketMatch
    ? getMarketDetailBackLink(
        location.state,
        marketMatch.loaderData as MarketDetailData | undefined,
      )
    : null;
  const postSourceMatch = matches.find(
    (match) =>
      (match.handle as { mobileHeaderBack?: string } | undefined)?.mobileHeaderBack ===
      'post-source',
  );
  const source = (
    postSourceMatch?.loaderData as { source?: { id?: unknown } } | undefined
  )?.source;
  const postSourceBack =
    typeof source?.id === 'string'
      ? {
          fallbackTo: getPostBoutContextPath({ id: source.id }),
          fallbackLabel: ui('posts.connectionSourcePost'),
        }
      : undefined;
  const desktopQuery = useDesktopQuery();
  const isDesktop = desktopQuery && !shell.available;
  const appKind = appHeaderKind(location.pathname, root?.user?.handle);
  const isPostDetail = isPostDetailPathname(location.pathname);
  const backAnchorAbove = useHeaderBackVisible(!isDesktop);
  const loginOpen = useLoginDialogStore((state) => state.open);
  const loginSequence = useLoginDialogStore((state) => state.sequence);
  const [session, setSession] = useState<{
    path: string;
    loginSequence: number;
  } | null>(null);
  const { anchorRef, toolbarRef, ...toolbar } = useScrollRevealToolbar({
    enabled: !shell.available || (appKind !== 'none' && appKind !== 'profile'),
  });
  const [backNavigation, setBackNavigation] = useState<HeaderBackNavigation | null>(null);
  const pendingBack = isDesktop
    ? null
    : reconcileHeaderBackNavigation(
        backNavigation,
        location.key,
        navigation.state !== 'idle',
      );
  // Router completion can precede the React commit; release with committed router state.
  // Clear the snapshot too, so returning to this history key cannot revive an old click.
  if (pendingBack !== backNavigation) setBackNavigation(pendingBack);
  const { mode, animate, anchorStyle, toolbarStyle } = pendingBack?.toolbar ?? toolbar;
  const startBackNavigation = () => {
    // Retain the clicked surface until the destination route commits.
    setBackNavigation({ entryKey: location.key, pendingObserved: false, toolbar });
  };
  const open =
    session !== null &&
    session.path === location.pathname &&
    session.loginSequence === loginSequence &&
    !isDesktop &&
    !loginOpen;

  if (shell.available) {
    if (appKind === 'none') return null;
    return (
      <div ref={anchorRef} style={anchorStyle} data-app-web-header>
        <header
          ref={toolbarRef}
          data-layout-header={mode}
          style={toolbarStyle}
          inert={mode === 'hidden' || undefined}
          aria-hidden={mode === 'hidden' || undefined}
          className={cn(
            'relative flex min-h-14 min-w-0 items-center justify-between gap-3 bg-background px-3 py-2',
            mode !== 'inline' && 'z-40 shadow-sm ring-1 ring-border-subtle/60',
            animate &&
              'transition-transform duration-200 ease-out motion-reduce:transition-none',
            mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
          )}
        >
          {appKind === 'profile' ? null : appKind === 'main' ? (
            <Button
              appearance="ghost"
              tone="neutral"
              iconOnly
              className={cn(appHeaderIconActionClassName, '[&_svg]:size-6')}
              aria-label={ui('shell.menu_07692')}
              onClick={() => {
                if (!shell.open('main-menu'))
                  setSession({ path: location.pathname, loginSequence });
              }}
            >
              <Menu aria-hidden="true" />
            </Button>
          ) : appKind === 'channel' ? (
            <Button
              nativeButton={false}
              render={<Link to="/channels" />}
              appearance="ghost"
              tone="neutral"
              size="sm"
              className={appHeaderBackActionClassName}
            >
              <ArrowLeft aria-hidden="true" />
              {ui('shell.channels_0bbf7')}
            </Button>
          ) : marketBackLink ? (
            <Button
              nativeButton={false}
              render={<Link {...marketBackLink} />}
              appearance="ghost"
              tone="neutral"
              size="sm"
              className={appHeaderBackActionClassName}
            >
              <ArrowLeft aria-hidden="true" />
              {ui('markets.allMarkets')}
            </Button>
          ) : (
            <PostBackButton
              {...postSourceBack}
              className={appHeaderBackActionClassName}
              navigationPending={pendingBack !== null || navigation.state !== 'idle'}
              onNavigationStart={startBackNavigation}
              onNavigationError={() => setBackNavigation(null)}
            />
          )}
          {appKind === 'main' && (
            <Link
              to={homePath}
              aria-label={ui('shell.goToBoutletHome_46a50')}
              className="absolute left-1/2 -translate-x-1/2 rounded-lg p-2 text-brand outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <LogoIcon aria-hidden="true" focusable="false" className="size-7" />
            </Link>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {appKind === 'profile' ? (
              <>
                <Button
                  nativeButton={false}
                  render={<Link to="/activity" />}
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  className={appHeaderActionClassName}
                >
                  <ActivityIcon aria-hidden="true" />
                  {ui('shell.myActivity_6bc62')}
                </Button>
                <Button
                  appearance="ghost"
                  tone="neutral"
                  iconOnly
                  className={appHeaderIconActionClassName}
                  aria-label={ui('shell.settings_c14a5')}
                  onClick={() => shell.open('profile-menu')}
                >
                  <SettingsIcon aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
        </header>
        <Drawer
          open={open}
          onOpenChange={(next) =>
            setSession(next ? { path: location.pathname, loginSequence } : null)
          }
          swipeDirection="left"
        >
          <DrawerPanel
            showGrip={false}
            closeButtonProps={{ label: ui('shell.closeMenu_923b2') }}
            className="max-w-72"
          >
            <DrawerContent>
              <DrawerTitle className="sr-only">{ui('shell.menu_07692')}</DrawerTitle>
              <SideMenuContent
                variant="drawer"
                onDismiss={() => setSession(null)}
                className="px-4 py-4.5"
              />
            </DrawerContent>
          </DrawerPanel>
        </Drawer>
      </div>
    );
  }

  return (
    <div ref={anchorRef} style={anchorStyle} className="d:hidden">
      <header
        ref={toolbarRef}
        data-layout-header={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center justify-between gap-3 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2',
          mode === 'inline'
            ? ''
            : 'z-40 bg-background shadow-sm ring-1 ring-border-subtle/60',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        {marketBackLink ? (
          <Button
            nativeButton={false}
            render={<Link {...marketBackLink} />}
            size="sm"
            tone="neutral"
            appearance="ghost"
            aria-busy={pendingBack !== null || navigation.state !== 'idle' || undefined}
            aria-disabled={
              pendingBack !== null || navigation.state !== 'idle' || undefined
            }
            className="shrink-0 text-sm font-normal text-muted-foreground"
            onClick={(event) => {
              if (pendingBack || navigation.state !== 'idle') {
                event.preventDefault();
                return;
              }
              if (
                event.button === 0 &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey
              )
                startBackNavigation();
            }}
          >
            <ArrowLeft aria-hidden="true" />
            {ui('markets.allMarkets')}
          </Button>
        ) : postSourceMatch ||
          pendingBack ||
          isPostDetail ||
          (mode !== 'inline' && backAnchorAbove) ? (
          <PostBackButton
            {...postSourceBack}
            className="shrink-0"
            navigationPending={pendingBack !== null || navigation.state !== 'idle'}
            onNavigationStart={startBackNavigation}
            onNavigationError={() => {
              setBackNavigation((previous) =>
                previous?.entryKey === location.key ? null : previous,
              );
            }}
          />
        ) : (
          <Link
            to={homePath}
            aria-label={ui('shell.goToBoutletHome_46a50')}
            className="inline-flex w-fit shrink-0 items-center rounded-lg px-2 py-1 text-brand transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <LogoIcon aria-hidden="true" focusable="false" className="size-7" />
          </Link>
        )}

        <div className="flex items-center gap-1">
          {root?.boutletApp !== true && (
            <Button
              nativeButton={false}
              render={<Link to="/explore" />}
              appearance="ghost"
              tone="neutral"
              iconOnly
              aria-label={ui('shell.explore_f1357')}
            >
              <Search aria-hidden="true" />
            </Button>
          )}

          <Drawer
            open={open}
            onOpenChange={(next) => {
              setSession(next ? { path: location.pathname, loginSequence } : null);
            }}
            swipeDirection="right"
          >
            <DrawerTrigger
              appearance="ghost"
              tone="neutral"
              iconOnly
              aria-label={ui('shell.menu_07692')}
            >
              <Menu aria-hidden="true" />
            </DrawerTrigger>
            <DrawerPanel
              showGrip={false}
              closeButtonProps={{ label: ui('shell.closeMenu_923b2') }}
              className="max-w-72"
            >
              <DrawerContent>
                <DrawerTitle className="sr-only">{ui('shell.menu_07692')}</DrawerTitle>
                <SideMenuContent
                  variant="drawer"
                  onDismiss={() => setSession(null)}
                  className="px-4 py-4.5"
                />
              </DrawerContent>
            </DrawerPanel>
          </Drawer>
        </div>
      </header>
    </div>
  );
}
