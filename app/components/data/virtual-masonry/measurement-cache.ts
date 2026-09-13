import type { VirtualItem } from '@tanstack/react-virtual';

type Entry = { measurements: VirtualItem[]; touchedAt: number };

/** Geometry only: no post contents, no storage persistence, bounded across routes. */
export class MasonryMeasurementCache {
  private entries = new Map<string, Entry>();

  constructor(
    private readonly maxEntries = 40,
    private readonly maxMeasurements = 10000,
    private readonly ttl = 30 * 60 * 1000,
    private readonly now = Date.now,
  ) {}

  private prune() {
    const time = this.now();
    for (const [key, entry] of this.entries) {
      if (time - entry.touchedAt >= this.ttl) this.entries.delete(key);
    }
    let total = Array.from(this.entries.values()).reduce(
      (sum, entry) => sum + entry.measurements.length,
      0,
    );
    for (const [key, entry] of this.entries) {
      if (this.entries.size <= this.maxEntries && total <= this.maxMeasurements) break;
      this.entries.delete(key);
      total -= entry.measurements.length;
    }
  }

  get(key: string): VirtualItem[] | undefined {
    this.prune();
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.entries.set(key, { ...entry, touchedAt: this.now() });
    return entry.measurements.map((item) => ({ ...item }));
  }

  set(key: string, measurements: readonly VirtualItem[]) {
    // StrictMode's initial cleanup must not discard a useful previous snapshot.
    if (!measurements.length) return;
    this.entries.delete(key);
    this.entries.set(key, {
      measurements: measurements
        .slice(0, this.maxMeasurements)
        .map((item) => ({ ...item })),
      touchedAt: this.now(),
    });
    this.prune();
  }
}

export const masonryMeasurements = new MasonryMeasurementCache();
