export type PostReadSource =
  | 'FEED_EXPAND'
  | 'FEED_SHORT'
  | 'DETAIL'
  | 'COMMENTS_EXPAND'
  | 'COMMENTS_SHORT';
export type ReadSurface = 'feed' | 'detail' | 'comments';
export type ReadContentState = { ready: boolean; truncated: boolean; expanded: boolean };
export type QualifiedPostRead = {
  postId: string;
  source: PostReadSource;
  visibleMs: number;
};

// Keep thresholds in sync with Server's post-read-policy.ts.
export function readRequirement(
  type: string,
  surface: ReadSurface,
  state: ReadContentState,
): { source: PostReadSource; minimumMs: number } | null {
  if (!state.ready || state.truncated || !['NOTE', 'ARTICLE'].includes(type)) return null;
  if (surface === 'detail') return { source: 'DETAIL', minimumMs: 2000 };
  if (surface === 'feed' && type !== 'NOTE') return null;
  if (state.expanded)
    return {
      source: surface === 'feed' ? 'FEED_EXPAND' : 'COMMENTS_EXPAND',
      minimumMs: 2000,
    };
  if (type !== 'NOTE') return null;
  return {
    source: surface === 'feed' ? 'FEED_SHORT' : 'COMMENTS_SHORT',
    minimumMs: 3000,
  };
}

/** Continuous foreground exposure; scrolling away or covering the body resets it. */
export class ReadDwell {
  private since: number | null = null;
  private lastCheck: number | null = null;
  constructor(private minimumMs: number) {}
  update(visible: boolean, now: number): boolean {
    // Suspended/throttled pages must not count unobserved time after resuming.
    if (this.lastCheck !== null && (now < this.lastCheck || now - this.lastCheck > 1000))
      this.since = null;
    this.lastCheck = now;
    if (!visible) {
      this.since = null;
      return false;
    }
    this.since ??= now;
    return now - this.since >= this.minimumMs;
  }
}
