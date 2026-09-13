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
  viewKey?: string,
) {
  const key = [scopeKey, entryKey, queryHash];
  if (viewKey) key.push(viewKey);
  return JSON.stringify(key);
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
  // Masonry DOM order can differ from vertical order across lanes.
  const anchor = geometry.items.reduce<ListItemGeometry | undefined>((first, item) => {
    const visible =
      item.bottom > geometry.viewportTop &&
      item.top < geometry.viewportTop + geometry.viewportHeight;
    return visible && (!first || item.top < first.top) ? item : first;
  }, undefined);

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
    /** Absolute offset in the scroll element, available even for an unmounted item. */
    anchorScrollOffset?: number;
  },
) {
  const desired =
    geometry.anchorTop != null
      ? geometry.scrollTop +
        geometry.anchorTop -
        geometry.viewportTop -
        snapshot.anchorOffset
      : geometry.anchorScrollOffset != null
        ? geometry.anchorScrollOffset - snapshot.anchorOffset
        : snapshot.scrollTop;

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
