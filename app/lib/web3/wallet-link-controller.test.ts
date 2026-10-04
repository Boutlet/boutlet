import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Address, Hex } from 'viem';

import type {
  LinkedAccount,
  WalletChallengeResponse,
} from '~/hooks/use-web3/types/link-wallet.types';
import { WalletLinkError } from '~/hooks/use-web3/types/link-wallet.types';
import { accountsVerify } from '~/lib/api/accounts/accounts.api';
import type { FetchJsonOk } from '~/lib/fetch';

import {
  createWalletLinkController,
  type WalletLinkConnection,
  type WalletLinkSession,
} from './wallet-link-controller';

const address = '0x1234567890123456789012345678901234567890' as Address;
const signature = `0x${'11'.repeat(65)}` as Hex;
const now = Date.parse('2026-10-05T00:00:00.000Z');
const account: LinkedAccount = {
  id: 'linked',
  address,
  caip: 'eip155:1',
  isPrimary: false,
  verifiedAt: new Date(now).toISOString(),
};
function challenge(nonce = 'nonce'): WalletChallengeResponse {
  return {
    domain: { name: 'Boutlet', version: '1', chainId: 1 },
    types: {
      WalletLink: [
        { name: 'statement', type: 'string' },
        { name: 'wallet', type: 'address' },
        { name: 'userId', type: 'string' },
        { name: 'nonce', type: 'string' },
        { name: 'issuedAt', type: 'string' },
        { name: 'expiresAt', type: 'string' },
      ],
    },
    primaryType: 'WalletLink',
    message: {
      statement: 'Confirm wallet ownership',
      wallet: address,
      userId: 'viewer',
      nonce,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 300_000).toISOString(),
    },
  };
}
function ok<T>(data: T): FetchJsonOk<T> {
  return { ok: true, status: 200, headers: new Headers(), data };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
function setup() {
  let connection: WalletLinkConnection | null = {
    address,
    chainId: 1,
    connectorUid: 'metamask-1',
  };
  let session: WalletLinkSession = { userId: 'viewer', generation: 4 };
  let time = now;
  const watchers = new Set<() => void>();
  const calls = { connect: 0, challenge: 0, sign: 0, verify: 0 };
  const signals: AbortSignal[] = [];
  let typed = challenge();
  const deps = {
    expectedUserId: 'viewer',
    getSession: () => session,
    getConnection: () => connection,
    watchConnection(callback: () => void) {
      watchers.add(callback);
      return () => {
        watchers.delete(callback);
      };
    },
    connect: async () => {
      calls.connect++;
      return connection!;
    },
    challenge: async (
      args: { address: string; caip: string; walletProvider?: 'metamask' },
      signal: AbortSignal,
    ) => {
      calls.challenge++;
      signals.push(signal);
      assert.deepEqual(args, { address, caip: 'eip155:1' });
      return ok(typed);
    },
    sign: async (selected: WalletLinkConnection, data: WalletChallengeResponse) => {
      calls.sign++;
      assert.deepEqual(selected, connection);
      assert.equal(data, typed);
      return signature;
    },
    verify: async (args: { nonce: string; signature: Hex }, signal: AbortSignal) => {
      calls.verify++;
      signals.push(signal);
      assert.deepEqual(args, { nonce: typed.message.nonce, signature });
      return ok(account);
    },
    message: (code: string) => code,
    now: () => time,
  };
  return {
    deps,
    calls,
    signals,
    watchers,
    setConnection(next: WalletLinkConnection | null) {
      connection = next;
      for (const callback of watchers) callback();
    },
    setSession(next: WalletLinkSession) {
      session = next;
    },
    setTime(next: number) {
      time = next;
    },
    setChallenge(next: WalletChallengeResponse) {
      typed = next;
    },
  };
}
function errorCode(code: string) {
  return (cause: unknown) => cause instanceof WalletLinkError && cause.code === code;
}

test('one ownership attempt posts the nonce and signature once and shares a same-tick duplicate click', async () => {
  const fixture = setup();
  const controller = createWalletLinkController(fixture.deps);
  const steps: string[] = [];
  const unsubscribe = controller.subscribe(() =>
    steps.push(controller.getSnapshot().step),
  );
  const first = controller.link();
  assert.equal(controller.link(), first);
  assert.equal(controller.getSnapshot().isPending, true);
  assert.deepEqual(await first, account);
  assert.deepEqual(fixture.calls, { connect: 1, challenge: 1, sign: 1, verify: 1 });
  assert.deepEqual(steps, [
    'connecting',
    'challenging',
    'signing',
    'verifying',
    'success',
  ]);
  assert.equal(controller.getSnapshot().linkedAccount, account);
  assert.equal(controller.getSnapshot().isPending, false);
  assert.equal(fixture.watchers.size, 0);
  unsubscribe();
});

for (const phase of ['connecting', 'challenging', 'signing', 'verifying'] as const) {
  test(`cancel during ${phase} aborts requests and ignores a late success`, async () => {
    const fixture = setup();
    const gate = deferred<unknown>();
    if (phase === 'connecting')
      fixture.deps.connect = async () => {
        fixture.calls.connect++;
        return (await gate.promise) as WalletLinkConnection;
      };
    if (phase === 'challenging')
      fixture.deps.challenge = async (_args, signal) => {
        fixture.calls.challenge++;
        fixture.signals.push(signal);
        return (await gate.promise) as ReturnType<typeof ok<WalletChallengeResponse>>;
      };
    if (phase === 'signing')
      fixture.deps.sign = async () => {
        fixture.calls.sign++;
        return (await gate.promise) as Hex;
      };
    if (phase === 'verifying')
      fixture.deps.verify = async (_args, signal) => {
        fixture.calls.verify++;
        fixture.signals.push(signal);
        return (await gate.promise) as ReturnType<typeof ok<LinkedAccount>>;
      };
    const controller = createWalletLinkController(fixture.deps);
    const task = controller.link();
    const stopped = assert.rejects(task, errorCode('CANCELLED'));
    await tick();
    assert.equal(controller.getSnapshot().step, phase);
    controller.cancel();
    await stopped;
    assert.equal(controller.getSnapshot().isPending, false);
    assert.equal(controller.getSnapshot().linkedAccount, null);
    assert.ok(fixture.signals.every((signal) => signal.aborted));
    assert.equal(fixture.watchers.size, 0);
    if (phase === 'connecting' || phase === 'signing')
      await assert.rejects(controller.link(), errorCode('REQUEST_PENDING'));
    gate.resolve(
      phase === 'connecting'
        ? fixture.deps.getConnection()
        : phase === 'challenging'
          ? ok(challenge())
          : phase === 'signing'
            ? signature
            : ok(account),
    );
    await tick();
    assert.equal(controller.getSnapshot().linkedAccount, null);
    assert.equal(fixture.calls.verify, phase === 'verifying' ? 1 : 0);
  });
}

for (const change of ['address', 'chain', 'connector', 'disconnect'] as const) {
  test(`a ${change} change while signing stops verification and releases the connection watcher`, async () => {
    const fixture = setup();
    const gate = deferred<Hex>();
    fixture.deps.sign = async () => {
      fixture.calls.sign++;
      return gate.promise;
    };
    const controller = createWalletLinkController(fixture.deps);
    const task = controller.link();
    const stopped = assert.rejects(task, errorCode('ACCOUNT_MISMATCH'));
    await tick();
    const current = fixture.deps.getConnection()!;
    fixture.setConnection(
      change === 'disconnect'
        ? null
        : {
            ...current,
            ...(change === 'address'
              ? { address: '0x9999999999999999999999999999999999999999' as Address }
              : {}),
            ...(change === 'chain' ? { chainId: 8453 } : {}),
            ...(change === 'connector' ? { connectorUid: 'other-provider' } : {}),
          },
    );
    await stopped;
    gate.resolve(signature);
    await tick();
    assert.equal(fixture.calls.verify, 0);
    assert.equal(controller.getSnapshot().error?.code, 'ACCOUNT_MISMATCH');
    assert.equal(fixture.watchers.size, 0);
  });
}

for (const replacement of [
  { userId: 'other', generation: 4 },
  { userId: 'viewer', generation: 5 },
  { userId: null, generation: 4 },
]) {
  test(`a changed viewer or session generation ${JSON.stringify(replacement)} cannot submit a signature`, async () => {
    const fixture = setup();
    const gate = deferred<Hex>();
    fixture.deps.sign = async () => gate.promise;
    const controller = createWalletLinkController(fixture.deps);
    const task = controller.link();
    const stopped = assert.rejects(task, errorCode('SESSION_CHANGED'));
    await tick();
    fixture.setSession(replacement);
    controller.checkCurrent();
    await stopped;
    gate.resolve(signature);
    await tick();
    assert.equal(fixture.calls.verify, 0);
    assert.equal(controller.getSnapshot().linkedAccount, null);
  });
}

for (const invalid of [
  'wallet',
  'userId',
  'chainId',
  'domain',
  'type',
  'expiry',
] as const) {
  test(`rejects a server challenge with a mismatched ${invalid} before requesting a signature`, async () => {
    const fixture = setup();
    const data = challenge();
    if (invalid === 'wallet')
      data.message.wallet = '0x9999999999999999999999999999999999999999';
    if (invalid === 'userId') data.message.userId = 'other';
    if (invalid === 'chainId') data.domain.chainId = 8453;
    if (invalid === 'domain') data.domain.name = 'Another app';
    if (invalid === 'type')
      data.types.WalletLink = [{ name: 'approve', type: 'uint256' }];
    if (invalid === 'expiry') data.message.expiresAt = new Date(now - 1).toISOString();
    fixture.setChallenge(data);
    const controller = createWalletLinkController(fixture.deps);
    await assert.rejects(controller.link(), errorCode('INVALID_CHALLENGE'));
    assert.equal(fixture.calls.sign, 0);
    assert.equal(fixture.calls.verify, 0);
    assert.equal(controller.getSnapshot().isPending, false);
  });
}

test('user rejection leaves a retryable dialog state and a retry receives a fresh challenge', async () => {
  const fixture = setup();
  fixture.deps.sign = async () => {
    fixture.calls.sign++;
    throw { cause: { code: 4001 } };
  };
  const controller = createWalletLinkController(fixture.deps);
  await assert.rejects(controller.link(), errorCode('REJECTED'));
  assert.equal(controller.getSnapshot().isPending, false);
  assert.equal(fixture.calls.verify, 0);
  fixture.setChallenge(challenge('fresh-nonce'));
  fixture.deps.sign = async () => {
    fixture.calls.sign++;
    return signature;
  };
  assert.equal((await controller.link()).id, account.id);
  assert.equal(fixture.calls.challenge, 2);
  assert.equal(fixture.calls.verify, 1);
});

test('a challenge that expires with the wallet prompt open cannot be verified', async () => {
  const fixture = setup();
  const gate = deferred<Hex>();
  fixture.deps.sign = async () => gate.promise;
  const controller = createWalletLinkController(fixture.deps);
  const task = controller.link();
  const expired = assert.rejects(task, errorCode('CHALLENGE_FAILED'));
  await tick();
  fixture.setTime(now + 300_001);
  gate.resolve(signature);
  await expired;
  assert.equal(fixture.calls.verify, 0);
});

test('a verification response for another address never publishes a linked account', async () => {
  const fixture = setup();
  fixture.deps.verify = async () =>
    ok({ ...account, address: '0x9999999999999999999999999999999999999999' });
  const controller = createWalletLinkController(fixture.deps);
  await assert.rejects(controller.link(), errorCode('VERIFY_FAILED'));
  assert.equal(controller.getSnapshot().linkedAccount, null);
});

test('a cancelled challenge can be replaced without its late response clearing the new attempt', async () => {
  const fixture = setup();
  const old = deferred<ReturnType<typeof ok<WalletChallengeResponse>>>();
  const next = deferred<ReturnType<typeof ok<WalletChallengeResponse>>>();
  fixture.deps.challenge = async () => {
    fixture.calls.challenge++;
    return fixture.calls.challenge === 1 ? old.promise : next.promise;
  };
  const controller = createWalletLinkController(fixture.deps);
  const first = controller.link();
  const cancelled = assert.rejects(first, errorCode('CANCELLED'));
  await tick();
  controller.cancel();
  await cancelled;
  const second = controller.link();
  await tick();
  old.resolve(ok(challenge('old-nonce')));
  await tick();
  assert.equal(controller.getSnapshot().step, 'challenging');
  const fresh = challenge();
  fixture.setChallenge(fresh);
  next.resolve(ok(fresh));
  assert.equal((await second).id, account.id);
  assert.equal(fixture.calls.sign, 1);
  assert.equal(fixture.calls.verify, 1);
});

test('a verification HTTP timeout releases the dialog and permits a fresh challenge retry', async (t) => {
  const fixture = setup();
  const deadlines: AbortController[] = [];
  t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
    assert.equal(milliseconds, 15_000);
    const deadline = new AbortController();
    deadlines.push(deadline);
    return deadline.signal;
  });
  let blocked = true;
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    assert.equal(path, '/api/accounts/verify');
    fixture.calls.verify++;
    if (!blocked) return Response.json(account);
    return await new Promise<Response>((_resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason), {
        once: true,
      });
    });
  });
  const controller = createWalletLinkController({
    ...fixture.deps,
    verify: accountsVerify,
  });
  const task = controller.link();
  const failed = assert.rejects(task, errorCode('VERIFY_FAILED'));
  await tick();
  assert.equal(controller.getSnapshot().step, 'verifying');
  assert.equal(controller.getSnapshot().isPending, true);
  assert.equal(deadlines.length, 1);
  deadlines[0].abort(new DOMException('Request timed out', 'TimeoutError'));
  await failed;
  assert.equal(controller.getSnapshot().isPending, false);
  assert.equal(controller.getSnapshot().step, 'idle');
  assert.equal(controller.getSnapshot().error?.code, 'VERIFY_FAILED');
  assert.equal(controller.getSnapshot().linkedAccount, null);
  assert.equal(fixture.watchers.size, 0);
  blocked = false;
  fixture.setChallenge(challenge('after-http-timeout'));
  assert.equal((await controller.link()).id, account.id);
  assert.equal(fixture.calls.challenge, 2);
  assert.equal(fixture.calls.sign, 2);
  assert.equal(fixture.calls.verify, 2);
});

test('an already-linked address conflict shows the specific guidance without signing, then allows another wallet', async () => {
  const fixture = setup();
  let alreadyLinked = true;
  const otherAddress = '0x9999999999999999999999999999999999999999' as Address;
  const fresh = challenge('another-wallet');
  fresh.message.wallet = otherAddress;
  const otherAccount = { ...account, address: otherAddress };
  const controller = createWalletLinkController({
    ...fixture.deps,
    challenge: async (args) => {
      fixture.calls.challenge++;
      assert.deepEqual(args, {
        address: alreadyLinked ? address : otherAddress,
        caip: 'eip155:1',
      });
      return alreadyLinked
        ? {
            ok: false,
            status: 409,
            data: { error: { message: 'Address already linked', path: 'address' } },
          }
        : ok(fresh);
    },
    verify: async (args) => {
      fixture.calls.verify++;
      assert.deepEqual(args, { nonce: fresh.message.nonce, signature });
      return ok(otherAccount);
    },
  });
  await assert.rejects(controller.link(), errorCode('ADDRESS_ALREADY_LINKED'));
  assert.equal(controller.getSnapshot().error?.code, 'ADDRESS_ALREADY_LINKED');
  assert.equal(controller.getSnapshot().error?.message, 'ADDRESS_ALREADY_LINKED');
  assert.equal(controller.getSnapshot().isPending, false);
  assert.equal(controller.getSnapshot().linkedAccount, null);
  assert.equal(fixture.calls.sign, 0);
  assert.equal(fixture.calls.verify, 0);
  assert.equal(fixture.watchers.size, 0);
  alreadyLinked = false;
  fixture.setConnection({
    address: otherAddress,
    chainId: 1,
    connectorUid: 'metamask-1',
  });
  fixture.setChallenge(fresh);
  assert.deepEqual(await controller.link(), otherAccount);
  assert.equal(controller.getSnapshot().error, null);
  assert.equal(fixture.calls.challenge, 2);
  assert.equal(fixture.calls.sign, 1);
  assert.equal(fixture.calls.verify, 1);
});

for (const response of [
  { status: 409, data: { error: { message: 'Another conflict', path: 'address' } } },
  { status: 409, data: { error: { message: 'Address already linked', path: 'nonce' } } },
  {
    status: 500,
    data: { error: { message: 'Address already linked', path: 'address' } },
  },
  { status: 409, data: undefined },
]) {
  test(`unrecognized challenge error remains generic (${response.status}, ${response.data?.error.path ?? 'no payload'}, ${response.data?.error.message ?? 'no message'})`, async () => {
    const fixture = setup();
    const controller = createWalletLinkController({
      ...fixture.deps,
      challenge: async () => ({ ok: false, ...response }),
    });
    await assert.rejects(controller.link(), errorCode('CHALLENGE_FAILED'));
    assert.equal(controller.getSnapshot().error?.code, 'CHALLENGE_FAILED');
    assert.equal(controller.getSnapshot().isPending, false);
    assert.equal(fixture.calls.sign, 0);
    assert.equal(fixture.calls.verify, 0);
  });
}

test('verified MetaMask metadata is included only in the challenge request, while signing and verification remain unchanged', async () => {
  const fixture = setup();
  const typed = challenge();
  const linked: LinkedAccount = { ...account, walletProvider: 'metamask' };
  fixture.deps.connect = async () => ({
    ...fixture.deps.getConnection()!,
    walletProvider: 'metamask',
  });
  fixture.deps.challenge = async (args) => {
    assert.deepEqual(args, { address, caip: 'eip155:1', walletProvider: 'metamask' });
    return ok(typed);
  };
  fixture.deps.sign = async (connection, data) => {
    assert.equal(connection.walletProvider, 'metamask');
    assert.equal(data, typed);
    assert.deepEqual(Object.keys(data.message), [
      'statement',
      'wallet',
      'userId',
      'nonce',
      'issuedAt',
      'expiresAt',
    ]);
    assert.equal(data.types.WalletLink.length, 6);
    return signature;
  };
  fixture.deps.verify = async (args) => {
    assert.deepEqual(args, { nonce: typed.message.nonce, signature });
    return ok(linked);
  };
  const controller = createWalletLinkController(fixture.deps);
  assert.deepEqual(await controller.link(), linked);
  assert.equal(controller.getSnapshot().linkedAccount?.walletProvider, 'metamask');
});

test('legacy injected connections do not infer provider metadata from a MetaMask-looking UID', async () => {
  const fixture = setup();
  fixture.setConnection({
    address,
    chainId: 1,
    connectorUid: 'io.metamask-legacy-injected',
  });
  const controller = createWalletLinkController(fixture.deps);
  assert.deepEqual(await controller.link(), account);
  assert.equal(controller.getSnapshot().linkedAccount?.walletProvider, undefined);
});
