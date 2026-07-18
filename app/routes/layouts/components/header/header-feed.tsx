import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import { useLocation } from 'react-router';

import Logo from '~/components/svg/logo.svg?react';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import GlobalSearchDialog from '../side-panels/components/global-search/global-search-dialog';
import GlobalNavigation from './components/global-navigation';
import MenuDrawer from './components/menu-drawer';
import Profile from './components/profile';

const HEADER_SLIDE_EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export default function HeaderFeed() {
  const [language] = useLanguage();
  const location = useLocation();
  const isDesktop = useDesktopQuery();

  const { open, handleOpenChange } = useGlobalSearchStore();

  const SCROLL_THRESHOLD = 4;
  const [scrolled, setScrolled] = useState(false);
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

      setScrolled((prev) => {
        if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
        if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
        return prev;
      });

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
  }, [rootEl, location.pathname, isDesktop]);

  const headerVisible = isDesktop || visible;

  return (
    <header
      className={cn(
        'sticky top-0 right-0 left-0 z-100 h-(--header-m-h) overflow-hidden t:h-(--header-t-h) d:z-1 d:h-(--header-d-h)',
      )}
    >
      <motion.div
        animate={{ y: headerVisible ? '0%' : '-100%' }}
        transition={{ duration: 0.2, ease: HEADER_SLIDE_EASE }}
        className={cn(
          'relative mx-auto flex h-full max-w-8xl items-center bg-transparent px-4 t:px-5',
          'border-b border-transparent bg-background-home transition-colors duration-200 d:border-none d:bg-transparent',
          { 'border-border': scrolled },
          { 'pointer-events-none': !headerVisible },
        )}
      >
        <div className="flex grow items-center justify-between t:grow-0 t:gap-8">
          <Link to={{ pathname: '/' }} className="py-1.5 pr-2" reloadDocument>
            <Logo className="h-6 w-auto text-brand t:h-6.5" />
          </Link>
          <div className="flex flex-1 justify-end gap-2">
            <Button
              variant="ghost"
              size="icon-lg"
              className="d:hidden"
              onClick={() => handleOpenChange(true)}
            >
              <FiSearch className="relative bottom-0.5 size-5" />
            </Button>
            <MenuDrawer />
          </div>
        </div>
        <div
          className={cn('hidden items-center gap-7 t:flex t:grow t:justify-end', {
            'gap-5': language === 'ja',
          })}
        >
          <GlobalNavigation />
          <div className="hidden d:block">
            <Profile />
          </div>
        </div>
      </motion.div>

      <GlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
    </header>
  );
}
