import { safeFetch } from '~/lib/fetch';
import { isRecord } from '~/lib/posts/home-posts.dto';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';

export type BlockedUser = Pick<
  PublicUserProfile,
  'id' | 'handle' | 'displayName' | 'currentAvatar'
> & { blockedAt: string };
export type BlockedUsersPage = {
  viewerId: string;
  items: BlockedUser[];
  cursor: string | null;
};
export const blockedUsersKey = (viewerId: string) =>
  ['lists', 'blocked-users', { viewerId }] as const;

export class BlockedUsersError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'BlockedUsersError';
  }
}

async function request(path: string, method: 'GET' | 'DELETE', signal: AbortSignal) {
  signal.throwIfAborted();
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  signal.throwIfAborted();
  if (!response.ok)
    throw new BlockedUsersError(
      response.status === 401
        ? '로그인이 만료되었어요. 다시 로그인해주세요.'
        : response.status === 403
          ? '차단 사용자 관리에 접근할 권한이 없어요.'
          : '요청을 처리하지 못했어요. 잠시 후 다시 시도해주세요.',
      response.status,
    );
  return response.data;
}

export async function listBlockedUsers(
  viewerId: string,
  cursor: string | null,
  signal: AbortSignal,
): Promise<BlockedUsersPage> {
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('cursor', cursor);
  const data = await request(`/api/users/me/blocked-users?${query}`, 'GET', signal);
  if (!isRecord(data) || data.viewerId !== viewerId)
    throw new BlockedUsersError(
      '로그인 정보가 변경되었어요. 페이지를 새로고침해주세요.',
      401,
    );
  if (
    !(
      data.cursor === null ||
      (typeof data.cursor === 'string' &&
        data.cursor.length > 0 &&
        data.cursor !== cursor)
    ) ||
    !Array.isArray(data.items) ||
    data.items.some(
      (item) =>
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        !item.id ||
        typeof item.displayName !== 'string' ||
        typeof item.handle !== 'string' ||
        typeof item.blockedAt !== 'string' ||
        !(
          item.currentAvatar === null ||
          (isRecord(item.currentAvatar) && typeof item.currentAvatar.id === 'string')
        ),
    )
  )
    throw new BlockedUsersError('차단 목록 응답을 확인하지 못했어요. 다시 시도해주세요.');
  return data as BlockedUsersPage;
}

export async function unblockUser(userId: string, signal: AbortSignal) {
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(userId))
    throw new Error('사용자 ID가 올바르지 않아요.');
  const data = await request(
    `/api/users/${encodeURIComponent(userId)}/block`,
    'DELETE',
    signal,
  );
  if (!isRecord(data) || data.userId !== userId || data.blocked !== false)
    throw new BlockedUsersError(
      '차단 해제 결과를 확인하지 못했어요. 목록을 새로고침해주세요.',
    );
}
