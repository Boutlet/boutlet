import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import Logo from '~/components/svg/logo.svg?react';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useScrollY } from '~/hooks/use-scroll';
import { cn } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import GlobalNavigation from './components/global-navigation';
// import GlobalSearch from './components/global-search/global-search';
import MenuDrawer from './components/menu-drawer';
import Profile from './components/profile';

const HEADER_SLIDE_EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export default function Header() {
  const { pathName } = useRootLoaderData();
  const scrollY = useScrollY();
  const isDesktop = useDesktopQuery();

  const SCROLL_THRESHOLD = 4;
  const [visible, setVisible] = useState(true);
  const lastScrollTopRef = useRef(0);
  const rootEl = useRootScrollStore((s) => s.rootEl);

  useEffect(() => {
    if (!rootEl) return;
    lastScrollTopRef.current = rootEl.scrollTop;

    const handleScroll = () => {
      const scrollTop = rootEl.scrollTop;
      const lastScrollTop = lastScrollTopRef.current;
      const delta = scrollTop - lastScrollTop;

      if (!isDesktop) {
        if (scrollTop <= SCROLL_THRESHOLD) {
          setVisible(true);
        } else if (delta > SCROLL_THRESHOLD) {
          setVisible(false);
        } else if (delta < -SCROLL_THRESHOLD) {
          setVisible(true);
        }
      }

      lastScrollTopRef.current = scrollTop;
    };
    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl, pathName, isDesktop]);

  const headerVisible = isDesktop || visible;

  return (
    <header
      className={cn(
        'sticky top-0 right-0 left-0 z-100 h-(--header-m-h) overflow-hidden t:h-(--header-t-h) d:h-(--header-d-h)',
      )}
    >
      <motion.div
        animate={{ y: headerVisible ? '0%' : '-100%' }}
        transition={{ duration: 0.2, ease: HEADER_SLIDE_EASE }}
        className={cn(
          'relative box-content flex h-full max-w-[100vw] items-center bg-background/95 px-4 t:px-5 d:box-border d:border-b d:bg-background d:shadow-none',
          'transition-[border-bottom] duration-75',
          {
            'bg-background/95! d:bg-background!': scrollY > 8,
            'pointer-events-none': !headerVisible,
          },
        )}
      >
        <div className="flex grow items-center justify-between t:grow-0 t:gap-8">
          <Link to={{ pathname: '/' }} className="py-1.5 pr-2" reloadDocument>
            <Logo className="h-6 w-auto text-brand t:h-6.5" />
          </Link>
          <div className="flex gap-2">
            {/* <GlobalSearch /> */}
            <MenuDrawer />
          </div>
        </div>
        <div className="hidden items-center gap-8 t:flex t:grow t:justify-end">
          <GlobalNavigation />
          <div className="hidden d:block">
            <Profile />
          </div>
        </div>
      </motion.div>
    </header>
  );
}
