import {
  type ComposeDraftInput,
  deleteComposeDraft,
  publishComposeDraft,
  saveComposeDraft,
  updatePostContent,
} from '~/lib/api/compose/compose.api';
import type {
  PublishPostResult,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';
import { uiText } from '~/lib/i18n';

export type ComposePostType = UpsertPostContentResult['post']['type'];

export type ComposeDraftStatus =
  | 'idle'
  | 'pending'
  | 'saving'
  | 'saved'
  | 'error'
  | 'recovering'
  | 'publishing'
  | 'published'
  | 'deleting'
  | 'deleted';

export type ComposeDraftState = {
  postId: string | null;
  postType: ComposePostType | null;
  status: ComposeDraftStatus;
  dirty: boolean;
  savedAt: string | null;
  error: Error | null;
};

export type ComposeDraftOptions = {
  initialValue: ComposeDraftInput;
  initialPostId?: string;
  initialPostType?: ComposePostType | null;
  /** Published edits are manual and cannot publish or discard the source post. */
  mode?: 'compose' | 'edit';
  initialUpdatedAt?: string;
  /** Context-specific persistence, while retaining ordered saves and navigation guards. */
  dependencies?: Partial<ComposeDraftDependencies>;
  debounceMs?: number;
  /** Reject work immediately when authentication changes, before route loaders settle. */
  isCurrentSession?: () => boolean;
};

export type ComposeDraftDependencies = {
  save: typeof saveComposeDraft;
  publish: typeof publishComposeDraft;
  remove: typeof deleteComposeDraft;
  recover?: (
    postId: string | null,
    signal?: AbortSignal,
  ) => Promise<void | Pick<ComposeDraftInput, 'choice'>>;
  /** Choice-version drift must refresh before the stale snapshot can be saved. */
  recoverBeforeSave?: (error: Error | null) => boolean;
  canRecover?: (error: Error | null) => boolean;
};

/** Serializes snapshots so an older network completion cannot overwrite newer text. */
export class ComposeDraftController {
  private value: ComposeDraftInput;
  private fingerprint: string;
  private revision = 0;
  private savedRevision = 0;
  private active = true;
  private generation = 0;
  private abortController = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inFlight: Promise<string | null> | null = null;
  private action: 'publish' | 'delete' | 'recover' | null = null;
  private listeners = new Set<() => void>();
  private state: ComposeDraftState;
  private readonly dependencies: ComposeDraftDependencies;

  constructor(
    private readonly options: ComposeDraftOptions,
    dependencies?: Partial<ComposeDraftDependencies>,
  ) {
    if (options.mode === 'edit' && !options.initialPostId)
      throw new TypeError(uiText('editor.aPostIdIsNeededToEditAPost_1d2bd'));
    this.fingerprint = JSON.stringify(options.initialValue);
    this.value = JSON.parse(this.fingerprint) as ComposeDraftInput;
    this.state = {
      postId: options.initialPostId ?? null,
      postType: options.initialPostType ?? (options.mode === 'edit' ? null : 'NOTE'),
      status: options.initialPostId ? 'saved' : 'idle',
      dirty: false,
      savedAt: options.initialUpdatedAt ?? null,
      error: null,
    };
    this.dependencies = {
      save: options.mode === 'edit' ? updatePostContent : saveComposeDraft,
      publish: publishComposeDraft,
      remove: deleteComposeDraft,
      ...options.dependencies,
      ...dependencies,
    };
  }

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private setState(patch: Partial<ComposeDraftState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private cancelTimer() {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private assertActive(generation = this.generation) {
    if (this.options.isCurrentSession?.() === false && this.active) this.deactivate();
    if (!this.active || this.generation !== generation)
      throw new DOMException(
        uiText('editor.yourWritingSessionHasChanged_c849c'),
        'AbortError',
      );
  }

  private isLocked() {
    return (
      this.action !== null ||
      (this.options.mode === 'edit' && this.state.status === 'saving') ||
      this.state.status === 'published' ||
      this.state.status === 'deleted'
    );
  }

  private assertEditable() {
    this.assertActive();
    if (this.isLocked())
      throw new Error(uiText('editor.pleaseFinishTheCurrentPostActionAndTryAgain_ddf4a'));
  }

  /** BlockNote can emit a change while locking, before React replaces its listener. */
  updateFromEditor = (value: ComposeDraftInput): boolean => {
    this.assertActive();
    if (this.isLocked()) return false;
    this.update(value);
    return true;
  };

  private schedule() {
    this.cancelTimer();
    if (this.options.mode === 'edit') return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void Promise.resolve()
        .then(this.flush)
        .catch(() => {
          /* The state retains the failure for retry UI. */
        });
    }, this.options.debounceMs ?? 1200);
  }

  update = (value: ComposeDraftInput) => {
    this.assertEditable();
    const fingerprint = JSON.stringify(value);
    if (fingerprint === this.fingerprint) return;
    this.fingerprint = fingerprint;
    // BlockNote and caller-owned metadata must not mutate a queued snapshot.
    this.value = JSON.parse(fingerprint) as ComposeDraftInput;
    this.revision += 1;
    this.setState({
      dirty: true,
      status: this.inFlight ? 'saving' : 'pending',
      error: null,
    });
    if (!this.inFlight) this.schedule();
  };

  flush = (): Promise<string | null> => {
    this.assertActive();
    if (
      this.action === 'delete' ||
      this.state.status === 'published' ||
      this.state.status === 'deleted'
    )
      return Promise.resolve(this.state.postId);
    this.cancelTimer();
    if (this.inFlight) return this.inFlight;
    if (this.state.postId && this.revision === this.savedRevision)
      return Promise.resolve(this.state.postId);
    const generation = this.generation;
    const task = this.drain(generation);
    this.inFlight = task;
    void task
      .finally(() => {
        if (this.inFlight === task) this.inFlight = null;
      })
      .catch(() => {});
    return task;
  };

  private async drain(generation: number): Promise<string | null> {
    try {
      while (!this.state.postId || this.savedRevision < this.revision) {
        this.assertActive(generation);
        if (this.action === 'delete') break;
        const revision = this.revision;
        const snapshot = this.value;
        this.setState({
          status:
            this.action === 'publish'
              ? 'publishing'
              : this.action === 'recover'
                ? 'recovering'
                : 'saving',
          error: null,
        });
        const result: UpsertPostContentResult = await this.dependencies.save(
          { ...snapshot, ...(this.state.postId ? { postId: this.state.postId } : {}) },
          this.abortController.signal,
        );
        this.assertActive(generation);
        const draft = result.draft;
        if (!draft?.id)
          throw new TypeError(uiText('editor.weCouldnTFindYourSavedDraftId_5bbdc'));
        this.savedRevision = revision;
        this.setState({
          postId: draft.id,
          postType: result.post.type as ComposePostType,
          savedAt: draft.updatedAt,
          dirty: revision < this.revision,
          status:
            this.action === 'publish'
              ? 'publishing'
              : this.action === 'recover'
                ? 'recovering'
                : this.action === 'delete'
                  ? 'deleting'
                  : revision < this.revision
                    ? 'saving'
                    : 'saved',
        });
      }
      return this.state.postId;
    } catch (cause) {
      this.assertActive(generation);
      const error =
        cause instanceof Error
          ? cause
          : new Error(uiText('editor.weCouldnTSaveYourDraft_97f1b'));
      this.setState({ status: this.action === 'delete' ? 'deleting' : 'error', error });
      throw error;
    }
  }

  canRecover = () =>
    !!this.dependencies.recover && !!this.dependencies.canRecover?.(this.state.error);

  /** An explicit recovery action saves pending text before refreshing context. */
  recover = async (): Promise<void> => {
    this.assertEditable();
    if (!this.canRecover()) return;
    const generation = this.generation;
    const contextFirst = this.dependencies.recoverBeforeSave?.(this.state.error) === true;
    this.action = 'recover';
    this.setState({ status: 'recovering', error: null });
    try {
      // Preserve the current text if a newer choice contract made the pending
      // snapshot unsavable. Other recovery paths retain save-before-refresh.
      const postId = contextFirst ? this.state.postId : await this.flush();
      this.assertActive(generation);
      if (!contextFirst && !postId)
        throw new Error(uiText('editor.pleaseSaveYourDraftFirst_f2dda'));
      const patch = await this.dependencies.recover!(postId, this.abortController.signal);
      this.assertActive(generation);
      if (patch && !(patch.choice === null && this.value.choice === undefined)) {
        const value = { ...this.value, ...patch };
        const fingerprint = JSON.stringify(value);
        if (fingerprint !== this.fingerprint) {
          this.value = JSON.parse(fingerprint) as ComposeDraftInput;
          this.fingerprint = fingerprint;
          this.revision += 1;
          this.setState({ dirty: true });
        }
      }
      if (contextFirst || this.savedRevision < this.revision) await this.flush();
      this.assertActive(generation);
      this.setState({ status: 'saved', error: null });
    } catch (cause) {
      this.assertActive(generation);
      const error =
        cause instanceof Error ? cause : new Error(uiText('editor.signalActionFailed'));
      this.setState({ status: 'error', error });
      throw error;
    } finally {
      if (this.generation === generation) this.action = null;
    }
  };

  publish = async (): Promise<PublishPostResult> => {
    this.assertEditable();
    if (this.options.mode === 'edit')
      throw new Error(
        uiText('editor.publishedPostsCanTBePublishedAgainOrDeletedFrom_be0b5'),
      );
    const generation = this.generation;
    this.action = 'publish';
    this.setState({ status: 'publishing', error: null });
    try {
      const postId = await this.flush();
      this.assertActive(generation);
      if (!postId) throw new Error(uiText('editor.pleaseSaveYourDraftFirst_f2dda'));
      const result = await this.dependencies.publish(
        postId,
        this.value.channelId,
        this.abortController.signal,
      );
      this.assertActive(generation);
      this.setState({ status: 'published', dirty: false, error: null });
      return result;
    } catch (cause) {
      this.assertActive(generation);
      const error =
        cause instanceof Error
          ? cause
          : new Error(uiText('editor.weCouldnTPublishYourPost_4f1d2'));
      this.setState({ status: 'error', error });
      throw error;
    } finally {
      if (this.generation === generation) this.action = null;
    }
  };

  discard = async (): Promise<void> => {
    this.assertEditable();
    if (this.options.mode === 'edit')
      throw new Error(
        uiText('editor.publishedPostsCanTBePublishedAgainOrDeletedFrom_be0b5'),
      );
    const generation = this.generation;
    this.action = 'delete';
    this.cancelTimer();
    this.setState({ status: 'deleting', error: null });
    try {
      // A create request may still assign the ID. Do not race its deletion.
      if (this.inFlight) await this.inFlight;
      this.assertActive(generation);
      if (this.state.postId)
        await this.dependencies.remove(this.state.postId, this.abortController.signal);
      this.assertActive(generation);
      this.setState({
        postId: null,
        postType: 'NOTE',
        status: 'deleted',
        dirty: false,
        error: null,
      });
    } catch (cause) {
      this.assertActive(generation);
      const error =
        cause instanceof Error
          ? cause
          : new Error(uiText('editor.weCouldnTDeleteYourDraft_21596'));
      this.setState({ status: 'error', error });
      throw error;
    } finally {
      if (this.generation === generation) this.action = null;
    }
  };

  activate = () => {
    if (this.active) return;
    this.active = true;
    this.abortController = new AbortController();
    if (this.state.dirty) this.schedule();
  };

  deactivate = () => {
    this.active = false;
    this.generation += 1;
    this.cancelTimer();
    this.abortController.abort();
    this.inFlight = null;
    this.action = null;
  };
}
