import type { InfiniteData } from '@tanstack/react-query';

/** The first streamed page and every subsequent API page share this contract. */
export type ListPage<Item, Resources> = {
  items: Item[];
  nextCursor: string | null;
  resources: Resources;
  fetchedAt: number;
  /** Total matching items before pagination, when provided by the endpoint. */
  totalCount?: number;
};

export type InfiniteListData<Item, Resources> = InfiniteData<
  ListPage<Item, Resources>,
  string | null
>;

export const LIST_CACHE_TIME = 30 * 60 * 1000;
