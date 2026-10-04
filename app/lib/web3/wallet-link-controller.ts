import type { Address, Hex } from 'viem';

import type { HandledError } from '~/common/types/common.types';
import type {
  LinkedAccount,
  LinkWalletStep,
  WalletChallengeResponse,
  WalletLinkErrorCode,
} from '~/hooks/use-web3/types/link-wallet.types';
import { WalletLinkError } from '~/hooks/use-web3/types/link-wallet.types';
import type { FetchJsonResult } from '~/lib/fetch';

export type WalletLinkConnection = {
  address: Address;
  chainId: number;
  connectorUid: string;
  walletProvider?: 'metamask';
};
export type WalletLinkSession = { userId: string | null; generation: number };
export type WalletLinkSnapshot = {
  step: LinkWalletStep;
  isPending: boolean;
  linkedAccount: LinkedAccount | null;
  error: WalletLinkError | null;
};
type Dependencies = {
  connect: () => Promise<WalletLinkConnection>;
  getConnection: () => WalletLinkConnection | null;
  watchConnection: (onChange: () => void) => () => void;
  getSession: () => WalletLinkSession;
  expectedUserId?: string;
  challenge: (
    args: { address: string; caip: string; walletProvider?: 'metamask' },
    signal: AbortSignal,
  ) => Promise<FetchJsonResult<WalletChallengeResponse, HandledError>>;
  sign: (connection: WalletLinkConnection, data: WalletChallengeResponse) => Promise<Hex>;
  verify: (
    args: { nonce: string; signature: Hex },
    signal: AbortSignal,
  ) => Promise<FetchJsonResult<LinkedAccount, HandledError>>;
  message: (code: WalletLinkErrorCode) => string;
  now?: () => number;
};
const empty: WalletLinkSnapshot = {
  step: 'idle',
  isPending: false,
  linkedAccount: null,
  error: null,
};
const fields = [
  { name: 'statement', type: 'string' },
  { name: 'wallet', type: 'address' },
  { name: 'userId', type: 'string' },
  { name: 'nonce', type: 'string' },
  { name: 'issuedAt', type: 'string' },
  { name: 'expiresAt', type: 'string' },
];

function rejected(cause: unknown): boolean {
  for (let depth = 0; cause && typeof cause === 'object' && depth < 6; depth++) {
    const error = cause as { code?: unknown; cause?: unknown; name?: unknown };
    if (error.code === 4001 || error.name === 'UserRejectedRequestError') return true;
    cause = error.cause;
  }
  return false;
}
function wait<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const aborted = () => reject(signal.reason);
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener('abort', aborted, { once: true });
    task
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', aborted));
  });
}

/** Owns one challenge/sign/verify attempt. Wallet RPCs cannot be cancelled; their
 * late result is ignored and a retry waits until the outstanding prompt settles. */
export function createWalletLinkController(deps: Dependencies) {
  let snapshot = empty;
  const listeners = new Set<() => void>();
  let active: {
    abort: AbortController;
    session: WalletLinkSession;
    connection?: WalletLinkConnection;
    unwatch?: () => void;
    task?: Promise<LinkedAccount>;
  } | null = null;
  let walletPending = false;
  const fail = (code: WalletLinkErrorCode) =>
    new WalletLinkError(code, deps.message(code));
  const update = (next: WalletLinkSnapshot) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const matchesSession = (session: WalletLinkSession) => {
    const current = deps.getSession();
    return (
      !!session.userId &&
      current.userId === session.userId &&
      current.generation === session.generation &&
      (!deps.expectedUserId || session.userId === deps.expectedUserId)
    );
  };
  const matchesConnection = (connection: WalletLinkConnection) => {
    const current = deps.getConnection();
    return (
      !!current &&
      current.address.toLowerCase() === connection.address.toLowerCase() &&
      current.chainId === connection.chainId &&
      current.connectorUid === connection.connectorUid
    );
  };
  const check = (attempt: NonNullable<typeof active>) => {
    if (attempt.abort.signal.aborted) throw attempt.abort.signal.reason;
    if (!matchesSession(attempt.session)) throw fail('SESSION_CHANGED');
    if (attempt.connection && !matchesConnection(attempt.connection))
      throw fail('ACCOUNT_MISMATCH');
  };
  const cancel = () => {
    const previous = active;
    active = null;
    previous?.abort.abort(fail('CANCELLED'));
    previous?.unwatch?.();
    update(empty);
  };
  const link = (): Promise<LinkedAccount> => {
    if (active?.task) return active.task;
    if (walletPending) {
      const error = fail('REQUEST_PENDING');
      update({ ...empty, error });
      return Promise.reject(error);
    }
    const attempt: NonNullable<typeof active> = {
      abort: new AbortController(),
      session: deps.getSession(),
    };
    active = attempt;
    update({ ...empty, step: 'connecting', isPending: true });
    const step = (next: LinkWalletStep) => {
      check(attempt);
      if (active === attempt) update({ ...snapshot, step: next });
    };
    const walletRequest = async <T>(request: () => Promise<T>): Promise<T> => {
      walletPending = true;
      const task = Promise.resolve()
        .then(request)
        .finally(() => {
          walletPending = false;
        });
      return wait(task, attempt.abort.signal);
    };
    // Defer work until task is stored so a same-tick click shares this attempt.
    attempt.task = Promise.resolve().then(async () => {
      try {
        check(attempt);
        const connection = await walletRequest(deps.connect);
        attempt.connection = connection;
        check(attempt);
        attempt.unwatch = deps.watchConnection(() => {
          try {
            check(attempt);
          } catch (cause) {
            attempt.abort.abort(cause);
          }
        });
        step('challenging');
        const caip = `eip155:${connection.chainId}`;
        const challenge = await wait(
          deps.challenge(
            {
              address: connection.address.toLowerCase(),
              caip,
              ...(connection.walletProvider === 'metamask'
                ? { walletProvider: 'metamask' as const }
                : {}),
            },
            attempt.abort.signal,
          ),
          attempt.abort.signal,
        );
        check(attempt);
        if (!challenge.ok) {
          const error =
            challenge.data && 'error' in challenge.data
              ? challenge.data.error
              : undefined;
          const alreadyLinked =
            challenge.status === 409 &&
            error?.path === 'address' &&
            error.message === 'Address already linked';
          throw fail(alreadyLinked ? 'ADDRESS_ALREADY_LINKED' : 'CHALLENGE_FAILED');
        }
        const data = challenge.data;
        const now = (deps.now ?? Date.now)();
        if (
          data?.primaryType !== 'WalletLink' ||
          data.domain?.name !== 'Boutlet' ||
          data.domain?.version !== '1' ||
          Number(data.domain.chainId) !== connection.chainId ||
          data.message?.wallet?.toLowerCase() !== connection.address.toLowerCase() ||
          data.message.userId !== attempt.session.userId ||
          !data.message.nonce ||
          !data.message.statement ||
          !Number.isFinite(Date.parse(data.message.issuedAt)) ||
          !(Date.parse(data.message.expiresAt) > now) ||
          !(Date.parse(data.message.issuedAt) < Date.parse(data.message.expiresAt)) ||
          !Array.isArray(data.types?.WalletLink) ||
          data.types.WalletLink.length !== fields.length ||
          !fields.every(
            (field, index) =>
              data.types.WalletLink[index]?.name === field.name &&
              data.types.WalletLink[index]?.type === field.type,
          )
        )
          throw fail('INVALID_CHALLENGE');
        step('signing');
        let signature: Hex;
        try {
          signature = await walletRequest(() => deps.sign(connection, data));
        } catch (cause) {
          if (attempt.abort.signal.aborted) throw attempt.abort.signal.reason;
          throw cause instanceof WalletLinkError
            ? fail(cause.code)
            : fail(rejected(cause) ? 'REJECTED' : 'SIGN_FAILED');
        }
        check(attempt);
        if (!(Date.parse(data.message.expiresAt) > (deps.now ?? Date.now)()))
          throw fail('CHALLENGE_FAILED');
        step('verifying');
        const verified = await wait(
          deps.verify({ nonce: data.message.nonce, signature }, attempt.abort.signal),
          attempt.abort.signal,
        );
        check(attempt);
        if (
          !verified.ok ||
          !verified.data?.id ||
          verified.data.address?.toLowerCase() !== connection.address.toLowerCase() ||
          verified.data.caip !== caip
        )
          throw fail('VERIFY_FAILED');
        if (active === attempt)
          update({
            step: 'success',
            isPending: false,
            linkedAccount: verified.data,
            error: null,
          });
        return verified.data;
      } catch (cause) {
        const error =
          cause instanceof WalletLinkError
            ? fail(cause.code)
            : fail(rejected(cause) ? 'REJECTED' : 'NOT_CONNECTED');
        if (active === attempt) update({ ...empty, error });
        throw error;
      } finally {
        attempt.unwatch?.();
        if (active === attempt) active = null;
      }
    });
    return attempt.task;
  };
  return {
    link,
    cancel,
    reset: cancel,
    checkCurrent() {
      if (!active) return;
      try {
        check(active);
      } catch (cause) {
        active.abort.abort(cause);
      }
    },
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
