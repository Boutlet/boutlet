import type { ActivityPageData } from './types';

/** A stored review/appeal boundary invalidates even an otherwise fresh tab cache. */
export function activityTransitionAt(data: ActivityPageData): number | null {
  const value = data.nextTransitionAt ? Date.parse(data.nextTransitionAt) : NaN;
  return Number.isFinite(value) ? value : null;
}

/** Chunk distant deadlines so browsers cannot overflow their signed timer delay. */
export function scheduleActivityTransition(at: number, refresh: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  let canceled = false;
  const tick = () => {
    if (canceled) return;
    const remaining = at - Date.now();
    if (remaining <= 0) refresh();
    else timer = setTimeout(tick, Math.min(remaining + 25, 2_147_483_647));
  };
  timer = setTimeout(tick, Math.max(0, Math.min(at - Date.now() + 25, 2_147_483_647)));
  return () => {
    canceled = true;
    clearTimeout(timer);
  };
}
