import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createUserActivityReporter, recordUserActivity } from './user-activity';

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
function deferred() {
  let resolve!: (value: boolean) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<boolean>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
function fixture() {
  let time = 1_000_000;
  let visible = true;
  const calls: {
    viewerId: string;
    signal: AbortSignal;
    task: ReturnType<typeof deferred>;
  }[] = [];
  const reporter = createUserActivityReporter({
    now: () => time,
    isVisible: () => visible,
    send: (viewerId, signal) => {
      const task = deferred();
      calls.push({ viewerId, signal, task });
      return task.promise;
    },
  });
  return {
    reporter,
    calls,
    advance: (delta: number) => {
      time += delta;
    },
    visible: (next: boolean) => {
      visible = next;
    },
  };
}

test('posts no route, user ID body or client clock and sends a viewer consistency header with its cookie session', async () => {
  const requests: [RequestInfo | URL, RequestInit | undefined][] = [];
  const controller = new AbortController();
  await recordUserActivity('viewer', controller.signal, (async (url, init) => {
    requests.push([url, init]);
    return new Response(
      JSON.stringify({ recorded: true, lastSeenAt: '2026-10-30T00:00:00Z' }),
    );
  }) as typeof fetch);
  assert.equal(requests.length, 1);
  const [url, init] = requests[0];
  assert.equal(url, '/api/users/me/activity');
  assert.equal(init?.method, 'POST');
  assert.equal(init?.credentials, 'same-origin');
  assert.equal(init?.cache, 'no-store');
  assert.equal(init?.body, '{}');
  assert.equal(new Headers(init?.headers).get('X-Boutlet-Activity-Viewer'), 'viewer');
  assert.equal(init?.signal?.aborted, false);
  assert.notEqual(init?.signal, controller.signal);
});

test('anonymous and hidden browser events never start activity requests', async () => {
  const h = fixture();
  h.reporter.report();
  h.reporter.setViewer('A');
  h.visible(false);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 0);
  h.visible(true);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 1);
  h.reporter.dispose();
});

test('an active request and the one-minute client throttle deduplicate navigation and foreground bursts', async () => {
  const h = fixture();
  h.reporter.setViewer('A');
  h.reporter.report();
  h.reporter.report();
  await flush();
  h.advance(60_000);
  h.reporter.report();
  assert.equal(h.calls.length, 1);
  h.calls[0].task.resolve(true);
  await flush();
  h.advance(60_000);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 2);
  h.calls[1].task.resolve(true);
  await flush();
  h.advance(59_999);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 2);
  h.advance(1);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 3);
  h.reporter.dispose();
});

test('switching accounts aborts the previous request and a late old completion cannot release the new in-flight request', async () => {
  const h = fixture();
  h.reporter.setViewer('A');
  h.reporter.report();
  await flush();
  h.reporter.setViewer('B');
  assert.equal(h.calls[0].signal.aborted, true);
  h.reporter.report();
  await flush();
  assert.deepEqual(
    h.calls.map((call) => call.viewerId),
    ['A', 'B'],
  );
  h.calls[0].task.resolve(true);
  await flush();
  h.advance(60_000);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 2);
  h.calls[1].task.resolve(true);
  await flush();
  h.advance(60_000);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.at(-1)?.viewerId, 'B');
  assert.equal(h.calls.length, 3);
  h.reporter.dispose();
});

test('logout cancels queued work before sending and resets throttling for a later sign-in', async () => {
  const h = fixture();
  h.reporter.setViewer('A');
  h.reporter.report();
  h.reporter.setViewer(null);
  await flush();
  assert.equal(h.calls.length, 0);
  h.reporter.setViewer('A');
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 1);
  h.reporter.dispose();
  assert.equal(h.calls[0].signal.aborted, true);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 1);
});

test('network failures remain silent and only a later qualifying event retries after the throttle', async () => {
  const h = fixture();
  h.reporter.setViewer('A');
  h.reporter.report();
  await flush();
  h.calls[0].task.reject(new Error('offline'));
  await flush();
  h.advance(9_999);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 1);
  h.advance(1);
  h.reporter.report();
  await flush();
  assert.equal(h.calls.length, 2);
  h.reporter.dispose();
});

test('unauthenticated or disabled HTTP responses never throw into the application', async () => {
  for (const status of [401, 403, 409, 503]) {
    assert.equal(
      await recordUserActivity(
        'viewer',
        new AbortController().signal,
        (async () => new Response(null, { status })) as typeof fetch,
      ),
      false,
    );
  }
});

test('a successful duplicate is throttled while ignored or malformed responses retry on a later event', async () => {
  for (const data of [
    { recorded: true, lastSeenAt: '2026-10-30T00:00:00Z' },
    { recorded: false, lastSeenAt: '2026-10-30T00:00:00Z' },
  ]) {
    assert.equal(
      await recordUserActivity('A', new AbortController().signal, (async () =>
        Response.json(data)) as typeof fetch),
      true,
    );
  }
  for (const data of [
    { recorded: false, lastSeenAt: null },
    { recorded: true, lastSeenAt: 'invalid' },
    {},
  ]) {
    assert.equal(
      await recordUserActivity('A', new AbortController().signal, (async () =>
        Response.json(data)) as typeof fetch),
      false,
    );
  }
});

test('account cancellation reaches the bounded request signal even while a fetch is pending', async () => {
  const controller = new AbortController();
  let requestedSignal: AbortSignal | undefined;
  const request = recordUserActivity('A', controller.signal, (async (_url, init) => {
    requestedSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) =>
      requestedSignal!.addEventListener('abort', () => reject(new Error('aborted')), {
        once: true,
      }),
    );
  }) as typeof fetch);
  controller.abort();
  assert.equal(requestedSignal?.aborted, true);
  assert.equal(await request, false);
});
