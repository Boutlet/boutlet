import { Menu, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigation } from 'react-router';
import { cn } from 'tailwind-variants';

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
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import { isPostDetailPathname } from '~/lib/native/mobile-navigation';
import { PostBackButton } from '~/routes/pages/post/components/post-back-button';
import { useLoginDialogStore } from '~/stores/use-login-dialog-store';

import SideMenuContent from '../side-menu/side-menu-content';
import { useHeaderBackVisible } from './header-back-context';
import {
  type HeaderBackNavigation,
  reconcileHeaderBackNavigation,
} from './header-back-navigation';

export default function MobileHeader() {
  const root = useRootLoaderData();
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const location = useLocation();
  const navigation = useNavigation();
  const isDesktop = useDesktopQuery();
  const isPostDetail = isPostDetailPathname(location.pathname);
  const backAnchorAbove = useHeaderBackVisible(!isDesktop);
  const loginOpen = useLoginDialogStore((state) => state.open);
  const loginSequence = useLoginDialogStore((state) => state.sequence);
  const [session, setSession] = useState<{
    path: string;
    loginSequence: number;
  } | null>(null);
  const { anchorRef, toolbarRef, ...toolbar } = useScrollRevealToolbar();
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
  const open =
    session !== null &&
    session.path === location.pathname &&
    session.loginSequence === loginSequence &&
    !isDesktop &&
    !loginOpen;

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
            : 'z-40 bg-surface/75 shadow-sm ring-1 ring-border-subtle/60 backdrop-blur-lg backdrop-saturate-100',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        {pendingBack || isPostDetail || (mode !== 'inline' && backAnchorAbove) ? (
          <PostBackButton
            className="shrink-0"
            navigationPending={pendingBack !== null || navigation.state !== 'idle'}
            onNavigationStart={() => {
              // Scroll restoration can move the anchor before React commits the next page.
              setBackNavigation({
                entryKey: location.key,
                pendingObserved: false,
                toolbar,
              });
            }}
            onNavigationError={() => {
              setBackNavigation((previous) =>
                previous?.entryKey === location.key ? null : previous,
              );
            }}
          />
        ) : (
          <Link
            to={getLocalizedSitePath('/', language)}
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
              render={<Link to={getLocalizedSitePath('/explore', language)} />}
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
