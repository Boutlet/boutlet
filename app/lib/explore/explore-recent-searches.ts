import { EXPLORE_QUERY_MAX_LENGTH } from './explore-filters';

const EMPTY: readonly string[] = [];
const LIMIT = 10;
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const exploreRecentSearchesKey = (viewerId?: string | null) =>
  `boutlet:explore:recent-searches:v1:${viewerId ? `user:${viewerId}` : 'guest'}`;

function normalize(value: string) {
  return value.trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
}
function clean(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return EMPTY;
  const seen = new Set<string>();
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map(normalize)
    .filter((entry) => {
      const key = entry.toLowerCase();
      if (!entry || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMIT);
}

/** Each hook owns its store; SSR never shares a viewer's history between requests. */
export function createExploreRecentSearchesStore(
  key: string,
  storage: () => StorageAccess | undefined = () =>
    typeof window === 'undefined' ? undefined : window.localStorage,
) {
  let loaded = false;
  let snapshot = EMPTY;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  const refresh = () => {
    loaded = true;
    try {
      const target = storage();
      if (!target) return;
      const next = clean(JSON.parse(target.getItem(key) ?? '[]'));
      if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
      snapshot = next;
      emit();
    } catch {
      // An unavailable browser store must not prevent searching.
    }
  };
  const getSnapshot = () => {
    if (!loaded) refresh();
    return snapshot;
  };
  const update = (next: readonly string[]) => {
    snapshot = next;
    loaded = true;
    try {
      const target = storage();
      if (next.length) target?.setItem(key, JSON.stringify(next));
      else target?.removeItem(key);
    } catch {
      // Keep this session's history usable when persistence is blocked.
    }
    emit();
  };
  return {
    getSnapshot,
    getServerSnapshot: () => EMPTY,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    add(value: string) {
      const term = normalize(value);
      if (term) update(clean([term, ...getSnapshot()]));
    },
    remove(value: string) {
      const term = normalize(value).toLowerCase();
      update(getSnapshot().filter((entry) => entry.toLowerCase() !== term));
    },
    clear() {
      update(EMPTY);
    },
  };
}
