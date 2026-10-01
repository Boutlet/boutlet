import type { UserSearchItem } from '~/common/types/data.types';

export const EXPLORE_USER_SEARCH_DELAY = 250;
export type UserSuggestions = {
  status: 'idle' | 'loading' | 'success' | 'error';
  users: UserSearchItem[];
};

/** Cancellation covers both the debounce timer and late/abort-ignoring responses. */
export function scheduleExploreUserSearch(
  keyword: string,
  search: (keyword: string, signal: AbortSignal) => Promise<UserSearchItem[]>,
  onResult: (result: UserSuggestions) => void,
) {
  const controller = new AbortController();
  onResult({ status: 'loading', users: [] });
  const timer = setTimeout(async () => {
    try {
      const users = await search(keyword, controller.signal);
      if (!controller.signal.aborted) onResult({ status: 'success', users });
    } catch {
      if (!controller.signal.aborted) onResult({ status: 'error', users: [] });
    }
  }, EXPLORE_USER_SEARCH_DELAY);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
