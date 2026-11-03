import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { FetchJsonResult } from '~/lib/fetch';

import type { ProtectedPaywallContentResponse } from '../types/protected.types';
import {
  createPaywallPaymentCoordinator,
  isWalletRequestCancelled,
  PaywallAccountChangedError,
  PaywallContentError,
  PaywallPaymentPendingError,
  PaywallPaymentRejectedError,
  requirePaywallContent,
  runPaywallPayment,
} from './paywall-payment';

const target = { postId: 'post-1', key: 'section-1' };
const content = {
  filesById: {},
  codeHtmlsById: {},
  paywallsByKey: {
    [target.key]: { ...target, structure: { version: 1, blocks: [] } },
  },
} as ProtectedPaywallContentResponse;
const ok = {
  ok: true as const,
  status: 200,
  headers: new Headers(),
  data: content,
};
const required = { ok: false as const, status: 402, headers: new Headers() };

function payment(
  request: (
    signature?: string,
  ) => Promise<FetchJsonResult<ProtectedPaywallContentResponse>>,
  options: Partial<Parameters<typeof runPaywallPayment>[0]> = {},
) {
  return runPaywallPayment({
    target,
    request,
    sign: async () => 'signed-payment',
    assertCurrent() {},
    onStatus() {},
    unavailableMessage: 'Content unavailable',
    pendingMessage: 'Check payment before paying again',
    ...options,
  });
}

test('existing access returns protected content without connecting or signing a wallet', async () => {
  let signs = 0;
  assert.equal(
    await payment(async () => ok, {
      sign: async () => {
        signs++;
        return 'unexpected';
      },
    }),
    content,
  );
  assert.equal(signs, 0);
});

test('401, 403, 404 and network failures are errors, never successful purchases', async () => {
  for (const status of [401, 403, 404, undefined]) {
    let signs = 0;
    await assert.rejects(
      payment(async () => ({ ok: false, status }), {
        sign: async () => {
          signs++;
          return 'unexpected';
        },
      }),
      (error) => error instanceof PaywallContentError && error.status === status,
    );
    assert.equal(signs, 0);
  }
});

test('a required purchase signs once and only succeeds after a valid protected response', async () => {
  const requests: (string | undefined)[] = [];
  const statuses: string[] = [];
  let sent = 0;
  assert.equal(
    await payment(
      async (signature) => {
        requests.push(signature);
        return signature ? ok : required;
      },
      {
        onStatus: (status) => statuses.push(status),
        onSettlementRequested: () => sent++,
      },
    ),
    content,
  );
  assert.deepEqual(requests, [undefined, 'signed-payment']);
  assert.deepEqual(statuses, ['settle']);
  assert.equal(sent, 1);
});

test('a lost settlement response recovers by checking access without another signature', async () => {
  const requests: (string | undefined)[] = [];
  let signs = 0;
  assert.equal(
    await payment(
      async (signature) => {
        requests.push(signature);
        if (requests.length === 1) return required;
        if (signature) return { ok: false, cause: new Error('Connection lost') };
        return ok;
      },
      {
        sign: async () => {
          signs++;
          return 'one-signature';
        },
      },
    ),
    content,
  );
  assert.deepEqual(requests, [undefined, 'one-signature', undefined]);
  assert.equal(signs, 1);
});

test('uncertain settlement stays recoverable instead of creating another payment', async () => {
  const coordinator = createPaywallPaymentCoordinator();
  const confirmationKey = 'viewer:post:section';
  let signs = 0;
  await assert.rejects(
    payment(async () => required, {
      onSettlementRequested: () => coordinator.markUnconfirmed(confirmationKey),
      sign: async () => {
        signs++;
        return 'one-signature';
      },
    }),
    PaywallPaymentPendingError,
  );
  assert.equal(coordinator.needsConfirmation(confirmationKey), true);
  await assert.rejects(
    payment(async () => required, {
      allowPayment: !coordinator.needsConfirmation(confirmationKey),
      sign: async () => {
        signs++;
        return 'unexpected-second-signature';
      },
    }),
    PaywallPaymentPendingError,
  );
  assert.equal(signs, 1);
  assert.equal(await payment(async () => ok, { allowPayment: false }), content);
  coordinator.confirmAccess(confirmationKey);
  assert.equal(coordinator.needsConfirmation(confirmationKey), false);
});

test('known verification failures and reverted transfers release the uncertainty guard for retry', async () => {
  for (const message of [
    'Payment verification failed: insufficient_balance',
    'Payment verification failed: authorization_expired',
    'Payment settlement failed: insufficient_balance',
    'Payment settlement failed: transaction_reverted',
    'Payment settlement failed: gas_policy_exceeded',
    'Payment settlement failed: gas_budget_exhausted',
    'Payment settlement failed: asset_disabled',
    'Payment settlement failed: deployment_mismatch',
  ]) {
    const coordinator = createPaywallPaymentCoordinator();
    const key = 'viewer:post:section';
    let requests = 0;
    await assert.rejects(
      payment(
        async (signature) => {
          requests++;
          return signature
            ? { ok: false, status: 403, data: { error: { message } } }
            : required;
        },
        {
          onSettlementRequested: () => coordinator.markUnconfirmed(key),
          onSettlementRejected: () => coordinator.confirmNotSettled(key),
        },
      ),
      PaywallPaymentRejectedError,
    );
    assert.equal(requests, 2);
    assert.equal(coordinator.needsConfirmation(key), false);
    assert.equal(
      await payment(async (signature) => (signature ? ok : required), {
        allowPayment: !coordinator.needsConfirmation(key),
      }),
      content,
    );
  }
});

test('generic forbidden, reused nonces and already-settled errors never permit another signature', async () => {
  for (const message of [
    'Forbidden',
    'Payment verification failed: purchase_already_settled',
    'Payment settlement failed: nonce_already_used',
    'Payment settlement failed: unknown',
  ]) {
    const coordinator = createPaywallPaymentCoordinator();
    const key = 'viewer:post:section';
    await assert.rejects(
      payment(
        async (signature) =>
          signature ? { ok: false, status: 403, data: { error: { message } } } : required,
        {
          onSettlementRequested: () => coordinator.markUnconfirmed(key),
          onSettlementRejected: () => coordinator.confirmNotSettled(key),
        },
      ),
      PaywallPaymentPendingError,
    );
    assert.equal(coordinator.needsConfirmation(key), true);
  }
});

test('settlement_pending keeps checkout in access-only recovery without a second signature', async () => {
  for (const { status, message } of [
    { status: 403, message: 'Payment settlement failed: settlement_pending' },
    { status: 503, message: 'payment_settlement_pending' },
  ]) {
    const coordinator = createPaywallPaymentCoordinator();
    const key = 'viewer:post:section';
    let signs = 0;
    let challenges = 0;
    let accessChecks = 0;
    const request = async (signature?: string) => {
      if (!signature) {
        challenges++;
        return required;
      }
      return {
        ok: false as const,
        status,
        data: {
          error: {
            code: 'settlement_pending',
            message,
            txHash: '0xsubmitted',
          },
        },
      };
    };
    const options = {
      sign: async () => {
        signs++;
        return 'one-signature';
      },
      checkAccess: async () => {
        accessChecks++;
        return { ok: false as const, status: 403 };
      },
      confirmation: { maxAttempts: 1, maxWaitMs: 0 },
      onSettlementRequested: () => coordinator.markUnconfirmed(key),
      onSettlementRejected: () => coordinator.confirmNotSettled(key),
    };
    await assert.rejects(payment(request, options), PaywallPaymentPendingError);
    await assert.rejects(
      payment(request, {
        ...options,
        allowPayment: !coordinator.needsConfirmation(key),
      }),
      PaywallPaymentPendingError,
    );
    assert.equal(challenges, 1);
    assert.equal(signs, 1);
    assert.equal(accessChecks, 2);
    assert.equal(coordinator.needsConfirmation(key), true);
  }
});

test('an application account change after signing prevents sending the signature', async () => {
  let current = true;
  const requests: (string | undefined)[] = [];
  await assert.rejects(
    payment(
      async (signature) => {
        requests.push(signature);
        return required;
      },
      {
        sign: async () => {
          current = false;
          return 'private-signature';
        },
        assertCurrent() {
          if (!current) throw new PaywallAccountChangedError('Account changed');
        },
      },
    ),
    PaywallAccountChangedError,
  );
  assert.deepEqual(requests, [undefined]);
});

test('an account change while settlement is pending never rechecks under the new account', async () => {
  let current = true;
  const requests: (string | undefined)[] = [];
  await assert.rejects(
    payment(
      async (signature) => {
        requests.push(signature);
        if (signature) {
          current = false;
          return { ok: false };
        }
        return required;
      },
      {
        assertCurrent() {
          if (!current) throw new PaywallAccountChangedError('Account changed');
        },
      },
    ),
    PaywallAccountChangedError,
  );
  assert.deepEqual(requests, [undefined, 'signed-payment']);
});

test('empty or mismatched 200 responses cannot unlock another section', () => {
  assert.throws(
    () => requirePaywallContent({ ...ok, data: undefined! }, target, 'invalid'),
    PaywallContentError,
  );
  assert.throws(
    () => requirePaywallContent(ok, { ...target, postId: 'other-post' }, 'invalid'),
    PaywallContentError,
  );
});

test('simultaneous cards share one operation and follow its live progress', async () => {
  const coordinator = createPaywallPaymentCoordinator();
  let calls = 0;
  let resolve!: (value: ProtectedPaywallContentResponse) => void;
  const statuses: string[][] = [[], []];
  const task = async (publish: (status: 'signing') => void) => {
    calls++;
    publish('signing');
    return new Promise<ProtectedPaywallContentResponse>((done) => (resolve = done));
  };
  const first = coordinator.run('viewer:post:section', task, (s) => statuses[0].push(s));
  await Promise.resolve();
  const second = coordinator.run('viewer:post:section', task, (s) => statuses[1].push(s));
  assert.equal(first, second);
  assert.equal(calls, 1);
  assert.deepEqual(statuses, [['signing'], ['signing']]);
  resolve(content);
  assert.deepEqual(await Promise.all([first, second]), [content, content]);
  assert.deepEqual(statuses, [
    ['signing', 'idle'],
    ['signing', 'idle'],
  ]);
});

test('an ordinary failure releases the operation lock for a user-initiated retry', async () => {
  const coordinator = createPaywallPaymentCoordinator();
  await assert.rejects(
    coordinator.run(
      'one',
      async () => Promise.reject(new Error('cancelled')),
      () => {},
    ),
    /cancelled/,
  );
  assert.equal(
    await coordinator.run(
      'one',
      async () => content,
      () => {},
    ),
    content,
  );
});

test('wallet cancellation is recognized across injected and nested connector errors', () => {
  assert.equal(isWalletRequestCancelled({ code: 4001 }), true);
  assert.equal(isWalletRequestCancelled({ cause: { code: 'ACTION_REJECTED' } }), true);
  assert.equal(isWalletRequestCancelled(new Error('User rejected request')), true);
  assert.equal(isWalletRequestCancelled(new Error('Insufficient funds')), false);
});

test('delayed access stays in settlement loading and unlocks automatically after repeated access-only reads', async () => {
  const requests: (string | undefined)[] = [];
  const statuses: string[] = [];
  let checks = 0,
    signs = 0,
    settled = false;
  let finish!: (value: typeof ok) => void;
  const waiting = new Promise<typeof ok>((resolve) => {
    finish = resolve;
  });
  const task = payment(
    async (signature) => {
      requests.push(signature);
      return signature ? { ok: false, status: 500 } : required;
    },
    {
      sign: async () => {
        signs++;
        return 'one-signature';
      },
      checkAccess: async () => (++checks === 1 ? required : waiting),
      confirmation: {
        maxAttempts: 3,
        maxWaitMs: 100,
        intervalMs: 1,
        now: () => 0,
        sleep: async () => {},
      },
      onStatus: (status) => statuses.push(status),
    },
  );
  void task.then(() => {
    settled = true;
  });
  await setImmediate();
  assert.equal(checks, 2);
  assert.equal(settled, false);
  assert.deepEqual(statuses, ['settle']);
  finish(ok);
  assert.equal(await task, content);
  assert.deepEqual(requests, [undefined, 'one-signature']);
  assert.equal(signs, 1);
});

test('automatic access confirmation has a finite attempt and wall-clock budget', async () => {
  for (const maxWaitMs of [100, 4]) {
    let checks = 0,
      now = 0,
      signs = 0;
    const sleeps: number[] = [];
    await assert.rejects(
      payment(async (signature) => (signature ? { ok: false, status: 500 } : required), {
        sign: async () => {
          signs++;
          return 'once';
        },
        checkAccess: async () => {
          checks++;
          return required;
        },
        confirmation: {
          maxAttempts: 3,
          maxWaitMs,
          intervalMs: 3,
          now: () => now,
          sleep: async (ms) => {
            sleeps.push(ms);
            now += ms;
          },
        },
      }),
      PaywallPaymentPendingError,
    );
    assert.equal(checks, maxWaitMs === 100 ? 3 : 2);
    assert.equal(signs, 1);
    assert.deepEqual(sleeps, maxWaitMs === 100 ? [3, 3] : [3, 1]);
  }
});

test('an unconfirmed prior purchase only checks access without creating a new challenge', async () => {
  let checks = 0;
  assert.equal(
    await payment(
      async () => {
        throw new Error('Fresh payment challenge must not be requested');
      },
      {
        allowPayment: false,
        checkAccess: async () => {
          checks++;
          return ok;
        },
        sign: async () => {
          throw new Error('Must not sign again');
        },
      },
    ),
    content,
  );
  assert.equal(checks, 1);
});

test('account changes interrupt confirmation before another access read', async () => {
  let current = true,
    checks = 0;
  await assert.rejects(
    payment(async (signature) => (signature ? { ok: false, status: 500 } : required), {
      checkAccess: async () => {
        checks++;
        return required;
      },
      assertCurrent: () => {
        if (!current) throw new PaywallAccountChangedError('Changed');
      },
      confirmation: {
        maxAttempts: 3,
        maxWaitMs: 100,
        intervalMs: 1,
        now: () => 0,
        sleep: async () => {
          current = false;
        },
      },
    }),
    PaywallAccountChangedError,
  );
  assert.equal(checks, 1);
});

test('a proven unavailable verifier releases the charge guard but unavailable settlement stays uncertain', async () => {
  for (const stage of ['verification', 'settlement']) {
    let rejected = 0,
      checks = 0;
    const task = payment(
      async (signature) =>
        signature
          ? {
              ok: false,
              status: 503,
              data: {
                error: { message: `Payment ${stage} failed: facilitator_unavailable` },
              },
            }
          : required,
      {
        onSettlementRejected: () => rejected++,
        checkAccess: async () => {
          checks++;
          return required;
        },
        confirmation: { maxAttempts: 1 },
      },
    );
    await assert.rejects(
      task,
      stage === 'verification' ? PaywallPaymentRejectedError : PaywallPaymentPendingError,
    );
    assert.equal(rejected, stage === 'verification' ? 1 : 0);
    assert.equal(checks, stage === 'verification' ? 0 : 1);
  }
});
