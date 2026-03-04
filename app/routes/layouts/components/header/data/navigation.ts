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
    name: 'agents',
    children: [
      {
        name: 'aiAgents',
        to: '/agents/discover',
        query: {
          orderBy: 'platform-score',
        },
        desc: 'aiAgentsDesc',
      },
      // {
      //   name: 'bazaar',
      //   to: '/store/bazaar',
      //   // query: {
      //   //   orderBy: 'volume',
      //   // },
      //   desc: 'bazaarDesc',
      // },
    ],
  },
  {
    name: 'markets',
    children: [
      {
        name: 'crypto',
        to: '/markets/crypto',
        query: {
          orderBy: 'volume',
        },
        desc: 'cryptoDesc',
      },
      // {
      //   name: 'collectibles',
      //   to: '/collectibles/nfts',
      //   query: {
      //     orderBy: 'trending',
      //   },
      //   desc: 'discoverDesc',
      // },
      {
        name: 'collections',
        to: '/collectibles/collections',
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
