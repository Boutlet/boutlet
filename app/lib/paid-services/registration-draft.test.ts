import assert from 'node:assert/strict';
import test from 'node:test';

import { ServiceApiError } from './client';
import {
  RegistrationDraftController,
  type RegistrationDraftData,
  type ServiceRegistrationDraft,
} from './registration-draft';

const fields = {
  product: {
    title: '',
    description: '',
    prices: [],
    wallet: '',
    visibility: 'PUBLIC',
    embed: 'OWNER_ONLY',
    trialUser: 0,
    trialDaily: 0,
  },
  sourceLocale: 'ko',
  thumbnail: null,
  provider: { origin: '', execute: '', status: '', audience: '' },
  schema: '{}',
  base: {},
  advanced: false,
  advancedText: '',
  step: 0,
} satisfies RegistrationDraftData;

const named = (title: string) => ({ ...fields, product: { ...fields.product, title } });
const response = (revision: number, data: RegistrationDraftData | null) => ({
  revision,
  data,
  updatedAt: null,
});
const remove = async (revision: number) => response(revision + 1, null);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('registration autosave debounces incomplete input and skips an untouched form', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes: string[] = [];
  const controller = new RegistrationDraftController(fields, undefined, {
    async save(revision, data) {
      writes.push(data.product.title);
      return response(revision + 1, data);
    },
    remove,
  });
  controller.activate();
  t.after(controller.deactivate);
  t.mock.timers.tick(650);
  assert.deepEqual(writes, []);
  controller.update(named('주'));
  t.mock.timers.tick(350);
  controller.update(named('주간'));
  t.mock.timers.tick(350);
  assert.deepEqual(writes, []);
  t.mock.timers.tick(300);
  await controller.flush();
  assert.deepEqual(writes, ['주간']);
  assert.deepEqual(controller.getSnapshot(), {
    status: 'saved',
    dirty: false,
    hasDraft: true,
  });
});

test('a flush drains edits queued during a previous write using the newer revision', async (t) => {
  const inFlight = deferred<ServiceRegistrationDraft>();
  const writes: [number, string][] = [];
  const controller = new RegistrationDraftController(fields, undefined, {
    async save(revision, data) {
      writes.push([revision, data.product.title]);
      return revision === 0 ? inFlight.promise : response(revision + 1, data);
    },
    remove,
  });
  controller.activate();
  t.after(controller.deactivate);
  const first = named('주간');
  controller.update(first);
  const firstFlush = controller.flush();
  controller.update(named('주간 리포트'));
  const secondFlush = controller.flush();
  assert.deepEqual(writes, [[0, '주간']]);
  inFlight.resolve(response(1, first));
  assert.deepEqual(await Promise.all([firstFlush, secondFlush]), [2, 2]);
  assert.deepEqual(writes, [
    [0, '주간'],
    [1, '주간 리포트'],
  ]);
});

test('a lost response retries the identical write before sending newer changes', async (t) => {
  const writes: [number, string][] = [];
  const controller = new RegistrationDraftController(fields, undefined, {
    async save(revision, data) {
      writes.push([revision, data.product.title]);
      if (writes.length === 1) throw new TypeError('Network error');
      return response(revision + 1, data);
    },
    remove,
  });
  controller.activate();
  t.after(controller.deactivate);
  controller.update(named('before'));
  await assert.rejects(controller.flush(), /Network error/);
  controller.update(named('after'));
  assert.equal(await controller.flush(), 2);
  assert.deepEqual(writes, [
    [0, 'before'],
    [0, 'before'],
    [1, 'after'],
  ]);
});

test('deletion waits for a dispatched save and discards queued changes', async (t) => {
  const initial = named('original');
  const inFlight = deferred<ServiceRegistrationDraft>();
  const writes: number[] = [];
  const deletes: number[] = [];
  const controller = new RegistrationDraftController(initial, response(4, initial), {
    async save(revision) {
      writes.push(revision);
      return inFlight.promise;
    },
    async remove(revision) {
      deletes.push(revision);
      return remove(revision);
    },
  });
  controller.activate();
  t.after(controller.deactivate);
  assert.equal(controller.getSnapshot().status, 'saved');
  const edited = named('edited');
  controller.update(edited);
  const saved = controller.flush();
  controller.update(named('queued'));
  const discarded = controller.discard();
  assert.deepEqual(deletes, []);
  inFlight.resolve(response(5, edited));
  await Promise.all([saved, discarded]);
  assert.deepEqual(writes, [4]);
  assert.deepEqual(deletes, [5]);
  assert.deepEqual(controller.getSnapshot(), {
    status: 'idle',
    dirty: false,
    hasDraft: false,
  });
});

test('a stale revision stops automatic writes and keeps the current form dirty', async (t) => {
  const initial = named('original');
  let writes = 0;
  const controller = new RegistrationDraftController(initial, response(1, initial), {
    async save() {
      writes += 1;
      throw new ServiceApiError(409, 'SERVICE_DRAFT_CONFLICT', null);
    },
    remove,
  });
  controller.activate();
  t.after(controller.deactivate);
  controller.update(named('local'));
  await assert.rejects(controller.flush(), /SERVICE_DRAFT_CONFLICT/);
  controller.update(named('updated'));
  await assert.rejects(controller.flush(), /SERVICE_DRAFT_CONFLICT/);
  assert.equal(writes, 1);
  assert.deepEqual(controller.getSnapshot(), {
    status: 'conflict',
    dirty: true,
    hasDraft: true,
  });
});
