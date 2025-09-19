// TODO: 페이지 메뉴 추가시 다국어와 함께 메뉴 등록
interface NavigationMenuItem {
  name: string;
  to?: string;
  desc?: string;
  children?: NavigationMenuItem[];
}

export const NAVIGATION_MENU: NavigationMenuItem[] = [
  {
    name: 'markets',
    children: [
      {
        name: 'crypto',
        to: '/markets/crypto?orderBy=volume',
        desc: 'cryptoDesc',
      },
      {
        name: 'insights',
        to: '/markets/insights',
        desc: 'insightsDesc',
      },
    ],
  },
  {
    name: 'collectibles',
    children: [
      {
        name: 'discover',
        to: '/collectibles/discover?orderBy=trending',
        desc: 'discoverDesc',
      },
      {
        name: 'collections',
        to: '/collectibles/collections',
        desc: 'collectionsDesc',
      },
    ],
  },
] as const;
