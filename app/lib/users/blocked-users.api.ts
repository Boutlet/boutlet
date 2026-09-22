import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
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
        ? uiText('profile.yourSessionHasExpiredPleaseLogInAgain_52360')
        : response.status === 403
          ? uiText('profile.youDonTHavePermissionToManageTheseBlockedUsers_0c9b7')
          : uiText('profile.weCouldnTCompleteYourRequestPleaseTryAgainShortly_021fd'),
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
      uiText('profile.yourLoginHasChangedPleaseRefreshThePage_415e2'),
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
    throw new BlockedUsersError(
      uiText('profile.weCouldnTLoadYourBlockedUsersPleaseTryAgain_01d99'),
    );
  return data as BlockedUsersPage;
}

export async function unblockUser(userId: string, signal: AbortSignal) {
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(userId))
    throw new Error(uiText('profile.thatUserIdIsnTValid_6b44d'));
  const data = await request(
    `/api/users/${encodeURIComponent(userId)}/block`,
    'DELETE',
    signal,
  );
  if (!isRecord(data) || data.userId !== userId || data.blocked !== false)
    throw new BlockedUsersError(
      uiText('profile.weCouldnTConfirmTheUserWasUnblockedPleaseRefresh_8dc8f'),
    );
}
