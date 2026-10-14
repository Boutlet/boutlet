import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import { createExternalWalletController } from '../web3/external-wallet-controller';

type ActivityWindow = {
  __boutletRecoveryActivity?: { isProtected: () => boolean };
};

function harness(target: ActivityWindow | null = {}) {
  const exports = {} as typeof import('./recovery-activity');
  const source = ts.transpileModule(
    readFileSync(new URL('./recovery-activity.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, { exports, ...(target ? { window: target } : {}) });
  return {
    acquire: exports.acquireRecoveryActivity,
    target,
    protected: () => target?.__boutletRecoveryActivity?.isProtected() ?? false,
  };
}

test('server rendering acquires a harmless idempotent lease without a window', () => {
  const app = harness(null);
  const release = app.acquire();
  release();
  release();
});

test('overlapping editor leases remain protected until both mounts release', () => {
  const app = harness();
  const check = () => true;
  const first = app.acquire(check);
  const second = app.acquire(check);
  assert.equal(app.protected(), true);
  first();
  first();
  assert.equal(app.protected(), true);
  second();
  assert.equal(app.protected(), false);
  assert.equal(app.target?.__boutletRecoveryActivity, undefined);
});

test('operation state is read synchronously without a React render or effect', () => {
  const app = harness();
  const pending = new Set<symbol>();
  const release = app.acquire(() => pending.size > 0);
  assert.equal(app.protected(), false);
  const token = Symbol('signing');
  pending.add(token);
  assert.equal(app.protected(), true);
  pending.delete(token);
  assert.equal(app.protected(), false);
  release();
});

test('pre-existing protection composes with leases and is restored after unmount', () => {
  let active = true;
  const previous = { isProtected: () => active };
  const app = harness({ __boutletRecoveryActivity: previous });
  const release = app.acquire(() => false);
  assert.equal(app.protected(), true);
  active = false;
  assert.equal(app.protected(), false);
  release();
  assert.equal(app.target?.__boutletRecoveryActivity, previous);
});

test('an unknown activity state prevents automatic refresh', () => {
  const app = harness();
  const release = app.acquire(() => {
    throw new Error('Provider temporarily unavailable');
  });
  assert.equal(app.protected(), true);
  release();
  assert.equal(app.protected(), false);
});

test('cleanup does not overwrite a newer installed protection getter', () => {
  const target: ActivityWindow = {};
  const app = harness(target);
  const release = app.acquire();
  const newer = { isProtected: () => true };
  target.__boutletRecoveryActivity = newer;
  release();
  assert.equal(target.__boutletRecoveryActivity, newer);
});

test('wallet connection stays protected after dismissing a published proposal', async () => {
  let reject!: (error: Error) => void;
  const app = harness();
  const controller = createExternalWalletController<string, string>({
    current: () => null,
    connect: () => new Promise((_resolve, fail) => (reject = fail)),
    disconnect: async () => {},
  });
  const release = app.acquire(() => {
    const state = controller.getSnapshot();
    return state.open || state.busy;
  });
  assert.equal(app.protected(), false);
  const request = controller.ensureConnection().catch(() => {});
  assert.equal(app.protected(), true);
  const connecting = controller.choose('metamask');
  controller.cancel();
  await request;
  assert.equal(app.protected(), true);
  reject(new Error('Rejected in wallet'));
  await connecting;
  assert.equal(app.protected(), false);
  release();
});
