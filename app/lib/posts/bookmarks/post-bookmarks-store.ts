import { uiText } from '~/lib/i18n';

import { applyBookmarkSelection, type BookmarkState } from './bookmark-state';
import type { PostBookmarkResponse } from './post-bookmarks.api';

export type PostBookmarksSnapshot = BookmarkState & { error: string | null };
type PendingChange = { bookmarked: boolean; controller: AbortController };
type Entry = {
  confirmed: BookmarkState;
  received: BookmarkState;
  snapshot: PostBookmarksSnapshot;
  pending: PendingChange[];
  tail: Promise<void>;
  listeners: Set<() => void>;
};
type Dependencies = {
  viewerId: string | null;
  isCurrent: () => boolean;
  request: (
    postId: string,
    bookmarked: boolean,
    signal: AbortSignal,
  ) => Promise<PostBookmarkResponse>;
  optimistic: (
    postId: string,
    bookmarked: boolean,
    request: () => Promise<PostBookmarkResponse>,
  ) => Promise<PostBookmarkResponse>;
};
const sameState = (a: BookmarkState, b: BookmarkState) =>
  a.bookmarked === b.bookmarked && a.count === b.count;

/** Shared by a viewer's lists; survives virtualized item unmounts. */
export class PostBookmarksStore {
  private entries = new Map<string, Entry>();
  private epoch = 0;
  constructor(private dependencies: Dependencies) {}

  private entry(postId: string, initial: BookmarkState) {
    let entry = this.entries.get(postId);
    if (!entry) {
      entry = {
        confirmed: initial,
        received: initial,
        snapshot: { ...initial, error: null },
        pending: [],
        tail: Promise.resolve(),
        listeners: new Set(),
      };
      this.entries.set(postId, entry);
      if (this.entries.size > 1_000) {
        for (const [id, candidate] of this.entries) {
          if (id !== postId && !candidate.listeners.size && !candidate.pending.length)
            this.entries.delete(id);
          if (this.entries.size <= 1_000) break;
        }
      }
    }
    return entry;
  }

  private publish(entry: Entry, error = entry.snapshot.error) {
    entry.snapshot = {
      ...entry.pending.reduce(
        (state, change) => applyBookmarkSelection(state, change.bookmarked),
        entry.confirmed,
      ),
      error,
    };
    entry.listeners.forEach((listener) => listener());
  }

  getSnapshot(postId: string, initial: BookmarkState) {
    return this.entry(postId, initial).snapshot;
  }

  subscribe(postId: string, initial: BookmarkState, listener: () => void) {
    const entry = this.entry(postId, initial);
    entry.listeners.add(listener);
    return () => {
      entry.listeners.delete(listener);
    };
  }

  receive(postId: string, state: BookmarkState) {
    const entry = this.entry(postId, state);
    if (sameState(entry.received, state)) return;
    entry.received = state;
    // Cached page data may already include our optimistic layers.
    if (entry.pending.length || sameState(entry.snapshot, state)) return;
    entry.confirmed = state;
    this.publish(entry);
  }

  toggle(postId: string, initial: BookmarkState) {
    if (!this.dependencies.isCurrent()) return;
    const entry = this.entry(postId, initial);
    if (!this.dependencies.viewerId) {
      this.publish(entry, uiText('posts.logInToBookmarkPosts_0a628'));
      return;
    }
    const epoch = this.epoch;
    const change: PendingChange = {
      bookmarked: !entry.snapshot.bookmarked,
      controller: new AbortController(),
    };
    const previous = entry.tail;
    entry.pending.push(change);
    this.publish(entry, null);
    const isCurrent = () => epoch === this.epoch && this.dependencies.isCurrent();
    // Project every click immediately, but serialize explicit add/remove requests.
    entry.tail = this.dependencies
      .optimistic(postId, change.bookmarked, async () => {
        await previous;
        if (!isCurrent() || change.controller.signal.aborted)
          throw new DOMException('Bookmark session changed', 'AbortError');
        const response = await this.dependencies.request(
          postId,
          change.bookmarked,
          change.controller.signal,
        );
        if (!isCurrent() || change.controller.signal.aborted)
          throw new DOMException('Bookmark session changed', 'AbortError');
        return response;
      })
      .then(
        ({ bookmarked }) => {
          if (!isCurrent()) return;
          // The existing API returns selection only; loader/list responses refresh totals.
          entry.confirmed = applyBookmarkSelection(entry.confirmed, bookmarked);
          entry.pending = entry.pending.filter((pending) => pending !== change);
          this.publish(entry, entry.pending.length ? entry.snapshot.error : null);
        },
        (error: unknown) => {
          if (!isCurrent()) return;
          entry.pending = entry.pending.filter((pending) => pending !== change);
          this.publish(
            entry,
            error instanceof Error && error.name !== 'AbortError'
              ? error.message
              : uiText('posts.weCouldnTSaveYourBookmarkPleaseTryAgain_64819'),
          );
        },
      );
  }

  reset() {
    this.epoch++;
    const entries = [...this.entries.values()];
    this.entries.clear();
    for (const entry of entries) {
      entry.pending.forEach((pending) => pending.controller.abort());
      entry.listeners.forEach((listener) => listener());
    }
  }
}
