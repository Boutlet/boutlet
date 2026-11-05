import {
  notifyManager,
  type QueryClient,
  type QueryFilters,
} from '@tanstack/react-query';

import type { InfiniteListData } from './types';

type Entity = { id: string };
type ItemUpdate<Item extends Entity> = Partial<Omit<Item, 'id'>> | ((item: Item) => Item);

export type ListOperation<Item extends Entity> =
  | { type: 'insert'; item: Item; position?: 'start' | 'end' }
  | { type: 'update'; id: string; update: ItemUpdate<Item> }
  | { type: 'remove'; id: string }
  | { type: 'replace'; id: string; item: Item; existingOnly?: boolean };

type CacheData = InfiniteListData<Entity, unknown>;
type Layer = {
  sequence: number;
  operation: ListOperation<Entity>;
  state: 'pending' | 'committed' | 'rejected';
};
type RecordState = {
  queryHash: string;
  queryKey: readonly unknown[];
  base: CacheData;
  rendered: CacheData;
  aliases: Map<string, string>;
  layers: Layer[];
  writing: boolean;
};

function isListData(value: unknown): value is CacheData {
  if (!value || typeof value !== 'object') return false;
  const data = value as CacheData;
  return (
    Array.isArray(data.pages) &&
    Array.isArray(data.pageParams) &&
    data.pages.length === data.pageParams.length &&
    data.pages.every((page) => Array.isArray(page.items))
  );
}

function resolveId(id: string, aliases: Map<string, string>) {
  const visited = new Set<string>();
  while (aliases.has(id) && !visited.has(id)) {
    visited.add(id);
    id = aliases.get(id)!;
  }
  return id;
}

function applyOperation(
  data: CacheData,
  operation: ListOperation<Entity>,
  aliases: Map<string, string>,
): CacheData {
  if (!data.pages.length) return data;
  const id = resolveId(
    operation.type === 'insert' ? operation.item.id : operation.id,
    aliases,
  );
  const replacementId = operation.type === 'replace' ? operation.item.id : id;
  if (
    operation.type === 'replace' &&
    operation.existingOnly &&
    !data.pages.some((page) => page.items.some((item) => item.id === id))
  )
    return data;
  let found = false;
  const seen = new Set<string>();
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.flatMap((item) => {
      let next = item;
      if (item.id === id) {
        found = true;
        if (operation.type === 'remove') return [];
        if (operation.type === 'update') {
          next = {
            ...(typeof operation.update === 'function'
              ? operation.update(item)
              : { ...item, ...operation.update }),
            id: item.id,
          };
        } else {
          next = { ...operation.item, id: replacementId };
        }
      } else if (operation.type === 'replace' && item.id === replacementId) {
        // A real ID may already have arrived in a later page before creation settled.
        return [];
      }
      if (seen.has(next.id)) return [];
      seen.add(next.id);
      return [next];
    }),
  }));
  if (
    !found &&
    (operation.type === 'insert' ||
      (operation.type === 'replace' && !operation.existingOnly))
  ) {
    const item = { ...operation.item, id: replacementId };
    if (operation.type === 'insert' && operation.position === 'end') {
      pages[pages.length - 1].items.push(item);
    } else {
      pages[0].items.unshift(item);
    }
  }
  if (operation.type === 'replace' && id !== replacementId) {
    aliases.set(id, replacementId);
  }
  return { ...data, pages };
}

/** Keep in-flight edits on their baseline while accepting other items and new pages. */
function rebaseExternalData(record: RecordState, incoming: CacheData): CacheData {
  const touched = new Set<string>();
  const aliases = new Map(record.aliases);
  for (const layer of record.layers) {
    if (layer.state === 'rejected') continue;
    const operation = layer.operation;
    touched.add(
      resolveId(operation.type === 'insert' ? operation.item.id : operation.id, aliases),
    );
    if (operation.type === 'replace') {
      touched.add(operation.item.id);
      aliases.set(operation.id, operation.item.id);
    }
  }
  const baseline = new Map(
    record.base.pages.flatMap((page) =>
      page.items.map((item) => [item.id, item] as const),
    ),
  );
  const present = new Set<string>();
  const pages = incoming.pages.map((page) => ({
    ...page,
    items: page.items.flatMap((item) => {
      const value = touched.has(item.id) ? baseline.get(item.id) : item;
      if (!value || present.has(value.id)) return [];
      present.add(value.id);
      return [value];
    }),
  }));
  // A next-page request can inherit an optimistic deletion. Restore its baseline
  // before replaying layers so rejecting that deletion can still recover the item.
  record.base.pages.forEach((page, pageIndex) => {
    page.items.forEach((item, itemIndex) => {
      if (!touched.has(item.id) || present.has(item.id) || !pages.length) return;
      const destination = pages[Math.min(pageIndex, pages.length - 1)].items;
      const nextId = page.items
        .slice(itemIndex + 1)
        .find((next) => present.has(next.id))?.id;
      const nextIndex = destination.findIndex((next) => next.id === nextId);
      destination.splice(nextIndex < 0 ? destination.length : nextIndex, 0, item);
      present.add(item.id);
    });
  });
  return { ...incoming, pages };
}

function createCoordinator(client: QueryClient) {
  const records = new Map<string, RecordState>();
  let sequence = 0;

  function publish(record: RecordState) {
    if (records.get(record.queryHash) !== record) return;
    const aliases = new Map(record.aliases);
    const rendered = record.layers.reduce(
      (data, layer) =>
        layer.state === 'rejected'
          ? data
          : applyOperation(data, layer.operation, aliases),
      record.base,
    );
    record.writing = true;
    try {
      client.setQueryData(record.queryKey, rendered, {
        updatedAt: client.getQueryState(record.queryKey)?.dataUpdatedAt,
      });
      record.rendered = client.getQueryData(record.queryKey)!;
    } finally {
      record.writing = false;
    }
  }

  client.getQueryCache().subscribe((event) => {
    const record = records.get(event.query.queryHash);
    if (!record || record.writing) return;
    if (event.type === 'removed') {
      records.delete(record.queryHash);
      return;
    }
    if (event.type !== 'updated') return;
    const incoming = event.query.state.data;
    if (!isListData(incoming)) {
      records.delete(record.queryHash);
    } else if (incoming !== record.rendered) {
      record.base = rebaseExternalData(record, incoming);
      publish(record);
    }
  });

  async function begin(filters: QueryFilters, operation: ListOperation<Entity>) {
    const operationSequence = sequence++;
    const queries = client.getQueryCache().findAll(filters);
    await client.cancelQueries(filters);
    const targets: { record: RecordState; layer: Layer }[] = [];
    notifyManager.batch(() => {
      for (const query of queries) {
        // Cancellation yields: a session reset can replace a query under the same key.
        if (client.getQueryCache().get(query.queryHash) !== query) continue;
        if (!isListData(query.state.data)) continue;
        let record = records.get(query.queryHash);
        if (!record) {
          record = {
            queryHash: query.queryHash,
            queryKey: query.queryKey,
            base: query.state.data,
            rendered: query.state.data,
            aliases: new Map(),
            layers: [],
            writing: false,
          };
          records.set(query.queryHash, record);
        }
        const layer: Layer = {
          sequence: operationSequence,
          operation,
          state: 'pending',
        };
        record.layers.push(layer);
        record.layers.sort((left, right) => left.sequence - right.sequence);
        targets.push({ record, layer });
        publish(record);
      }
    });
    return targets;
  }

  function settle(
    targets: Awaited<ReturnType<typeof begin>>,
    state: 'committed' | 'rejected',
    operation?: ListOperation<Entity>,
  ) {
    notifyManager.batch(() => {
      for (const { record, layer } of targets) {
        // Removed caches (for example on logout) must never be resurrected.
        if (records.get(record.queryHash) !== record) continue;
        layer.state = state;
        if (operation) layer.operation = operation;
        while (record.layers[0] && record.layers[0].state !== 'pending') {
          const settled = record.layers.shift()!;
          if (settled.state === 'committed') {
            record.base = applyOperation(record.base, settled.operation, record.aliases);
          }
        }
        publish(record);
        if (!record.layers.length) records.delete(record.queryHash);
      }
    });
  }

  return { begin, settle };
}

// Separate hook instances share mutation ordering; separate SSR clients share nothing.
const coordinators = new WeakMap<QueryClient, ReturnType<typeof createCoordinator>>();

/**
 * Mutate only existing list caches selected by TanStack Query's standard filters.
 * Updaters must be pure: optimistic layers are replayed when another request settles.
 * Insert upserts an existing ID in place. Replace reconciles temporary IDs.
 * A replace marked existingOnly never adds a row to a frozen snapshot.
 */
export function createListCacheActions<Item extends Entity, Resources = unknown>(
  client: QueryClient,
  filters: QueryFilters,
) {
  // Resources remain part of each page; operations only change the items collection.
  type Data = InfiniteListData<Item, Resources>;
  let coordinator = coordinators.get(client);
  if (!coordinator) {
    coordinator = createCoordinator(client);
    coordinators.set(client, coordinator);
  }
  const shared = coordinator;

  async function apply(operation: ListOperation<Item>) {
    const targets = await shared.begin(filters, operation as ListOperation<Entity>);
    shared.settle(targets, 'committed');
  }

  async function optimistic<Result>(
    operation: ListOperation<Item>,
    request: () => Promise<Result>,
    options?: { reconcile?: (result: Result) => ListOperation<Item> },
  ): Promise<Result> {
    const targets = await shared.begin(filters, operation as ListOperation<Entity>);
    try {
      const result = await request();
      const confirmed = options?.reconcile?.(result);
      shared.settle(targets, 'committed', confirmed as ListOperation<Entity> | undefined);
      return result;
    } catch (error) {
      shared.settle(targets, 'rejected');
      throw error;
    }
  }

  return {
    insert: (item: Item, options?: { position?: 'start' | 'end' }) =>
      apply({ type: 'insert', item, ...options }),
    update: (id: string, update: ItemUpdate<Item>) =>
      apply({ type: 'update', id, update }),
    remove: (id: string) => apply({ type: 'remove', id }),
    replace: (id: string, item: Item) => apply({ type: 'replace', id, item }),
    optimistic,
    getData: () => client.getQueriesData<Data>(filters),
  };
}
