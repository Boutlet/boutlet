import { AuthError, authReturnPath } from '~/lib/auth/auth.api';
import type { mobileAuthApi } from '~/lib/auth/mobile-auth.api';
import { throwIfAborted } from '~/lib/fetch';

import {
  type NativeAuthRequest,
  parseNativeAuthRequest,
  parseNativeAuthResult,
} from './auth-bridge';

type Snapshot = {
  available: boolean;
  googleAvailable: boolean;
  appleAvailable: boolean;
  busy: boolean;
};
type Reply = { data: unknown } | { error: string };
type BridgeRequest = {
  signature: string;
  abort: AbortController;
  response?: Reply;
  finishedAt?: number;
};
type Login = {
  id: string;
  timer: ReturnType<typeof setTimeout>;
  settle: (error?: Error) => void;
};

/** Lives with the document, independently of the login dialog and user session. */
export class NativeAuthController {
  private snapshot: Snapshot = {
    available: false,
    googleAvailable: false,
    appleAvailable: false,
    busy: false,
  };
  private listeners = new Set<() => void>();
  private requests = new Map<string, BridgeRequest>();
  private generation = 0;
  private login: Login | null = null;

  constructor(
    private deps: {
      api: typeof mobileAuthApi;
      send: (message: object) => boolean;
      origin: () => string;
      uuid: () => string;
      errorText: (error: unknown) => string;
      onCompleted: () => void;
      onSessionRevoked?: () => void;
    },
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  setErrorText(errorText: (error: unknown) => string) {
    this.deps.errorText = errorText;
  }
  private update(patch: Partial<Snapshot>) {
    const next = { ...this.snapshot, ...patch };
    if (
      next.available === this.snapshot.available &&
      next.googleAvailable === this.snapshot.googleAvailable &&
      next.appleAvailable === this.snapshot.appleAvailable &&
      next.busy === this.snapshot.busy
    )
      return;
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }

  activate(available: boolean, googleAvailable = false, appleAvailable = false) {
    if (!available) {
      this.dispose();
      return;
    }
    this.update({ available: true, googleAvailable, appleAvailable });
    this.sync();
  }

  sync() {
    if (this.snapshot.available)
      this.deps.send({ type: 'boutlet:auth:ready', ready: true });
  }

  private reply(id: string, response: Reply) {
    this.deps.send({ type: 'boutlet:auth:response', id, ...response });
  }

  async receiveRequest(value: unknown) {
    if (!this.snapshot.available) return;
    const request = parseNativeAuthRequest(value, this.deps.origin());
    if (!request) return;
    const signature = JSON.stringify(request);
    const previous = this.requests.get(request.id);
    if (previous) {
      // Replaying a completion must never consume its single-use ticket twice.
      // A reused ID with different contents cannot replace the original request.
      if (previous.signature === signature && previous.response)
        this.reply(request.id, previous.response);
      return;
    }
    for (const [id, entry] of this.requests)
      if (entry.finishedAt && Date.now() - entry.finishedAt > 120_000)
        this.requests.delete(id);
    if (this.requests.size >= 32) {
      this.reply(request.id, {
        error: this.deps.errorText(new AuthError('AUTH_REQUEST_FAILED')),
      });
      return;
    }
    const entry: BridgeRequest = { signature, abort: new AbortController() };
    const generation = this.generation;
    this.requests.set(request.id, entry);
    try {
      const data = await this.execute(request, entry.abort.signal);
      if (!this.isCurrent(generation, entry)) return;
      if (request.action === 'complete') this.deps.onCompleted();
      if (request.action === 'apple-revoked' && 'revoked' in data && data.revoked)
        this.deps.onSessionRevoked?.();
      if (!this.isCurrent(generation, entry)) return;
      entry.response = { data };
    } catch (error) {
      if (!this.isCurrent(generation, entry)) return;
      entry.response = { error: this.deps.errorText(error) };
    }
    entry.finishedAt = Date.now();
    this.reply(request.id, entry.response!);
  }

  private isCurrent(generation: number, request: BridgeRequest) {
    return (
      this.snapshot.available &&
      this.generation === generation &&
      !request.abort.signal.aborted
    );
  }

  private execute(request: NativeAuthRequest, signal: AbortSignal) {
    if (request.action === 'prepare')
      return this.deps.api.prepare(request.payload, signal);
    if (request.action === 'apple-revoked')
      return this.deps.api.revokeAppleSession(request.payload, signal);
    return this.deps.api.complete(request.payload, signal);
  }

  startGoogle = (returnPath: string, signal?: AbortSignal): Promise<void> => {
    return this.start('google', returnPath, signal);
  };

  startApple = (returnPath: string, signal?: AbortSignal): Promise<void> => {
    return this.start('apple', returnPath, signal);
  };

  private start(
    provider: 'google' | 'apple',
    returnPath: string,
    signal?: AbortSignal,
  ): Promise<void> {
    throwIfAborted(signal);
    const supported =
      provider === 'apple' ? this.snapshot.appleAvailable : this.snapshot.googleAvailable;
    if (!supported || this.login)
      return Promise.reject(new AuthError('AUTH_REQUEST_FAILED'));
    let path: string;
    try {
      if (!returnPath.startsWith('/') || returnPath.length > 2048)
        throw new AuthError('AUTH_INVALID_INPUT');
      path = authReturnPath(returnPath, this.deps.origin());
    } catch (error) {
      return Promise.reject(error);
    }
    return new Promise((resolve, reject) => {
      const id = `login-${this.deps.uuid()}`;
      let settled = false;
      const abort = () => settle(signal?.reason ?? new AuthError('AUTH_REQUEST_FAILED'));
      const settle = (error?: Error) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', abort);
        if (error) reject(error);
        else resolve();
      };
      const timer = setTimeout(() => {
        if (this.login?.id !== id) return;
        this.login = null;
        this.update({ busy: false });
        settle(new AuthError('AUTH_REQUEST_TIMEOUT'));
      }, 600_000);
      this.login = { id, timer, settle };
      this.update({ busy: true });
      signal?.addEventListener('abort', abort, { once: true });
      if (
        !this.deps.send({
          type: 'boutlet:auth:start',
          requestId: id,
          provider,
          returnPath: path,
        })
      ) {
        clearTimeout(timer);
        this.login = null;
        this.update({ busy: false });
        settle(new AuthError('AUTH_REQUEST_FAILED'));
      }
    });
  }

  receiveResult(value: unknown) {
    if (!this.snapshot.available) return;
    const result = parseNativeAuthResult(value);
    if (!result || result.requestId !== this.login?.id) return;
    const login = this.login;
    this.login = null;
    clearTimeout(login.timer);
    this.update({ busy: false });
    // Native owns errors and navigation. Cancellation simply re-enables the form.
    login.settle();
  }

  dispose() {
    if (this.snapshot.available)
      this.deps.send({ type: 'boutlet:auth:ready', ready: false });
    this.generation++;
    for (const entry of this.requests.values()) entry.abort.abort();
    this.requests.clear();
    if (this.login) {
      clearTimeout(this.login.timer);
      this.login.settle(new AuthError('AUTH_REQUEST_FAILED'));
      this.login = null;
    }
    this.update({
      available: false,
      googleAvailable: false,
      appleAvailable: false,
      busy: false,
    });
  }
}
