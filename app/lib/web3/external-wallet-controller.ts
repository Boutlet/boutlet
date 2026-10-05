export type WalletConnectionState = {
  open: boolean;
  busy: boolean;
  uri: string | null;
  error: unknown;
};
const empty: WalletConnectionState = { open: false, busy: false, uri: null, error: null };
export class WalletConnectionCancelled extends Error {
  readonly code = 'CANCELLED';
  constructor() {
    super('Wallet connection cancelled');
    this.name = 'WalletConnectionCancelled';
  }
}
export class WalletConnectionPending extends Error {
  readonly code = 'REQUEST_PENDING';
  constructor() {
    super(
      'A connection request is still open. Reject it in your wallet before reconnecting.',
    );
    this.name = 'WalletConnectionPending';
  }
}
/** One connection owner per app. Cancellation ignores late approvals and blocks duplicate prompts. */
export function createExternalWalletController<Connection, Choice>(deps: {
  current: () => Connection | null;
  connect: (choice: Choice, displayUri: (uri: string) => void) => Promise<Connection>;
  disconnect: (choice: Choice) => Promise<void>;
  defaultChoice?: () => Choice | undefined;
}) {
  let state = empty;
  const listeners = new Set<() => void>();
  let attempt: {
    task: Promise<Connection>;
    resolve: (value: Connection) => void;
    reject: (error: unknown) => void;
    cancelled: boolean;
    choice?: Choice;
    started: boolean;
  } | null = null;
  const update = (next: WalletConnectionState) => {
    state = next;
    listeners.forEach((fn) => fn());
  };
  const ensureConnection = (): Promise<Connection> => {
    if (attempt) {
      if (attempt.cancelled) {
        update({
          ...state,
          open: true,
          busy: true,
          error: new WalletConnectionPending(),
        });
        return Promise.reject(new WalletConnectionPending());
      }
      return attempt.task;
    }
    const current = deps.current();
    if (current) return Promise.resolve(current);
    let resolve!: (value: Connection) => void;
    let reject!: (error: unknown) => void;
    const task = new Promise<Connection>((yes, no) => {
      resolve = yes;
      reject = no;
    });
    attempt = { task, resolve, reject, cancelled: false, started: false };
    update({ ...empty, open: true });
    const choice = deps.defaultChoice?.();
    if (choice !== undefined) void choose(choice);
    return task;
  };
  const choose = async (choice: Choice) => {
    const active = attempt;
    if (!active || active.started || active.cancelled) return;
    active.started = true;
    active.choice = choice;
    update({ ...empty, open: true, busy: true });
    try {
      const connection = await deps.connect(choice, (uri) => {
        if (attempt === active && !active.cancelled) update({ ...state, uri });
      });
      if (active.cancelled) {
        await deps.disconnect(choice);
        return;
      }
      active.resolve(connection);
      update(empty);
    } catch (error) {
      if (!active.cancelled) {
        active.reject(error);
        update({ ...empty, error });
      }
    } finally {
      if (attempt === active) {
        attempt = null;
        if (active.cancelled) update(empty);
      }
    }
  };
  const cancel = () => {
    if (!attempt) {
      update(empty);
      return;
    }
    attempt.cancelled = true;
    attempt.reject(new WalletConnectionCancelled());
    // Published wallet proposals cannot be aborted by the dapp. Keep the lock until approval, rejection or SDK expiry.
    const started = attempt.started;
    if (!started) attempt = null;
    update(started ? { ...state, open: false, busy: true } : empty);
  };
  return {
    ensureConnection,
    choose,
    cancel,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getSnapshot: () => state,
  };
}
