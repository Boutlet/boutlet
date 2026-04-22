import Logo from '~/components/svg/logo.svg?react';
import Link from '~/components/ui/link';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useScrollY } from '~/hooks/use-scroll';
import { cn } from '~/lib/utils';

import GlobalNavigation from './components/global-navigation';
// import GlobalSearch from './components/global-search/global-search';
import MenuDrawer from './components/menu-drawer';
import Profile from './components/profile';

// * 모바일에서 최상단 스크롤일 때 헤더에 border 라인 생성하지 않는 경로
const NO_MOBILE_BORDER_PATHNAMES: readonly string[] = [
  '/data-hub/erc8004',
  '/data-hub/crypto',
  '/data-hub/collectibles',
  '/blockchains/explorer/bitcoin',
  '/blockchains/explorer/ethereum',
  '/blockchains/explorer/base',
] as const;
// * 특정 경로에 적용할 커스텀 클래스네임
const CUSTOM_CLASSNAMES = {
  '/data-hub/collections':
    'bg-[rgb(213,215,220)] dark:bg-[rgb(14,48,52)] d:bg-background!',
} as const;

export default function Header() {
  const { pathName } = useRootLoaderData();
  const scrollY = useScrollY();

  return (
    <header
      className={cn(
        'sticky top-0 z-100 h-(--header-m-h) t:h-(--header-t-h) d:h-(--header-d-h)',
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
    </header>
  );
}
