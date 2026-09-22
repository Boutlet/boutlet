export const POST_VIEW_WINDOW_MS = 30 * 60 * 1_000;
export const POST_VIEW_LEDGER_KEY = 'boutlet:post-views:v1';
const MAX_ENTRIES = 2_000;

type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;

/** Only dedupe deadlines persist. Optimistic counts never survive a fresh document. */
export class ViewLedger {
  private entries = new Map<string, number>();
  constructor(
    private storage?: StoragePort,
    private now = Date.now,
  ) {}

  private load() {
    try {
      const rows: unknown = JSON.parse(
        this.storage?.getItem(POST_VIEW_LEDGER_KEY) ?? '[]',
      );
      if (!Array.isArray(rows)) return;
      for (const row of rows.slice(-MAX_ENTRIES)) {
        if (
          Array.isArray(row) &&
          typeof row[0] === 'string' &&
          /^[a-zA-Z0-9_-]{1,128}$/.test(row[0]) &&
          typeof row[1] === 'number' &&
          Number.isFinite(row[1]) &&
          row[1] > this.now() &&
          row[1] <= this.now() + POST_VIEW_WINDOW_MS + 5_000
        ) {
          this.entries.set(row[0], Math.max(this.entries.get(row[0]) ?? 0, row[1]));
        }
      }
    } catch {
      /* Private browsing/storage restrictions leave in-memory dedupe intact. */
    }
    this.prune();
  }

  private prune() {
    for (const [id, until] of this.entries)
      if (until <= this.now()) this.entries.delete(id);
    if (this.entries.size > MAX_ENTRIES) {
      this.entries = new Map(
        [...this.entries].sort((a, b) => b[1] - a[1]).slice(0, MAX_ENTRIES),
      );
    }
  }

  claim(postId: string) {
    // Refresh before the synchronous claim to see other tabs' latest writes.
    // Cross-tab races and visitor-cookie rotations are still resolved by Server.
    this.load();
    if ((this.entries.get(postId) ?? 0) > this.now()) return false;
    this.mark(postId, this.now() + POST_VIEW_WINDOW_MS);
    return true;
  }

  mark(postId: string, until: number) {
    this.load();
    if (!Number.isFinite(until) || until <= this.now()) return;
    this.entries.set(postId, Math.min(until, this.now() + POST_VIEW_WINDOW_MS));
    this.prune();
    try {
      this.storage?.setItem(POST_VIEW_LEDGER_KEY, JSON.stringify([...this.entries]));
    } catch {
      /* Best effort. */
    }
  }
}
