// TODO: 페이지 메뉴 추가시 다국어와 함께 메뉴 등록
interface NavigationMenuItem {
  name: string;
  to?: string;
  query?: Record<string, string>;
  desc?: string;
  children?: NavigationMenuItem[];
}

export const NAVIGATION_MENU: NavigationMenuItem[] = [
  {
    name: 'home',
    to: '/',
  },
  {
    name: 'data-hub',
    children: [
      {
        name: 'crypto',
        to: '/data-hub/crypto',
        query: {
          orderBy: 'volume',
        },
        desc: 'cryptoDesc',
      },
      {
        name: 'erc8004',
        to: '/data-hub/erc8004',
        query: {
          orderBy: 'platform-score',
        },
        desc: 'erc8004Desc',
      },
      {
        name: 'collections',
        to: '/data-hub/collections',
        desc: 'collectionsDesc',
      },
    ],
  },
  {
    name: 'blockchains',
    children: [
      {
        name: 'explorer',
        to: '/blockchains/explorer',
        desc: 'explorerDesc',
      },
      {
        name: 'bitcoin',
        to: '/blockchains/explorer/bitcoin',
        desc: 'bitcoinDesc',
      },
      {
        name: 'ethereum',
        to: '/blockchains/explorer/ethereum',
        desc: 'ethereumDesc',
      },
      {
        name: 'base',
        to: '/blockchains/explorer/base',
        desc: 'baseDesc',
      },
    ],
  },
] as const;
