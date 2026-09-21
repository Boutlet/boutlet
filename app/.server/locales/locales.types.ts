type CommonLocaleModule = typeof import('./en/common/index');
type NotificationsLocaleModule = typeof import('./en/notifications/index');
type ErrorLocaleModule = typeof import('./en/error/index');

export type CommonJson = CommonLocaleModule['default'];
export type ErrorJson = ErrorLocaleModule['default'];

export type NotificationsJson = NotificationsLocaleModule['default'];

export type NamespaceMap = {
  markets: (typeof import('~/locales/en/markets'))['default'];
  auth: (typeof import('~/locales/en/auth'))['default'];
  channels: (typeof import('~/locales/en/channels'))['default'];
  comments: (typeof import('~/locales/en/comments'))['default'];
  editor: (typeof import('~/locales/en/editor'))['default'];
  explore: (typeof import('~/locales/en/explore'))['default'];
  posts: (typeof import('~/locales/en/posts'))['default'];
  profile: (typeof import('~/locales/en/profile'))['default'];
  shared: (typeof import('~/locales/en/shared'))['default'];
  shell: (typeof import('~/locales/en/shell'))['default'];
  wallet: (typeof import('~/locales/en/wallet'))['default'];
  notifications: NotificationsJson;
  common: CommonJson;
  error: ErrorJson;
};

export type Namespace = keyof NamespaceMap;
export type NonCommonNamespace = Exclude<Namespace, 'common'>;

type UnionToIntersection<T> = (T extends unknown ? (value: T) => void : never) extends (
  value: infer Intersection,
) => void
  ? Intersection
  : never;

export type LocalizedJson<N extends NonCommonNamespace> = CommonJson & NamespaceMap[N];

export type LocalizedJsonList<N extends readonly NonCommonNamespace[]> = CommonJson &
  UnionToIntersection<NamespaceMap[N[number]]>;
