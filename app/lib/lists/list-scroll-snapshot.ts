export const LIST_SCROLL_SNAPSHOT_TTL = 30 * 60 * 1000;

export type ListScrollSnapshot = {
  scrollTop: number;
  anchorId: string | null;
  anchorOffset: number;
  savedAt: number;
};

export type ListItemGeometry = { id: string; top: number; bottom: number };

export function createListScrollKey(
  scopeKey: string,
  entryKey: string,
  queryHash: string,
) {
  return JSON.stringify([scopeKey, entryKey, queryHash]);
}

export function captureListScrollSnapshot(
  geometry: {
    scrollTop: number;
    viewportTop: number;
    viewportHeight: number;
    items: ListItemGeometry[];
  },
  now = Date.now(),
): ListScrollSnapshot {
  const anchor = geometry.items.find(
    (item) =>
      item.bottom > geometry.viewportTop &&
      item.top < geometry.viewportTop + geometry.viewportHeight,
  );

  return {
    scrollTop: Math.max(0, geometry.scrollTop),
    anchorId: anchor?.id ?? null,
    anchorOffset: anchor ? anchor.top - geometry.viewportTop : 0,
    savedAt: now,
  };
}

export function getListScrollTarget(
  snapshot: ListScrollSnapshot,
  geometry: {
    scrollTop: number;
    viewportTop: number;
    scrollHeight: number;
    viewportHeight: number;
    anchorTop?: number;
  },
) {
  const desired =
    geometry.anchorTop == null
      ? snapshot.scrollTop
      : geometry.scrollTop +
        geometry.anchorTop -
        geometry.viewportTop -
        snapshot.anchorOffset;

  return Math.max(0, Math.min(desired, geometry.scrollHeight - geometry.viewportHeight));
}

// Browser memory only: snapshots contain no list data and expire with the list cache.
export function createListScrollSnapshotStore(
  ttl = LIST_SCROLL_SNAPSHOT_TTL,
  maxEntries = 100,
) {
  const entries = new Map<string, { scopeKey: string; snapshot: ListScrollSnapshot }>();

  const prune = (now: number) => {
    for (const [key, { snapshot }] of entries) {
      if (now - snapshot.savedAt >= ttl) entries.delete(key);
    }
  };

  return {
    get(key: string, now = Date.now()) {
      prune(now);
      return entries.get(key)?.snapshot;
    },
    set(key: string, scopeKey: string, snapshot: ListScrollSnapshot) {
      prune(snapshot.savedAt);
      entries.delete(key);
      entries.set(key, { scopeKey, snapshot });
      while (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
    },
    clearScope(scopeKey: string) {
      for (const [key, entry] of entries) {
        if (entry.scopeKey === scopeKey) entries.delete(key);
      }
    },
  };
}

export const listScrollSnapshots = createListScrollSnapshotStore();
