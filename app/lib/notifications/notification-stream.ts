import { StreamTopic } from '~/common/stream-topics';
import type { SafeNotification } from '~/common/types/data.types';

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Both legacy push and versioned upsert messages replace a row by ID. */
export function parseNotificationStream(value: unknown, viewerId: string) {
  if (!object(value) || value.topic !== StreamTopic.NOTIFICATIONS || !object(value.data))
    return null;
  const payload = value.data;
  if (
    payload.kind !== 'notification' ||
    !object(payload.bucket) ||
    payload.bucket.recipientId !== viewerId ||
    !Array.isArray(payload.ops)
  )
    return null;
  const notifications = payload.ops.flatMap((operation) => {
    if (!object(operation) || !['push', 'upsert'].includes(String(operation.op)))
      return [];
    const item = operation.notification;
    if (
      !object(item) ||
      typeof item.id !== 'string' ||
      item.recipientId !== viewerId ||
      typeof item.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(item.createdAt)) ||
      !['READ', 'UNREAD', 'ARCHIVED'].includes(String(item.status))
    )
      return [];
    return [item as unknown as SafeNotification];
  });
  return {
    notifications,
    unreadCount:
      typeof payload.unreadCount === 'number' &&
      Number.isInteger(payload.unreadCount) &&
      payload.unreadCount >= 0
        ? payload.unreadCount
        : undefined,
    snapshotAsOf:
      typeof payload.snapshotAsOf === 'string' &&
      Number.isFinite(Date.parse(payload.snapshotAsOf))
        ? payload.snapshotAsOf
        : undefined,
  };
}
