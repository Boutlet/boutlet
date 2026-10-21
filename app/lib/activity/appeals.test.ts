import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ActivityAppealError, submitActivityAppeal } from './appeals';

const input = {
  submissionId: 'submission',
  decisionId: 'decision',
  reason: '  제 근거를 다시 확인해 주세요.  ',
};
const receipt = { id: 'appeal', status: 'OPEN', createdAt: '2026-10-21T01:00:00.000Z' };

test('submits only the selected decision and trimmed reason with private authenticated transport', async (t) => {
  const requests: Array<{ url: string; init: RequestInit }> = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url: String(url), init: init! });
    return Response.json({ ...receipt, privateMetadata: 'never-returned' });
  });
  assert.deepEqual(await submitActivityAppeal(input), receipt);
  assert.equal(requests[0].url, '/api/signals/appeals');
  assert.equal(requests[0].init.method, 'POST');
  assert.equal(requests[0].init.credentials, 'include');
  assert.equal(requests[0].init.cache, 'no-store');
  assert.deepEqual(JSON.parse(String(requests[0].init.body)), {
    ...input,
    reason: input.reason.trim(),
  });
  assert.equal(requests[0].init.signal?.aborted, false);
});

test('rejects blank, too long or invalid identifiers before sending a request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(receipt));
  for (const bad of [
    { reason: ' ' },
    { reason: 'a'.repeat(2001) },
    { submissionId: 'other/path' },
    { decisionId: '' },
  ]) {
    await assert.rejects(
      submitActivityAppeal({ ...input, ...bad }),
      (error: unknown) =>
        error instanceof ActivityAppealError && error.code === 'signal-appeal-invalid',
    );
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('maps authoritative stale, expired and duplicate errors without leaking server details', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}, { status: 409 }),
  );
  for (const [status, code, expected] of [
    [401, 'anything', 'unauthorized'],
    [404, 'signal-appeal-unavailable', 'signal-appeal-unavailable'],
    [409, 'signal-appeal-result-changed', 'signal-appeal-result-changed'],
    [409, 'signal-appeal-closed', 'signal-appeal-closed'],
    [409, 'signal-appeal-already-submitted', 'signal-appeal-already-submitted'],
    [500, 'private SQL statement', 'signal-appeal-failed'],
  ] as const) {
    fetch.mock.mockImplementation(async () =>
      Response.json({ error: { message: code } }, { status }),
    );
    await assert.rejects(
      submitActivityAppeal(input),
      (error: unknown) =>
        error instanceof ActivityAppealError &&
        error.code === expected &&
        error.status === status,
    );
  }
});

test('validates receipts and keeps uncertain retries on the same decision', async (t) => {
  const bodies: string[] = [];
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    bodies.push(String(init?.body));
    if (bodies.length === 1) throw new TypeError('offline');
    return Response.json(receipt);
  });
  await assert.rejects(submitActivityAppeal(input), ActivityAppealError);
  assert.deepEqual(await submitActivityAppeal(input), receipt);
  assert.equal(bodies[0], bodies[1]);
  for (const bad of [
    { ...receipt, status: 'UNKNOWN' },
    { ...receipt, id: '' },
    { ...receipt, createdAt: 'bad' },
    null,
  ]) {
    fetch.mock.mockImplementation(async () => Response.json(bad));
    await assert.rejects(submitActivityAppeal(input), ActivityAppealError);
  }
});

test('cancellation suppresses stale account responses before and after transport', async (t) => {
  const controller = new AbortController();
  controller.abort();
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(receipt));
  await assert.rejects(submitActivityAppeal(input, controller.signal), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 0);
  const inFlight = new AbortController();
  fetch.mock.mockImplementation(async () => {
    inFlight.abort();
    return Response.json(receipt);
  });
  await assert.rejects(submitActivityAppeal(input, inFlight.signal), {
    name: 'AbortError',
  });
});
