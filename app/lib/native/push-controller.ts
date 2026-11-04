import {
  PUSH_CATEGORY_KINDS,
  type PushApi,
  PushApiError,
  type PushBinding,
  type PushCategory,
  type PushPreference,
} from '../notifications/push.api';
import {
  hasNativePushScope,
  type NativePushEvent,
  type NativePushState,
  type PushAction,
  pushNotificationPath,
} from './push-bridge';

export type PushSnapshot = {
  available: boolean;
  viewerId: string | null;
  native: NativePushState | null;
  preferences: PushPreference[] | null;
  busy: boolean;
  error: boolean;
};
type Dependencies = {
  api: PushApi;
  send: (action: PushAction, payload: object) => boolean;
  uuid: () => string;
  refresh: (viewerId: string, signal: AbortSignal) => Promise<void>;
  navigate: (path: string) => void | Promise<void>;
};

export class NativePushController {
  private value: PushSnapshot = {
    available: false,
    viewerId: null,
    native: null,
    preferences: null,
    busy: false,
    error: false,
  };
  private listeners = new Set<() => void>();
  private generation = '';
  private locale = 'en';
  private controller = new AbortController();
  private binding: PushBinding | null = null;
  private registered = '';
  private registering = false;
  private lastRegisteredAt = 0;
  private preferencesSequence = 0;
  private categorySaving = false;
  private nativeRequestTimer: ReturnType<typeof setTimeout> | undefined;
  private taps = new Set<string>();
  private suspended = false;

  constructor(private readonly deps: Dependencies) {}
  getSnapshot = () => this.value;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private update(patch: Partial<PushSnapshot>) {
    this.value = { ...this.value, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  private current(generation: string) {
    return (
      generation === this.generation && !this.controller.signal.aborted && !this.suspended
    );
  }
  private enabled() {
    return this.value.preferences?.some((item) => item.mobilePushEnabled) === true;
  }
  private sendContext() {
    if (!this.value.available || !this.generation) return;
    this.deps.send('context', {
      authenticated: !!this.value.viewerId && !this.suspended,
      generation: this.generation,
      locale: this.locale,
    });
  }
  activate(available: boolean) {
    if (!available) return;
    const wasAvailable = this.value.available;
    this.update({ available: true });
    this.sendContext();
    if (!wasAvailable && this.value.viewerId && !this.suspended)
      void this.loadPreferences();
  }
  sync() {
    this.sendContext();
    if (this.value.viewerId && this.value.available && !this.suspended) {
      // Renew the server's live-session expiry after foreground resumption, without
      // flooding registration on repeated sync events from the same document.
      if (Date.now() - this.lastRegisteredAt >= 60_000) this.registered = '';
      void this.loadPreferences();
      void this.deps.refresh(this.value.viewerId, this.controller.signal).catch(() => {});
    }
  }
  setContext(viewerId: string | null, locale: string) {
    const changed =
      viewerId !== this.value.viewerId || !this.generation || this.suspended;
    const localeChanged = locale !== this.locale;
    this.locale = locale;
    if (changed) {
      this.controller.abort();
      this.controller = new AbortController();
      clearTimeout(this.nativeRequestTimer);
      this.generation = this.deps.uuid();
      this.suspended = false;
      this.binding = null;
      this.registered = '';
      this.lastRegisteredAt = 0;
      this.registering = false;
      this.taps.clear();
      this.preferencesSequence += 1;
      this.categorySaving = false;
      this.update({
        viewerId,
        native: null,
        preferences: null,
        busy: false,
        error: false,
      });
      this.sendContext();
      if (viewerId && this.value.available) void this.loadPreferences();
    } else if (localeChanged) {
      this.sendContext();
      void this.registerState();
    }
  }
  /** Auth cache reset occurs before root revalidation; stop old-user work immediately. */
  suspend() {
    this.controller.abort();
    clearTimeout(this.nativeRequestTimer);
    this.generation = this.deps.uuid();
    this.suspended = true;
    this.binding = null;
    this.registered = '';
    this.taps.clear();
    this.categorySaving = false;
    this.update({ native: null, preferences: null, busy: false, error: false });
    this.sendContext();
  }
  dispose() {
    this.suspend();
    this.listeners.clear();
  }
  private async loadPreferences() {
    if (this.value.busy) return;
    const generation = this.generation;
    const sequence = ++this.preferencesSequence;
    try {
      const preferences = await this.deps.api.preferences(this.controller.signal);
      if (!this.current(generation) || sequence !== this.preferencesSequence) return;
      this.update({ preferences, error: false });
      if (this.enabled()) {
        this.deps.send('register', { generation, prompt: false });
        void this.registerState();
      } else {
        await this.revokeState();
      }
    } catch {
      if (this.current(generation) && sequence === this.preferencesSequence)
        this.update({ error: true });
    }
  }
  async setEnabled(enabled: boolean) {
    if (
      !this.value.viewerId ||
      !this.value.available ||
      this.value.busy ||
      this.suspended
    )
      return;
    const generation = this.generation;
    const viewerId = this.value.viewerId;
    const sequence = ++this.preferencesSequence;
    this.update({ busy: true, error: false });
    try {
      const preferences = await this.deps.api.setPreference(
        viewerId,
        enabled,
        this.controller.signal,
      );
      if (!this.current(generation) || sequence !== this.preferencesSequence) return;
      this.update({ preferences });
      if (!enabled) {
        await this.revokeState();
        if (this.current(generation)) this.update({ busy: false });
      } else {
        if (!this.deps.send('register', { generation, prompt: true }))
          throw new Error('PUSH_BRIDGE_UNAVAILABLE');
        // Missing native responses must not leave the settings button stuck indefinitely.
        clearTimeout(this.nativeRequestTimer);
        this.nativeRequestTimer = setTimeout(() => {
          if (this.current(generation)) this.update({ busy: false, error: true });
        }, 30_000);
      }
    } catch {
      if (this.current(generation)) this.update({ busy: false, error: true });
    }
  }
  async setCategoryEnabled(category: PushCategory, enabled: boolean) {
    if (
      !Object.hasOwn(PUSH_CATEGORY_KINDS, category) ||
      typeof enabled !== 'boolean' ||
      !this.value.viewerId ||
      !this.value.available ||
      this.value.busy ||
      this.suspended ||
      !this.value.preferences ||
      !PUSH_CATEGORY_KINDS[category].every((kind) =>
        this.value.preferences?.some((preference) => preference.kind === kind),
      ) ||
      !this.enabled()
    )
      throw new Error('PUSH_CATEGORY_UNAVAILABLE');
    const generation = this.generation;
    const viewerId = this.value.viewerId;
    const sequence = ++this.preferencesSequence;
    this.categorySaving = true;
    this.update({ busy: true, error: false });
    try {
      const preferences = await this.deps.api.setCategoryPreference(
        viewerId,
        category,
        enabled,
        this.controller.signal,
      );
      if (!this.current(generation) || sequence !== this.preferencesSequence) return;
      // Publish only confirmed server preferences, preserving the other categories.
      this.update({ preferences });
      if (this.enabled()) await this.registerState();
      else await this.revokeState();
    } catch (error) {
      if (this.current(generation) && sequence === this.preferencesSequence) {
        this.update({ error: true });
        // The action result must reflect this write even if a later native state
        // or registration refresh clears the shared error indicator.
        throw error;
      }
    } finally {
      if (this.current(generation) && sequence === this.preferencesSequence) {
        this.categorySaving = false;
        this.update({ busy: false });
      }
    }
  }
  async requestPermission() {
    const state = this.value.native;
    if (
      !this.value.viewerId ||
      !this.value.available ||
      !this.value.preferences ||
      !state?.supported ||
      this.value.busy ||
      this.suspended
    )
      return;
    if (!['NOT_DETERMINED', 'DENIED'].includes(state.permissionStatus)) return;
    if (state.permissionStatus === 'DENIED' || !state.canAskAgain) {
      this.openSettings();
      return;
    }
    const generation = this.generation;
    // OS permission belongs to this installation. Requesting it must not enable
    // every category again or overwrite an account's explicit receiving choices.
    this.update({ busy: true, error: false });
    if (!this.deps.send('register', { generation, prompt: true })) {
      this.update({ busy: false, error: true });
      return;
    }
    clearTimeout(this.nativeRequestTimer);
    this.nativeRequestTimer = setTimeout(() => {
      if (this.current(generation)) this.update({ busy: false, error: true });
    }, 30_000);
  }
  openSettings() {
    if (!this.value.available || this.suspended) return;
    this.deps.send('open-settings', { generation: this.generation });
  }
  receive(event: NativePushEvent) {
    if (!this.value.available || !this.value.viewerId || !this.current(event.generation))
      return;
    if (event.type === 'state') {
      clearTimeout(this.nativeRequestTimer);
      this.update({
        native: event,
        busy: this.categorySaving,
        error: this.categorySaving ? this.value.error : !!event.error,
      });
      if (
        event.permissionStatus === 'DENIED' ||
        !event.supported ||
        (this.value.preferences && !this.enabled())
      ) {
        void this.revokeState().catch(() => {
          if (this.current(event.generation)) this.update({ error: true });
        });
      } else void this.registerState();
      return;
    }
    const viewerId = this.value.viewerId;
    const signal = this.controller.signal;
    void this.deps.refresh(viewerId, signal).catch(() => {});
    // Foreground receipt is an invalidation, never a read acknowledgement or navigation.
    if (event.interaction !== 'tap' || this.taps.has(event.eventId)) return;
    this.taps.add(event.eventId);
    void (async () => {
      let path = '/notifications';
      try {
        path = pushNotificationPath(
          await this.deps.api.resolve(event.notificationId, signal),
        );
      } catch (error) {
        if (
          !(error instanceof PushApiError) ||
          ![401, 403, 404].includes(error.status ?? 0)
        ) {
          // Keep transient failures in the bounded native inbox for its retry handshake.
          if (this.current(event.generation)) this.taps.delete(event.eventId);
          return;
        }
        // An owned lookup can permanently fail after deletion or revoked access.
      }
      if (!this.current(event.generation)) return;
      await this.deps.navigate(path);
      if (this.current(event.generation))
        this.deps.send('ack', { eventId: event.eventId, generation: event.generation });
    })().catch(() => {
      // A failed navigation can be replayed by native on the next readiness handshake.
      if (this.current(event.generation)) this.taps.delete(event.eventId);
    });
  }
  private fingerprint() {
    const state = this.value.native;
    return state?.expoToken
      ? JSON.stringify([state.expoToken, state.permissionStatus, this.locale])
      : '';
  }
  private async registerState() {
    const state = this.value.native;
    if (
      this.registering ||
      !this.value.viewerId ||
      !this.enabled() ||
      !state?.supported ||
      !hasNativePushScope(state) ||
      !state.expoToken ||
      !['GRANTED', 'PROVISIONAL', 'EPHEMERAL'].includes(state.permissionStatus) ||
      this.suspended
    )
      return;
    const fingerprint = this.fingerprint();
    if (!fingerprint || fingerprint === this.registered) return;
    const generation = this.generation;
    const signal = this.controller.signal;
    this.registering = true;
    try {
      const binding = await this.deps.api.register(
        this.value.viewerId,
        state,
        this.locale,
        signal,
      );
      if (!this.current(generation)) return;
      this.binding = binding;
      this.registered = fingerprint;
      this.lastRegisteredAt = Date.now();
      // Opt-out/permission change can happen while the server registers the token.
      if (!this.enabled() || this.value.native?.permissionStatus === 'DENIED')
        await this.revokeState();
      if (this.current(generation)) this.update({ error: false });
    } catch {
      if (this.current(generation)) this.update({ error: true });
    } finally {
      if (this.current(generation)) {
        this.registering = false;
        if (this.fingerprint() !== fingerprint) void this.registerState();
      }
    }
  }
  private async revokeState() {
    const binding = this.binding;
    const generation = this.generation;
    if (binding) await this.deps.api.revoke(binding, this.controller.signal);
    else {
      const state = this.value.native;
      if (!state || !hasNativePushScope(state) || !this.value.viewerId || this.suspended)
        return;
      await this.deps.api.revokeInstallation(
        this.value.viewerId,
        state,
        this.controller.signal,
      );
    }
    if (this.current(generation) && this.binding === binding) {
      this.binding = null;
      this.registered = '';
    }
  }
}
