import { index, layout, prefix, route, type RouteConfig } from '@react-router/dev/routes';

// Route config runs in Node, while the app tsconfig intentionally omits Node globals.
const nodeEnvironment = (
  globalThis as typeof globalThis & {
    process?: { env?: { NODE_ENV?: string } };
  }
).process?.env?.NODE_ENV;

const developmentRoutes =
  nodeEnvironment === 'development'
    ? [route('__bui/:groupId?/:componentId?', 'routes/dev/boutlet-ui/boutlet-ui.tsx')]
    : [];

const localizedPublicRoutes = ['en', 'ja', 'ko'].flatMap((language) => [
  route(language, 'routes/pages/home/home.tsx', { id: `localized-home-${language}` }),
  route(`${language}/explore`, 'routes/pages/explore/explore.tsx', {
    id: `localized-explore-${language}`,
  }),
  route(`${language}/markets`, 'routes/pages/markets/markets.tsx', {
    id: `localized-markets-${language}`,
  }),
  route(`${language}/markets/:symbol`, 'routes/pages/markets/market-detail.tsx', {
    id: `localized-market-detail-${language}`,
  }),
  route(`${language}/channels`, 'routes/pages/channels/channels.tsx', {
    id: `localized-channels-${language}`,
  }),
  route(`${language}/channels/:channelSlug`, 'routes/pages/channels/channel-detail.tsx', {
    id: `localized-channel-detail-${language}`,
  }),
]);

// Compatibility only: loaders redirect these retired URLs to neutral Outlet paths.
const outletAliasRoutes = ['en', 'ja', 'ko'].flatMap((language) => [
  route(`${language}/outlet`, 'routes/pages/outlet/outlet.tsx', {
    id: `outlet-alias-${language}`,
  }),
  route(`${language}/outlet/library`, 'routes/pages/outlet/outlet-library.tsx', {
    id: `outlet-library-alias-${language}`,
  }),
  route(`${language}/outlet/favorites`, 'routes/pages/outlet/outlet-favorites.tsx', {
    id: `outlet-favorites-alias-${language}`,
  }),
]);

// TODO: 경로 정의 (https://reactrouter.com/start/framework/routing)
export default [
  // * Development tools
  ...developmentRoutes,

  // Full-screen registration sits outside the app shell.
  route('register', 'routes/pages/register/register.tsx'),

  // Public documentation owns its shell and server-only content/search pipeline.
  route('docs/sitemap.xml', 'routes/docs/docs-sitemap.ts'),
  route('docs', 'routes/docs/docs-entry.ts'),
  route('docs/:lang/raw/*', 'routes/docs/docs-markdown.ts'),
  route('docs/:lang', 'routes/docs/docs-layout.tsx', [
    index('routes/docs/docs-index.ts'),
    route('search', 'routes/docs/docs-search.tsx'),
    route('*', 'routes/docs/docs-page.tsx'),
  ]),

  // * Pages
  layout('routes/layouts/default.tsx', [
    ...localizedPublicRoutes,
    ...outletAliasRoutes,
    index('routes/pages/home/home.tsx'),
    route('explore', 'routes/pages/explore/explore.tsx'),
    route('markets', 'routes/pages/markets/markets.tsx'),
    route('markets/:symbol', 'routes/pages/markets/market-detail.tsx'),
    route('services', 'routes/pages/services/catalog.tsx'),
    route('services/seller', 'routes/pages/services/seller.tsx'),
    route('services/seller/new', 'routes/pages/services/register.tsx'),
    route('services/seller/:serviceId/edit', 'routes/pages/services/register.tsx', {
      id: 'seller-service-version-editor',
    }),
    route('services/seller/:serviceId', 'routes/pages/services/manage.tsx'),
    route('services/results', 'routes/pages/services/history.tsx'),
    route('services/results/:resultId', 'routes/pages/services/result.tsx'),
    route('services/workspaces/:runId', 'routes/pages/services/workspace.tsx'),
    route('services/runs/:runId', 'routes/pages/services/run.tsx'),
    route('services/orders', 'routes/pages/services/orders.tsx'),
    route('services/orders/:orderId', 'routes/pages/services/order.tsx'),
    route('services/:serviceId/curation', 'routes/pages/services/curation.tsx'),
    route('services/:serviceId', 'routes/pages/services/detail.tsx'),
    route('outlet/purchases', 'routes/pages/outlet/purchases.tsx'),
    route(
      'outlet/purchases/:purchaseKind/:purchaseId',
      'routes/pages/outlet/purchase.tsx',
    ),
    route('outlet', 'routes/pages/outlet/outlet-layout.tsx', [
      index('routes/pages/outlet/outlet.tsx'),
      route('library', 'routes/pages/outlet/outlet-library.tsx'),
      route('favorites', 'routes/pages/outlet/outlet-favorites.tsx'),
    ]),
    route(':handle', 'routes/pages/users/user-profile-layout.tsx', [
      index('routes/pages/users/user-posts.tsx'),
      route('block-users', 'routes/pages/users/user-blocked-users.tsx'),
      route('accounts', 'routes/pages/users/user-accounts.tsx'),
      route('purchases', 'routes/pages/outlet/legacy-purchases.tsx'),
    ]),
    route('compose', 'routes/pages/compose/compose.tsx'),
    route('compose/signal', 'routes/pages/compose/signal-compose.tsx'),
    route('compose/quote', 'routes/pages/compose/quote-compose.tsx'),
    route('channels', 'routes/pages/channels/channels.tsx'),
    route('channels/:channelSlug', 'routes/pages/channels/channel-detail.tsx'),
    route('leaderboard', 'routes/pages/leaderboard/leaderboard.tsx'),
    route('activity', 'routes/pages/activity/activity.tsx'),
    route('activity/claim/bout/giwa-sepolia', 'routes/pages/activity/bout-claim.tsx'),
    route('bookmarks', 'routes/pages/bookmarks/bookmarks.tsx'),
    route('notifications', 'routes/pages/notifications/notifications.tsx'),
    route('terms/:langOrSlug?', 'routes/pages/legal/terms.tsx'),
    route('privacy/:langOrSlug?', 'routes/pages/legal/privacy.tsx'),
    route('posts/:postId/curation', 'routes/pages/post/curation/post-curation.tsx'),
    route('posts/:postId/edit', 'routes/pages/post/edit/post-edit.tsx'),
    route(
      'posts/:postId/connections',
      'routes/pages/post/connections/post-connections.tsx',
    ),
    route('posts/:postId/:lang?', 'routes/pages/post/post.tsx'),
  ]),

  route('resources/paid-services/*', 'routes/apis/paid-services.ts'),
  route('resources/outlet/items', 'routes/apis/outlet.ts'),
  route('resources/outlet/library', 'routes/apis/outlet-library.ts'),
  route('resources/outlet/favorites', 'routes/apis/outlet-favorites.ts'),
  route('resources/side-panel', 'routes/apis/side-panel.ts'),
  route('resources/explore-posts', 'routes/apis/explore-posts.ts'),
  route('resources/post-participations', 'routes/apis/post-participations.ts'),

  // Server-owned market resources keep Warehouse credentials out of the browser.
  route('resources/markets/assets', 'routes/apis/markets/assets.ts'),
  route('resources/markets/:symbol/stories', 'routes/apis/markets/stories.ts'),
  route('resources/markets/candles', 'routes/apis/markets/candles.ts'),

  // * Cookie actions. General REST APIs belong to the Fastify Server.
  ...prefix('api', [
    route('theme', 'routes/apis/theme.ts'),
    route('language', 'routes/apis/language.ts'),
    route('currency', 'routes/apis/currency.ts'),
  ]),
] satisfies RouteConfig;
