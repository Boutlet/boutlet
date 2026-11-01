type RetentionState = { near: boolean; interacting: boolean };
type Entry = RetentionState & {
  rank: number;
  retained: boolean;
  notify: (retained: boolean) => void;
};

/** Only far, inactive viewers compete for a small recent-viewer budget. */
export class EmbedRetentionPool {
  private readonly entries = new Set<Entry>();
  private sequence = 0;

  constructor(private limit: number) {}

  get size() {
    return this.entries.size;
  }

  setLimit(limit: number) {
    if (this.limit === limit) return;
    this.limit = limit;
    this.rebalance();
  }

  register(notify: Entry['notify']) {
    const entry: Entry = {
      near: false,
      interacting: false,
      rank: ++this.sequence,
      retained: false,
      notify,
    };
    this.entries.add(entry);
    this.rebalance();
    return {
      update: (state: RetentionState) => {
        if (!this.entries.has(entry)) return;
        if (entry.near !== state.near || entry.interacting !== state.interacting)
          entry.rank = ++this.sequence;
        Object.assign(entry, state);
        this.rebalance();
      },
      touch: () => {
        if (!this.entries.has(entry)) return;
        entry.rank = ++this.sequence;
        this.rebalance();
      },
      dispose: () => {
        if (!this.entries.delete(entry)) return;
        if (entry.retained) entry.notify(false);
        this.rebalance();
      },
    };
  }

  private rebalance() {
    const budget = Number.isFinite(this.limit) ? Math.max(0, Math.floor(this.limit)) : 0;
    const recent = new Set(
      [...this.entries]
        .filter((entry) => !entry.near && !entry.interacting)
        .sort((left, right) => right.rank - left.rank)
        .slice(0, budget),
    );
    // Commit the complete selection before notifications can trigger cleanup.
    const updates: Entry[] = [];
    for (const entry of this.entries) {
      const retained = entry.near || entry.interacting || recent.has(entry);
      if (retained === entry.retained) continue;
      entry.retained = retained;
      updates.push(entry);
    }
    for (const entry of updates)
      if (this.entries.has(entry)) entry.notify(entry.retained);
  }
}
