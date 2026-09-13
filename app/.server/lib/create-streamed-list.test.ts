import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { createStreamedList, ListQueryTimeoutError } from './create-streamed-list';

describe('streamed list promise', () => {
  it('keeps an early rejection observable when a sibling loader is still pending', async () => {
    const original = new Error('database unavailable');
    const reports: unknown[] = [];
    const pending = createStreamedList({
      signal: new AbortController().signal,
      load: async () => {
        throw original;
      },
      reportError: (error) => {
        reports.push(error);
      },
    });
    // No consumer until the next event-loop turn; an unobserved rejection would fail this test.
    await delay(10);
    await assert.rejects(pending, (error) => error === original);
    assert.deepEqual(reports, [original]);
  });

  it('does not block rejection on diagnostics persistence or replace the original error', async () => {
    const original = new Error('query failure');
    const pending = createStreamedList({
      signal: new AbortController().signal,
      load: async () => {
        throw original;
      },
      reportError: () => new Promise(() => undefined),
    });
    assert.equal(
      await Promise.race([pending.catch((error) => error), delay(50, 'blocked')]),
      original,
    );
  });

  it('bounds a hung query and observes its late rejection', async () => {
    let rejectQuery: (error: Error) => void;
    let workSignal: AbortSignal;
    const reports: unknown[] = [];
    const pending = createStreamedList({
      signal: new AbortController().signal,
      timeoutMs: 5,
      load: (signal) => {
        workSignal = signal;
        return new Promise((_resolve, reject) => {
          rejectQuery = reject;
        });
      },
      reportError: (error) => {
        reports.push(error);
      },
    });
    await assert.rejects(pending, ListQueryTimeoutError);
    assert.equal(workSignal.aborted, true);
    rejectQuery(new Error('late database failure'));
    await delay(5);
    assert.equal(reports.length, 1);
    assert.ok(reports[0] instanceof ListQueryTimeoutError);
  });

  it('cancels a navigated-away request without reporting an application error', async () => {
    const controller = new AbortController();
    const reports: unknown[] = [];
    const pending = createStreamedList({
      signal: controller.signal,
      load: () => new Promise(() => undefined),
      reportError: (error) => {
        reports.push(error);
      },
    });
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
    assert.deepEqual(reports, []);
  });

  it('does not start a query for an already aborted request', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      createStreamedList({
        signal: controller.signal,
        load: async () => assert.fail('query should not run'),
        reportError: () => assert.fail('abort should not be reported'),
      }),
      { name: 'AbortError' },
    );
  });

  it('isolates concurrent requests and releases their abort listeners after success', async () => {
    const first = new AbortController();
    const second = new AbortController();
    const load = (signal: AbortSignal, viewer: string) =>
      createStreamedList({
        signal,
        load: async () => ({ viewer, items: [] }),
        reportError: () => assert.fail('unexpected error'),
      });
    assert.deepEqual(
      await Promise.all([load(first.signal, 'alice'), load(second.signal, 'bob')]),
      [
        { viewer: 'alice', items: [] },
        { viewer: 'bob', items: [] },
      ],
    );
    for (const signal of [first.signal, second.signal]) {
      assert.equal(getEventListeners(signal, 'abort').length, 0);
    }
  });
});
