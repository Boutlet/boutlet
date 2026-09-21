import type { ReactionKind } from '@prisma/client';

import { uiText } from '~/lib/i18n';

import { CommentSessionChangedError, normalizeCommentInput } from './comments.api';
import type {
  CommentAuthor,
  CommentComposerMode,
  CommentDTO,
  CommentsPage,
  CommentsSnapshot,
  CreateCommentInput,
  DeleteCommentResult,
  RepliesSnapshot,
} from './comments.types';

type PageState = {
  ids: string[];
  cursor: string | null;
  loaded: boolean;
  pages: number;
  status: CommentsSnapshot['status'];
  error: string | null;
  loadingMore: boolean;
  controller?: AbortController;
};
type Layer = {
  controller: AbortController;
  apply: (items: Map<string, CommentDTO>) => void;
};
type CreateAttempt = {
  key: string;
  input: CreateCommentInput;
  item: CommentDTO;
  promise?: Promise<CommentDTO | null>;
  error?: string;
};
export type CommentsStoreDependencies = {
  postId: string;
  viewerId: string | null;
  isCurrent: () => boolean;
  read: (
    signal: AbortSignal,
    options: { parentCommentId?: string; cursor?: string | null },
  ) => Promise<CommentsPage>;
  create: (
    input: CreateCommentInput,
    key: string,
    signal: AbortSignal,
  ) => Promise<CommentDTO>;
  update: (id: string, content: string, signal: AbortSignal) => Promise<CommentDTO>;
  remove: (id: string, signal: AbortSignal) => Promise<DeleteCommentResult>;
  react: (
    id: string,
    kind: ReactionKind,
    selected: boolean,
    signal: AbortSignal,
  ) => Promise<void>;
  report: (id: string, reason: string | undefined, signal: AbortSignal) => Promise<void>;
  withCount: <Result>(
    delta: number,
    request: () => Promise<Result>,
    reconcile?: (result: Result) => number | { absolute: number },
  ) => Promise<Result>;
  now?: () => number;
  newKey?: () => string;
  onSessionChanged?: (error: CommentSessionChangedError) => void;
};
const emptyPage = (): PageState => ({
  ids: [],
  cursor: null,
  loaded: false,
  pages: 0,
  status: 'idle',
  error: null,
  loadingMore: false,
});
const unique = (ids: string[]) => [...new Set(ids)];
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : uiText('comments.weCouldnTCompleteYourCommentRequestPleaseTryAgain_2769a');
const aborted = () => new DOMException('Comment session changed', 'AbortError');
function react(
  item: CommentDTO,
  viewerId: string,
  kind: ReactionKind,
  selected: boolean,
): CommentDTO {
  const reactions = item.reactions.filter(
    (reaction) => !(reaction.userId === viewerId && reaction.kind === kind),
  );
  if (selected) reactions.push({ userId: viewerId, kind });
  return { ...item, reactions, reactionCount: reactions.length };
}

/** Server pages/cursors stay separate from local drafts and optimistic operations. */
export class PostCommentsStore {
  private entities = new Map<string, CommentDTO>();
  private roots = emptyPage();
  private replies = new Map<string, PageState>();
  private localIds = new Set<string>();
  private creates = new Map<string, CreateAttempt>();
  private layers: Layer[] = [];
  private listeners = new Set<() => void>();
  private tail: Promise<void> = Promise.resolve();
  private revision = 0;
  private sessionInvalid = false;
  private touched = new Map<string, number>();
  private epoch = 0;
  private viewer: CommentAuthor | null = null;
  private draft = '';
  private composerRevision = 0;
  private mode: CommentComposerMode = { type: 'create' };
  private mutationError: string | null = null;
  private snapshot: CommentsSnapshot;

  constructor(
    private dependencies: CommentsStoreDependencies,
    initialPage?: CommentsPage,
  ) {
    this.snapshot = this.buildSnapshot();
    if (initialPage) this.seed(initialPage);
  }
  private current() {
    return !this.sessionInvalid && this.dependencies.isCurrent();
  }
  private invalidateSession(error: CommentSessionChangedError) {
    this.blockSession(error);
    this.dependencies.onSessionChanged?.(error);
  }
  blockSession(error: CommentSessionChangedError) {
    if (this.sessionInvalid) return;
    this.sessionInvalid = true;
    this.reset();
    this.roots.status = 'error';
    this.roots.error = error.message;
    this.mutationError = error.message;
    this.publish();
  }
  acceptsData() {
    return this.current();
  }
  belongsToViewer(viewerId: string | null) {
    return this.dependencies.viewerId === viewerId;
  }
  canEvict() {
    return (
      this.listeners.size === 0 &&
      this.layers.length === 0 &&
      this.creates.size === 0 &&
      this.draft === '' &&
      this.mode.type === 'create' &&
      !this.roots.controller &&
      ![...this.replies.values()].some((page) => page.controller)
    );
  }
  private touch(...ids: string[]) {
    this.revision++;
    ids.forEach((id) => this.touched.set(id, this.revision));
  }
  private ingest(item: CommentDTO, startedAt = this.revision) {
    if ((this.touched.get(item.id) ?? 0) > startedAt) return;
    this.entities.set(item.id, {
      ...item,
      pending: false,
      failed: false,
      error: undefined,
    });
    item.replies.forEach((reply) => this.ingest(reply, startedAt));
  }
  private projected() {
    const items = new Map(this.entities);
    this.creates.forEach((attempt) => {
      if (attempt.error)
        items.set(attempt.item.id, {
          ...attempt.item,
          pending: false,
          failed: true,
          error: attempt.error,
        });
    });
    this.layers.forEach((layer) => layer.apply(items));
    return items;
  }
  private buildSnapshot(): CommentsSnapshot {
    const items = this.projected();
    const additions = new Set([...this.localIds, ...this.creates.keys()]);
    const roots = unique([...this.roots.ids, ...additions]).flatMap((id) => {
      const item = items.get(id);
      return item && !item.parentCommentId && item.status === 'ACTIVE' ? [item] : [];
    });
    const repliesByParent: Record<string, RepliesSnapshot> = {};
    for (const root of roots) {
      const page = this.replies.get(root.id);
      const ids = unique([
        ...(page?.loaded ? page.ids : root.replies.map((reply) => reply.id)),
        ...[...additions].filter((id) => items.get(id)?.parentCommentId === root.id),
      ]);
      const children = ids.flatMap((id) => {
        const item = items.get(id);
        return item && item.status === 'ACTIVE' ? [item] : [];
      });
      repliesByParent[root.id] = {
        items: children,
        loaded: page?.loaded ?? false,
        status: page?.status ?? 'idle',
        error: page?.error ?? null,
        loadingMore: page?.loadingMore ?? false,
        hasMore: page?.loaded
          ? page.cursor !== null
          : root.replyCount >
            children.filter((item) => !item.failed && !item.pending).length,
      };
    }
    return {
      comments: roots,
      repliesByParent,
      status: this.roots.status,
      error: this.roots.error,
      mutationError: this.mutationError,
      hasMore: this.roots.loaded && this.roots.cursor !== null,
      loadingMore: this.roots.loadingMore,
      draft: this.draft,
      mode: this.mode,
    };
  }
  private publish() {
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach((listener) => listener());
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  receiveViewer(viewer: CommentAuthor | null) {
    this.viewer = viewer?.id === this.dependencies.viewerId ? viewer : null;
  }
  seed(page: CommentsPage) {
    if (this.roots.loaded || this.roots.controller || !this.current()) return;
    page.items.forEach((item) => this.ingest(item));
    this.roots = {
      ...emptyPage(),
      ids: page.items.map((item) => item.id),
      cursor: page.cursor,
      loaded: true,
      pages: 1,
      status: 'success',
    };
    this.publish();
  }
  setDraft = (draft: string) => {
    if (this.draft === draft) return;
    this.draft = draft;
    this.composerRevision++;
    this.snapshot = { ...this.snapshot, draft };
    this.listeners.forEach((listener) => listener());
  };
  setMode = (mode: CommentComposerMode) => {
    this.mode = mode;
    this.composerRevision++;
    this.snapshot = { ...this.snapshot, mode };
    this.listeners.forEach((listener) => listener());
  };
  clearMutationError = () => {
    this.mutationError = null;
    this.snapshot = { ...this.snapshot, mutationError: null };
    this.listeners.forEach((listener) => listener());
  };

  private async load(parentCommentId?: string, more = false) {
    if (!this.current()) return;
    let page = parentCommentId ? this.replies.get(parentCommentId) : this.roots;
    if (!page) {
      page = emptyPage();
      this.replies.set(parentCommentId!, page);
    }
    if (page.controller || (more && page.loaded && !page.cursor)) return;
    const controller = new AbortController();
    page.controller = controller;
    page.loadingMore = more && page.loaded;
    if (!page.loaded) page.status = 'loading';
    page.error = null;
    const epoch = this.epoch;
    const startedAt = this.revision;
    const isCurrent = () =>
      epoch === this.epoch && this.current() && !controller.signal.aborted;
    this.publish();
    try {
      let cursor = more && page.loaded ? page.cursor : null;
      const rows: CommentDTO[] = [];
      // Revalidate the existing window, preserving the number of loaded pages.
      const pageCount = more ? 1 : Math.max(1, page.pages);
      let fetched = 0;
      const seenCursors = new Set<string>();
      for (let index = 0; index < pageCount; index++) {
        if (cursor) {
          if (seenCursors.has(cursor))
            throw new TypeError(
              uiText('comments.weReceivedTheSamePageOfCommentsAgain_3b720'),
            );
          seenCursors.add(cursor);
        }
        const result = await this.dependencies.read(controller.signal, {
          parentCommentId,
          cursor,
        });
        if (!isCurrent()) return;
        rows.push(...result.items);
        fetched++;
        cursor = result.cursor;
        if (!cursor) break;
      }
      // A GET may observe a committed create before its POST acknowledgement arrives.
      // Settle its temporary ID first so the same comment never renders twice.
      const pendingCreates = [...this.creates.values()].flatMap((attempt) =>
        attempt.promise ? [attempt.promise] : [],
      );
      if (pendingCreates.length) await Promise.all(pendingCreates);
      if (!isCurrent()) return;
      rows.forEach((item) => this.ingest(item, startedAt));
      page.ids = unique([...(more ? page.ids : []), ...rows.map((item) => item.id)]);
      page.cursor = cursor;
      page.pages = more ? page.pages + fetched : fetched;
      page.loaded = true;
      page.status = 'success';
      rows.forEach((item) => this.localIds.delete(item.id));
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof CommentSessionChangedError) {
        this.invalidateSession(error);
        return;
      }
      page.error = message(error);
      if (!page.loaded) page.status = 'error';
    } finally {
      if (page.controller === controller) {
        page.controller = undefined;
        page.loadingMore = false;
        if (isCurrent()) this.publish();
      }
    }
  }
  ensureLoaded = async () => {
    if (!this.roots.loaded) await this.load();
  };
  loadMore = async () => {
    await this.load(undefined, true);
  };
  loadReplies = async (parentId: string) => {
    const parent = this.entities.get(parentId);
    if (!parent || parent.parentCommentId || parent.status !== 'ACTIVE') return;
    await this.load(parentId, this.replies.get(parentId)?.loaded ?? false);
  };
  refresh = async () => {
    await this.load();
    await Promise.all(
      [...this.replies].filter(([, page]) => page.loaded).map(([id]) => this.load(id)),
    );
  };
  private loggedIn() {
    if (this.dependencies.viewerId && this.current()) return true;
    this.mutationError = uiText('comments.pleaseLogInToContinue_9871f');
    this.publish();
    return false;
  }
  private enqueue<Result>(
    layer: Layer,
    work: (signal: AbortSignal) => Promise<Result>,
    success: (result: Result) => void,
    delta = 0,
    reconcile?: (result: Result) => number | { absolute: number },
  ): Promise<Result> {
    const previous = this.tail;
    const epoch = this.epoch;
    const isCurrent = () =>
      epoch === this.epoch && this.current() && !layer.controller.signal.aborted;
    this.layers.push(layer);
    this.mutationError = null;
    this.publish();
    const request = async () => {
      await previous;
      if (!isCurrent()) throw aborted();
      const result = await work(layer.controller.signal);
      if (!isCurrent()) throw aborted();
      return result;
    };
    const pending = delta
      ? this.dependencies.withCount(delta, request, reconcile)
      : request();
    const settled = pending
      .then((result) => {
        if (!isCurrent()) throw aborted();
        success(result);
        return result;
      })
      .catch((error: unknown) => {
        if (isCurrent() && error instanceof CommentSessionChangedError)
          this.invalidateSession(error);
        else if (isCurrent()) this.mutationError = message(error);
        throw error;
      })
      .finally(() => {
        this.layers = this.layers.filter((candidate) => candidate !== layer);
        if (isCurrent()) this.publish();
      });
    this.tail = settled.then(
      () => {},
      () => {},
    );
    return settled;
  }
  create = async (input: CreateCommentInput): Promise<CommentDTO | null> => {
    if (!this.loggedIn()) return null;
    try {
      input = { ...input, content: normalizeCommentInput(input.content) };
    } catch (error) {
      this.mutationError = message(error);
      this.publish();
      return null;
    }
    const parent = input.parentCommentId
      ? this.projected().get(input.parentCommentId)
      : null;
    if (
      input.parentCommentId &&
      (!parent || parent.parentCommentId || parent.pending || parent.failed)
    ) {
      this.mutationError = uiText(
        'comments.weCouldnTFindTheCommentYouReReplyingTo_128b1',
      );
      this.publish();
      return null;
    }
    for (const [id, attempt] of this.creates) {
      if (
        attempt.input.content === input.content &&
        attempt.input.parentCommentId === input.parentCommentId
      )
        return attempt.promise ?? this.retryCreate(id);
    }
    const key = this.dependencies.newKey?.() ?? crypto.randomUUID();
    const id = `local:${key}`;
    const now = new Date(this.dependencies.now?.() ?? Date.now()).toISOString();
    const attempt: CreateAttempt = {
      key,
      input,
      item: {
        id,
        postId: this.dependencies.postId,
        authorId: this.dependencies.viewerId,
        author: this.viewer,
        parentCommentId: input.parentCommentId ?? null,
        content: input.content,
        status: 'ACTIVE',
        createdAt: now,
        updatedAt: now,
        editedAt: null,
        replyCount: 0,
        reactionCount: 0,
        reactions: [],
        replies: [],
        pending: true,
      },
    };
    this.creates.set(id, attempt);
    return this.sendCreate(attempt);
  };
  private sendCreate(attempt: CreateAttempt): Promise<CommentDTO | null> {
    const { item, input, key } = attempt;
    const epoch = this.epoch;
    attempt.error = undefined;
    this.touch(item.id, ...(item.parentCommentId ? [item.parentCommentId] : []));
    const layer: Layer = {
      controller: new AbortController(),
      apply: (items) => {
        items.set(item.id, item);
        const parent = item.parentCommentId && items.get(item.parentCommentId);
        if (parent)
          items.set(parent.id, { ...parent, replyCount: parent.replyCount + 1 });
      },
    };
    const promise = this.enqueue(
      layer,
      (signal) => this.dependencies.create(input, key, signal),
      (result) => {
        this.touch(
          result.id,
          ...(result.parentCommentId ? [result.parentCommentId] : []),
        );
        this.ingest(result);
        this.localIds.add(result.id);
        this.creates.delete(item.id);
        if (result.parentCommentId) {
          const parent = this.entities.get(result.parentCommentId);
          if (parent)
            this.entities.set(parent.id, {
              ...parent,
              replyCount: result.parentReplyCount ?? parent.replyCount + 1,
            });
        }
      },
      1,
      (result) =>
        result.postCommentCount === undefined ? 1 : { absolute: result.postCommentCount },
    )
      .catch((error: unknown) => {
        if (epoch === this.epoch && this.current()) {
          attempt.error = message(error);
          this.publish();
        }
        return null;
      })
      .finally(() => {
        attempt.promise = undefined;
      });
    attempt.promise = promise;
    return promise;
  }
  retryCreate = async (id: string): Promise<CommentDTO | null> => {
    if (!this.loggedIn()) return null;
    const attempt = this.creates.get(id);
    if (!attempt) return null;
    const composerRevision = this.composerRevision;
    const target =
      this.mode.type === 'reply' ? this.projected().get(this.mode.commentId) : null;
    const parentId = target ? (target.parentCommentId ?? target.id) : undefined;
    let sameDraft = false;
    try {
      sameDraft =
        this.mode.type !== 'edit' &&
        parentId === attempt.input.parentCommentId &&
        normalizeCommentInput(this.draft) === attempt.input.content;
    } catch {
      /* Empty/new drafts must not be cleared by an old retry. */
    }
    const result = await (attempt.promise ?? this.sendCreate(attempt));
    if (result && sameDraft && this.composerRevision === composerRevision) {
      this.setDraft('');
      this.setMode({ type: 'create' });
    }
    return result;
  };
  discardFailedCreate = (id: string) => {
    const attempt = this.creates.get(id);
    if (attempt?.error && !attempt.promise) {
      this.creates.delete(id);
      this.publish();
    }
  };
  update = async (id: string, content: string): Promise<boolean> => {
    if (!this.loggedIn()) return false;
    const item = this.projected().get(id);
    if (!item || item.failed || item.pending) return false;
    try {
      content = normalizeCommentInput(content);
    } catch (error) {
      this.mutationError = message(error);
      this.publish();
      return false;
    }
    if (item.content === content) return true;
    this.touch(id);
    const editedAt = new Date(this.dependencies.now?.() ?? Date.now()).toISOString();
    const layer: Layer = {
      controller: new AbortController(),
      apply: (items) => {
        const current = items.get(id);
        if (current) items.set(id, { ...current, content, editedAt, pending: true });
      },
    };
    try {
      await this.enqueue(
        layer,
        (signal) => this.dependencies.update(id, content, signal),
        (result) => {
          this.touch(id);
          this.ingest(result);
        },
      );
      return true;
    } catch {
      return false;
    }
  };
  remove = async (id: string): Promise<boolean> => {
    if (!this.loggedIn()) return false;
    const item = this.projected().get(id);
    if (!item || item.failed || item.pending) return false;
    const ids = [...this.entities.values()]
      .filter((candidate) => candidate.id === id || candidate.parentCommentId === id)
      .map((candidate) => candidate.id);
    this.touch(...ids, ...(item.parentCommentId ? [item.parentCommentId] : []));
    const layer: Layer = {
      controller: new AbortController(),
      apply: (items) => {
        for (const candidate of items.values()) {
          if (candidate.id === id || candidate.parentCommentId === id)
            items.delete(candidate.id);
        }
        const parent = item.parentCommentId && items.get(item.parentCommentId);
        if (parent)
          items.set(parent.id, {
            ...parent,
            replyCount: Math.max(0, parent.replyCount - 1),
          });
      },
    };
    try {
      await this.enqueue(
        layer,
        (signal) => this.dependencies.remove(id, signal),
        (result) => {
          // An idempotent DELETE may report zero newly deleted rows after a lost response.
          // Its target (and any cached descendants) is still confirmed absent.
          const removedIds = unique([
            id,
            ...result.deletedCommentIds,
            ...[...this.entities.values()]
              .filter((candidate) => candidate.parentCommentId === id)
              .map((candidate) => candidate.id),
          ]);
          this.touch(
            ...removedIds,
            ...(item.parentCommentId ? [item.parentCommentId] : []),
          );
          removedIds.forEach((deletedId) => {
            this.entities.delete(deletedId);
            this.localIds.delete(deletedId);
          });
          const parent = item.parentCommentId && this.entities.get(item.parentCommentId);
          if (parent)
            this.entities.set(parent.id, {
              ...parent,
              replyCount: Math.max(0, parent.replyCount - 1),
            });
          if (this.mode.type !== 'create' && removedIds.includes(this.mode.commentId))
            this.mode = { type: 'create' };
        },
        -(1 + item.replyCount),
        (result) =>
          result.postCommentCount === undefined
            ? -result.deletedCount
            : { absolute: result.postCommentCount },
      );
      return true;
    } catch {
      return false;
    }
  };
  toggleReaction = async (id: string, kind: ReactionKind): Promise<boolean> => {
    if (!this.loggedIn()) return false;
    const item = this.projected().get(id);
    if (!item || item.failed || item.pending) return false;
    const viewerId = this.dependencies.viewerId!;
    const selected = !item.reactions.some(
      (reaction) => reaction.userId === viewerId && reaction.kind === kind,
    );
    this.touch(id);
    const layer: Layer = {
      controller: new AbortController(),
      apply: (items) => {
        const current = items.get(id);
        if (current) items.set(id, react(current, viewerId, kind, selected));
      },
    };
    try {
      await this.enqueue(
        layer,
        (signal) => this.dependencies.react(id, kind, selected, signal),
        () => {
          this.touch(id);
          const current = this.entities.get(id);
          if (current) this.entities.set(id, react(current, viewerId, kind, selected));
        },
      );
      return true;
    } catch {
      return false;
    }
  };
  report = async (id: string, reason?: string): Promise<boolean> => {
    if (!this.loggedIn()) return false;
    const layer: Layer = { controller: new AbortController(), apply: () => {} };
    try {
      await this.enqueue(
        layer,
        (signal) => this.dependencies.report(id, reason, signal),
        () => {},
      );
      return true;
    } catch {
      return false;
    }
  };
  reset() {
    this.epoch++;
    this.roots.controller?.abort();
    this.replies.forEach((page) => page.controller?.abort());
    this.layers.forEach((layer) => layer.controller.abort());
    this.entities.clear();
    this.creates.clear();
    this.localIds.clear();
    this.layers = [];
    this.replies.clear();
    this.roots = emptyPage();
    this.draft = '';
    this.mode = { type: 'create' };
    this.mutationError = null;
    this.publish();
  }
}
