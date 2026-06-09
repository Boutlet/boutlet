import Logo from '~/components/svg/logo.svg?react';
import Link from '~/components/ui/link';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';

import GlobalNavigation from './components/global-navigation';
import MenuDrawer from './components/menu-drawer';
import Profile from './components/profile';

export default function HeaderFeed() {
  const [language] = useLanguage();

  return (
    <header
      className={cn(
        'sticky top-0 right-0 left-0 z-100 h-(--header-m-h) t:h-(--header-t-h) d:z-1 d:h-(--header-d-h)',
        'mx-auto flex max-w-8xl items-center bg-transparent px-4 t:px-5',
        'border-b border-border bg-background d:border-none d:bg-transparent',
      )}
    >
      <div className="flex grow items-center justify-between t:grow-0 t:gap-8">
        <Link to={{ pathname: '/' }} className="py-1.5 pr-2" reloadDocument>
          <Logo className="h-6 w-auto text-brand t:h-6.5" />
        </Link>
        <div className="flex gap-2">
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
    </header>
  );
}
