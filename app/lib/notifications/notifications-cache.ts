import type { InfiniteData } from '@tanstack/react-query';

import type { NotificationPage } from './notifications.types';

export function applyNotificationReads(
  data: InfiniteData<NotificationPage> | undefined,
  ids: string[] | 'all',
) {
  if (!data) return data;
  const selected = ids === 'all' ? null : new Set(ids);
  const changed = new Set<string>();
  const readAt = new Date().toISOString();
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.map((item) => {
      if (item.status !== 'UNREAD' || (selected && !selected.has(item.id))) return item;
      changed.add(item.id);
      return { ...item, status: 'READ' as const, readAt };
    }),
  }));
  if (pages[0])
    pages[0] = {
      ...pages[0],
      unreadCount:
        ids === 'all' ? 0 : Math.max(0, (pages[0].unreadCount ?? 0) - changed.size),
    };
  return { ...data, pages };
}
