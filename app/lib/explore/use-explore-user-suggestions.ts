import { useEffect, useState } from 'react';

import { normalizeExploreUserKeyword, searchExploreUsers } from './explore-user-search';
import {
  scheduleExploreUserSearch,
  type UserSuggestions,
} from './explore-user-suggestions';

export function useExploreUserSuggestions(
  value: string,
  enabled: boolean,
  viewerId?: string | null,
): UserSuggestions {
  const keyword = normalizeExploreUserKeyword(value);
  const key = JSON.stringify([viewerId ?? null, keyword]);
  const [result, setResult] = useState<UserSuggestions & { key: string }>({
    key: '',
    status: 'idle',
    users: [],
  });
  useEffect(() => {
    if (!enabled || !keyword) return;
    return scheduleExploreUserSearch(keyword, searchExploreUsers, (next) =>
      setResult({ ...next, key }),
    );
  }, [enabled, keyword, key]);
  if (!enabled || !keyword) return { status: 'idle', users: [] };
  // Hide old results immediately, before the new debounce effect runs.
  return result.key === key ? result : { status: 'loading', users: [] };
}
