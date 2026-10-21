/** Fetch data ahead of the viewport without expanding the mounted card range. */
export function listPrefetchDistance(height: number, viewportMultiplier?: number) {
  if (!Number.isFinite(height) || height <= 0) return 0;
  if (
    viewportMultiplier === undefined ||
    !Number.isFinite(viewportMultiplier) ||
    viewportMultiplier <= 0
  )
    return 400;
  return Math.round(Math.min(2400, Math.max(800, height * viewportMultiplier)));
}

type Progress = {
  scopeKey?: string;
  progressKey?: string;
  loadedPageCount?: number;
  itemCount?: number;
};
type Ticket = { progressKey?: string };

/** An observer resize/remount must not submit the same cursor again. */
export class ListPrefetchGate {
  private progress: Progress | undefined;
  private pending: Ticket | null = null;
  private lastRequested: string | undefined;
  private stalled = false;
  private failed = false;

  update(next: Progress) {
    const previous = this.progress;
    if (!previous || previous.scopeKey !== next.scopeKey) {
      this.pending = null;
      this.lastRequested = undefined;
      this.stalled = false;
      this.failed = false;
    } else if (previous.progressKey !== next.progressKey) {
      const before = previous.loadedPageCount;
      const after = next.loadedPageCount;
      if (before !== undefined && after !== undefined && after > before) {
        this.stalled =
          next.itemCount !== undefined &&
          previous.itemCount !== undefined &&
          next.itemCount <= previous.itemCount;
      } else {
        // A fresh head or a reset list may retain the same number of items.
        this.stalled = false;
      }
      this.failed = false;
    }
    if ((next.itemCount ?? 0) > (previous?.itemCount ?? 0)) this.stalled = false;
    this.progress = next;
  }

  request(): Ticket | null {
    const key = this.progress?.progressKey;
    if (
      this.pending ||
      (key !== undefined && (this.stalled || this.failed || this.lastRequested === key))
    )
      return null;
    const ticket = { progressKey: key };
    this.pending = ticket;
    this.lastRequested = key;
    return ticket;
  }

  settle(ticket: Ticket, failed: boolean) {
    if (this.pending !== ticket) return false;
    this.pending = null;
    // Query observers resolve errors as results rather than rejecting promises.
    if (this.progress?.progressKey === ticket.progressKey) this.failed = failed;
    return true;
  }
}

export function listPrefetchFailed(result: unknown): boolean {
  return Array.isArray(result)
    ? result.some(listPrefetchFailed)
    : !!result &&
        typeof result === 'object' &&
        'isError' in result &&
        result.isError === true;
}
