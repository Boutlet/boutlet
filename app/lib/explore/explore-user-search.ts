import type { UserSearchItem } from '~/common/types/data.types';
import { usersList } from '~/lib/api/users/users-list.api';
import { uiText } from '~/lib/i18n';

const EXPLORE_USER_LIMIT = 8;
const EXPLORE_USER_KEYWORD_LIMIT = 100;

export function normalizeExploreUserKeyword(value: string): string {
  const keyword = value.normalize('NFC').trim().replace(/^@+/, '').trim();
  return Array.from(keyword).slice(0, EXPLORE_USER_KEYWORD_LIMIT).join('').trimEnd();
}

/** A complete Hangul syllable is sufficient; isolated jamo never count as letters. */
export function canSearchExploreUsers(value: string): boolean {
  const keyword = normalizeExploreUserKeyword(value);
  if (/[가-힣]/u.test(keyword)) return true;
  const letters = keyword.replace(/\p{Script=Hangul}/gu, '').match(/[\p{L}\p{N}]/gu);
  return (letters?.length ?? 0) >= 2;
}

export class ExploreUserSearchError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ExploreUserSearchError';
  }
}

export async function searchExploreUsers(
  keyword: string,
  signal?: AbortSignal,
): Promise<UserSearchItem[]> {
  signal?.throwIfAborted();
  const normalizedKeyword = normalizeExploreUserKeyword(keyword);
  if (!canSearchExploreUsers(normalizedKeyword)) return [];

  const response = await usersList(
    { keyword: normalizedKeyword, limit: EXPLORE_USER_LIMIT },
    signal,
  );
  signal?.throwIfAborted();
  if (response.ok === false) {
    if (response.cause) throw response.cause;
    throw new ExploreUserSearchError(
      response.data?.error?.message ||
        uiText('explore.weCouldnTSearchForUsersPleaseTryAgain_9e3a5'),
      response.status,
    );
  }

  const items = response.data?.items;
  if (
    !Array.isArray(items) ||
    items.some(
      (user) =>
        !user ||
        typeof user.id !== 'string' ||
        !user.id.trim() ||
        typeof user.displayName !== 'string' ||
        typeof user.handle !== 'string',
    )
  )
    throw new ExploreUserSearchError(
      uiText('explore.weCouldnTReadTheUserSearchResponse_05900'),
    );

  return items.filter((user) => user.handle.trim()).slice(0, EXPLORE_USER_LIMIT);
}
