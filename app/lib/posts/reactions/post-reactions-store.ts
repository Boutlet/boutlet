import type { ReactionKind } from '@prisma/client';

import { uiText } from '~/lib/i18n';

import type { PostReactionsResponse } from './post-reactions.api';
import { applyReactionSelection, type ReactionSummary } from './reaction-summary';

type Change = { kind: ReactionKind; selected: boolean };
export type PostReactionsSnapshot = {
  summary: ReactionSummary;
  error: string | null;
  isRefreshing: boolean;
};
export type ReactionStoreDependencies = {
  viewerId: string | null;
  isCurrent: () => boolean;
  request: (
    postId: string,
    signal: AbortSignal,
    change?: Change,
  ) => Promise<PostReactionsResponse>;
  optimistic: (
    postId: string,
    change: Change,
    request: () => Promise<PostReactionsResponse>,
  ) => Promise<PostReactionsResponse>;
  write: (postId: string, summary: ReactionSummary) => Promise<void>;
  now?: () => number;
};
type PendingChange = Change & { controller: AbortController };
type Entry = {
  confirmed: ReactionSummary;
  received: ReactionSummary;
  snapshot: PostReactionsSnapshot;
  pending: PendingChange[];
  tail: Promise<void>;
  listeners: Set<() => void>;
  refreshController?: AbortController;
  revision: number;
  fetchedAt: number;
};

const FRESH_TIME = 15_000;
const MAX_ENTRIES = 1_000;
const aborted = () => new DOMException('Reaction session changed', 'AbortError');

/** Per-document state survives virtual item unmounts; cache layers own rollback. */
export class PostReactionsStore {
  private entries = new Map<string, Entry>();
  private epoch = 0;
  private now: () => number;

  constructor(private dependencies: ReactionStoreDependencies) {
    this.now = dependencies.now ?? Date.now;
  }

  private entry(postId: string, initial: ReactionSummary) {
    let entry = this.entries.get(postId);
    if (!entry) {
      entry = {
        confirmed: initial,
        received: initial,
        snapshot: { summary: initial, error: null, isRefreshing: false },
        pending: [],
        tail: Promise.resolve(),
        listeners: new Set(),
        revision: 0,
        fetchedAt: this.now(),
      };
      this.entries.set(postId, entry);
      if (this.entries.size > MAX_ENTRIES) {
        for (const [id, candidate] of this.entries) {
          if (
            id !== postId &&
            !candidate.listeners.size &&
            !candidate.pending.length &&
            !candidate.refreshController
          )
            this.entries.delete(id);
          if (this.entries.size <= MAX_ENTRIES) break;
        }
      }
    }
    return entry;
  }

  private publish(
    entry: Entry,
    options: Partial<Omit<PostReactionsSnapshot, 'summary'>> = {},
  ) {
    entry.snapshot = {
      ...entry.snapshot,
      ...options,
      summary: entry.pending.reduce(
        (summary, change) =>
          applyReactionSelection(summary, change.kind, change.selected),
        entry.confirmed,
      ),
    };
    entry.listeners.forEach((listener) => listener());
  }

  getSnapshot(postId: string, initial: ReactionSummary) {
    return this.entry(postId, initial).snapshot;
  }

  subscribe(postId: string, initial: ReactionSummary, listener: () => void) {
    const entry = this.entry(postId, initial);
    entry.listeners.add(listener);
    return () => {
      entry.listeners.delete(listener);
    };
  }

  receive(postId: string, summary: ReactionSummary) {
    const entry = this.entry(postId, summary);
    if (entry.received === summary) return;
    entry.received = summary;
    // Loader/page cache updates may already contain our optimistic layers.
    if (entry.pending.length || entry.snapshot.summary === summary) return;
    entry.confirmed = summary;
    this.publish(entry);
  }

  toggle(postId: string, initial: ReactionSummary, kind: ReactionKind) {
    const entry = this.entry(postId, initial);
    if (!this.dependencies.viewerId || !this.dependencies.isCurrent()) return;
    entry.refreshController?.abort();
    entry.refreshController = undefined;
    const epoch = this.epoch;
    const change: PendingChange = {
      kind,
      selected: !entry.snapshot.summary.myKinds.includes(kind),
      controller: new AbortController(),
    };
    const previous = entry.tail;
    entry.revision++;
    entry.pending.push(change);
    this.publish(entry, { error: null, isRefreshing: false });
    const isCurrent = () => epoch === this.epoch && this.dependencies.isCurrent();
    // Install all optimistic layers immediately; only their network work is serialized.
    entry.tail = this.dependencies
      .optimistic(postId, change, async () => {
        await previous;
        if (!isCurrent() || change.controller.signal.aborted) throw aborted();
        // Always deliver explicit intent: a failed response may still have committed.
        const response = await this.dependencies.request(
          postId,
          change.controller.signal,
          change,
        );
        if (!isCurrent() || change.controller.signal.aborted) throw aborted();
        return response;
      })
      .then(
        (response) => {
          if (!isCurrent()) return;
          entry.confirmed = response.summary;
          entry.fetchedAt = this.now();
          entry.pending = entry.pending.filter((pending) => pending !== change);
          this.publish(entry);
        },
        (error: unknown) => {
          if (!isCurrent()) return;
          entry.pending = entry.pending.filter((pending) => pending !== change);
          this.publish(entry, {
            error:
              error instanceof Error && error.name !== 'AbortError'
                ? error.message
                : uiText('posts.weCouldnTSaveYourReactionPleaseTryAgain_d359c'),
          });
        },
      );
  }

  async refresh(postId: string, initial: ReactionSummary) {
    const entry = this.entry(postId, initial);
    if (
      !this.dependencies.isCurrent() ||
      entry.pending.length ||
      entry.refreshController ||
      this.now() - entry.fetchedAt < FRESH_TIME
    )
      return;
    const controller = new AbortController();
    const epoch = this.epoch;
    const revision = entry.revision;
    entry.refreshController = controller;
    this.publish(entry, { isRefreshing: true, error: null });
    const isCurrent = () =>
      epoch === this.epoch &&
      this.dependencies.isCurrent() &&
      !controller.signal.aborted &&
      entry.revision === revision &&
      !entry.pending.length;
    try {
      const response = await this.dependencies.request(postId, controller.signal);
      if (!isCurrent()) return;
      await this.dependencies.write(postId, response.summary);
      if (!isCurrent()) return;
      entry.confirmed = response.summary;
      entry.fetchedAt = this.now();
      this.publish(entry);
    } catch (error) {
      if (isCurrent())
        this.publish(entry, {
          error:
            error instanceof Error
              ? error.message
              : uiText('posts.weCouldnTLoadReactions_2a865'),
        });
    } finally {
      if (entry.refreshController === controller) {
        entry.refreshController = undefined;
        if (epoch === this.epoch) this.publish(entry, { isRefreshing: false });
      }
    }
  }

  reset() {
    this.epoch++;
    const entries = [...this.entries.values()];
    this.entries.clear();
    for (const entry of entries) {
      entry.refreshController?.abort();
      entry.pending.forEach((pending) => pending.controller.abort());
      entry.listeners.forEach((listener) => listener());
    }
  }
}
