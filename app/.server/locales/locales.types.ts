// TODO: locale 네임스페이스 파일 추가 시, 해당 파일 타입 추가
export type CommonJson = typeof import('./en/common.json');
export type HomeJson = typeof import('./en/home.json');
export type ChannelJson = typeof import('./en/channel.json');
export type NotificationsJson = typeof import('./en/notifications.json');
export type BookmarksJson = typeof import('./en/bookmarks.json');
export type ComposeJson = typeof import('./en/compose.json');
export type ErrorJson = typeof import('./en/error.json');
export type RegisterJson = typeof import('./en/register.json');
export type CryptoJson = typeof import('./en/crypto.json');
export type DiscoverJson = typeof import('./en/discover.json');
export type CollectionsJson = typeof import('./en/collections.json');
export type ExplorerJson = typeof import('./en/explorer.json');
export type AgentsDiscoverJson = typeof import('./en/agents-discover.json');
export type AccountJson = typeof import('./en/account.json');
export type FaucetJson = typeof import('./en/faucet.json');
export type PurchaseJson = typeof import('./en/purchase.json');
export type CurationJson = typeof import('./en/curation.json');

// TODO: locale 네임스페이스 파일 추가 시, 해당 맵에 추가
export type NamespaceMap = {
  common: CommonJson;
  error: ErrorJson;
  register: RegisterJson;
  home: HomeJson;
  channel: ChannelJson;
  notifications: NotificationsJson;
  bookmarks: BookmarksJson;
  compose: ComposeJson;
  crypto: CryptoJson;
  discover: DiscoverJson;
  collections: CollectionsJson;
  explorer: ExplorerJson;
  'agents-discover': AgentsDiscoverJson;
  account: AccountJson;
  faucet: FaucetJson;
  purchase: PurchaseJson;
  curation: CurationJson;
};

export type Namespace = keyof NamespaceMap;
export type NonCommonNamespace = Exclude<Namespace, 'common'>;
