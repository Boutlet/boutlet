import { useCallback, useSyncExternalStore } from 'react';

import {
  isRewardSubmissionClosed,
  rewardSubmissionDeadline,
  type RewardSubmissionSource,
} from '~/lib/posts/reward-submission-state';

/** One deadline timer, plus wake/focus checks; never poll or change publication eligibility. */
export function useRewardSubmissionClosed(
  source: RewardSubmissionSource | null | undefined,
  snapshotAt?: number,
): boolean {
  const deadline = rewardSubmissionDeadline(source);
  const closedByStatus = isRewardSubmissionClosed(source, -Infinity);
  const getSnapshot = useCallback(
    () => closedByStatus || (deadline !== null && Date.now() >= deadline),
    [closedByStatus, deadline],
  );
  const getServerSnapshot = useCallback(
    () => closedByStatus || (deadline !== null && (snapshotAt ?? 0) >= deadline),
    [closedByStatus, deadline, snapshotAt],
  );
  const subscribe = useCallback(
    (notify: () => void) => {
      if (deadline === null || closedByStatus) return () => {};
      let timer: ReturnType<typeof setTimeout> | undefined;
      const check = () => {
        if (timer !== undefined) clearTimeout(timer);
        notify();
        const remaining = deadline - Date.now();
        if (remaining > 0) timer = setTimeout(check, Math.min(remaining, 2_147_483_647));
      };
      check();
      window.addEventListener('focus', check);
      document.addEventListener('visibilitychange', check);
      return () => {
        if (timer !== undefined) clearTimeout(timer);
        window.removeEventListener('focus', check);
        document.removeEventListener('visibilitychange', check);
      };
    },
    [closedByStatus, deadline],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
