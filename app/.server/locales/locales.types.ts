type CommonLocaleModule = typeof import('./en/common/index');
type NotificationsLocaleModule = typeof import('./en/notifications/index');
type ErrorLocaleModule = typeof import('./en/error/index');

export type CommonJson = CommonLocaleModule['default'];
export type ErrorJson = ErrorLocaleModule['default'];

export type NotificationsJson = NotificationsLocaleModule['default'];

export type NamespaceMap = {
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
