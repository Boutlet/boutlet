import Logo from '~/components/svg/logo.svg?react';
import { Link } from '~/components/ui/link';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useScrollY } from '~/hooks/use-scroll';
import { cn } from '~/lib/utils';

import GlobalNavigation from './components/global-navigation';
import GlobalSearch from './components/global-search/global-search';
import MenuDrawer from './components/menu-drawer';
import Profile from './components/profile';

const NO_MOBILE_BORDER_PATHNAMES: readonly string[] = [
  '/markets/crypto',
  '/collectibles/discover',
  '/blockchains/explorer/bitcoin',
  '/blockchains/explorer/ethereum',
  '/blockchains/explorer/base',
] as const;
const CUSTOM_CLASSNAMES = {
  '/collectibles/collections':
    'bg-[rgb(213,215,220)] dark:bg-[rgb(14,48,52)] d:bg-background!',
} as const;

export default function Header() {
  const { pathName } = useRootLoaderData();
  const scrollY = useScrollY();

  return (
    <header
      className={cn(
        'sticky top-0 z-100 h-[var(--header-m-h)] t:h-[var(--header-t-h)] d:h-[var(--header-d-h)]',
        'box-content flex max-w-[100vw] items-center bg-background/95 px-4 t:px-5 d:box-border d:border-b d:bg-background d:shadow-none',
        'transition-[border-bottom] duration-75',
        {
          'shadow-sm dark:border-b dark:shadow-none':
            !NO_MOBILE_BORDER_PATHNAMES.filter((p) => pathName.indexOf(p) !== -1)
              .length && scrollY > 8,
          'bg-background/95! d:bg-background!': scrollY > 8,
        },
        CUSTOM_CLASSNAMES[pathName],
      )}
    >
      <div className="flex grow-1 items-center justify-between t:grow-0 t:gap-8">
        <Link to={{ pathname: '/' }} className="py-1.5 pr-2" reloadDocument>
          <Logo className="h-6 w-auto text-brand t:h-6.5" />
        </Link>
        <div className="flex gap-2">
          <GlobalSearch />
          <MenuDrawer />
        </div>
      </div>
      <div className="hidden items-center gap-8 t:flex t:grow-1 t:justify-end">
        <GlobalNavigation />
        <div className="hidden d:block">
          <Profile />
        </div>
      </div>
    </header>
  );
}
