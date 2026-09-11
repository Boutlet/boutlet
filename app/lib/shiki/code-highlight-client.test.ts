/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type CodeHighlightBrokerOptions,
  type CodeHighlightWorkerPort,
  type CodeHighlightWorkerRequest,
  createCodeHighlightBroker,
} from './code-highlight-broker';
import { requestCodeHighlight } from './code-highlight-client';

class FakeWorker implements CodeHighlightWorkerPort {
  sent: CodeHighlightWorkerRequest[] = [];
  terminated = false;
  messageListeners = new Set<(message: unknown) => void>();
  oldMessageListeners: Array<(message: unknown) => void> = [];
  failureListeners = new Set<() => void>();

  postMessage(message: CodeHighlightWorkerRequest) {
    this.sent.push(message);
  }

  onMessage(listener: (message: unknown) => void) {
    this.messageListeners.add(listener);
    this.oldMessageListeners.push(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onFailure(listener: () => void) {
    this.failureListeners.add(listener);
    return () => {
      this.failureListeners.delete(listener);
    };
  }

  terminate() {
    this.terminated = true;
  }

  complete(html: string | null) {
    const message = { type: 'highlighted', id: this.sent.at(-1)!.id, html };
    for (const listener of this.messageListeners) listener(message);
  }

  fail() {
    for (const listener of this.failureListeners) listener();
  }
}

function harness(options: Partial<CodeHighlightBrokerOptions> = {}) {
  const workers: FakeWorker[] = [];
  const microtasks: Array<() => void> = [];
  const deadlines = new Set<() => void>();
  const broker = createCodeHighlightBroker({
    createWorker: () => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    },
    defer: (callback) => {
      microtasks.push(callback);
    },
    deadline: (callback) => {
      deadlines.add(callback);
      return () => {
        deadlines.delete(callback);
      };
    },
    ...options,
  });
  const flush = () => {
    while (microtasks.length) microtasks.shift()!();
  };
  const request = (key: string) =>
    broker.request({ key, code: `code:${key}`, language: 'typescript' });
  return { broker, workers, deadlines, flush, request };
}

describe('code highlight worker broker', () => {
  it('creates no worker for a request canceled before its scheduled turn', async () => {
    const test = harness();
    const request = test.request('stale');
    assert.equal(test.workers.length, 0);
    request.cancel();
    test.flush();
    assert.equal(await request.promise, null);
    assert.equal(test.workers.length, 0);
  });

  it('deduplicates jobs while cancellation affects only its own subscriber', async () => {
    const test = harness();
    const first = test.request('same');
    const second = test.request('same');
    test.flush();
    assert.equal(test.workers.length, 1);
    assert.equal(test.workers[0].sent.length, 1);
    first.cancel();
    assert.equal(await first.promise, null);
    assert.equal(test.workers[0].terminated, false);
    test.workers[0].complete('<pre>shared</pre>');
    assert.equal(await second.promise, '<pre>shared</pre>');
    assert.equal(test.deadlines.size, 0);
    const cached = test.request('same');
    test.flush();
    assert.equal(await cached.promise, '<pre>shared</pre>');
    assert.equal(test.workers[0].sent.length, 1);
  });

  it('bounds the queue, runs jobs sequentially, and removes canceled waiting work', async () => {
    const test = harness({ maxQueuedTasks: 2 });
    const first = test.request('first');
    const canceled = test.request('waiting');
    const rejected = test.request('over-capacity');
    canceled.cancel();
    const last = test.request('last');
    test.flush();
    assert.equal(await canceled.promise, null);
    assert.equal(await rejected.promise, null);
    assert.deepEqual(
      test.workers[0].sent.map(({ code }) => code),
      ['code:first'],
    );
    test.workers[0].complete('first-html');
    test.flush();
    assert.deepEqual(
      test.workers[0].sent.map(({ code }) => code),
      ['code:first', 'code:last'],
    );
    test.workers[0].complete('last-html');
    assert.equal(await first.promise, 'first-html');
    assert.equal(await last.promise, 'last-html');
    assert.equal(test.workers.length, 1);
  });

  it('terminates abandoned running work and ignores messages from its old worker', async () => {
    const test = harness();
    const old = test.request('old');
    const next = test.request('next');
    test.flush();
    const oldWorker = test.workers[0];
    const oldDeadline = [...test.deadlines][0];
    old.cancel();
    test.flush();
    assert.equal(await old.promise, null);
    assert.equal(oldWorker.terminated, true);
    assert.equal(oldWorker.messageListeners.size, 0);
    assert.equal(test.workers.length, 2);
    let nextSettled = false;
    void next.promise.then(() => {
      nextSettled = true;
    });
    oldWorker.oldMessageListeners[0]({
      type: 'highlighted',
      id: oldWorker.sent[0].id,
      html: 'stale-html',
    });
    oldDeadline();
    await Promise.resolve();
    assert.equal(nextSettled, false);
    assert.equal(test.workers[1].terminated, false);
    test.workers[1].complete('next-html');
    assert.equal(await next.promise, 'next-html');
  });

  it('times out stuck work once and recovers queued work with a fresh worker', async () => {
    const test = harness();
    const stuck = test.request('stuck');
    const next = test.request('healthy');
    test.flush();
    [...test.deadlines][0]();
    test.flush();
    assert.equal(await stuck.promise, null);
    assert.equal(test.workers[0].terminated, true);
    assert.equal(test.workers.length, 2);
    assert.equal(test.workers[1].sent[0].code, 'code:healthy');
    test.workers[1].complete('healthy-html');
    assert.equal(await next.promise, 'healthy-html');
    const repeated = test.request('stuck');
    test.flush();
    assert.equal(await repeated.promise, null);
    assert.equal(test.workers.length, 2);
  });

  it('falls back for unsupported/blocked workers without repeated construction', async () => {
    for (const mode of ['unsupported', 'blocked']) {
      let attempts = 0;
      const test = harness({
        createWorker: () => {
          attempts += 1;
          if (mode === 'blocked') throw new Error('blocked');
          return null;
        },
      });
      const first = test.request('first');
      const queued = test.request('queued');
      test.flush();
      assert.equal(await first.promise, null);
      assert.equal(await queued.promise, null);
      const later = test.request('later');
      test.flush();
      assert.equal(await later.promise, null);
      assert.equal(attempts, 1);
    }
  });

  it('drains pending jobs on a worker failure or incompatible message without a retry loop', async () => {
    for (const mode of ['error', 'invalid-message']) {
      const test = harness();
      const first = test.request('first');
      const second = test.request('second');
      test.flush();
      if (mode === 'error') test.workers[0].fail();
      else
        for (const listener of test.workers[0].messageListeners)
          listener({ type: 'wrong-protocol' });
      assert.equal(await first.promise, null);
      assert.equal(await second.promise, null);
      const later = test.request('later');
      test.flush();
      assert.equal(await later.promise, null);
      assert.equal(test.workers.length, 1);
      assert.equal(test.workers[0].terminated, true);
      assert.equal(test.deadlines.size, 0);
    }
  });

  it('caches null results while keeping the worker available for other jobs', async () => {
    const test = harness();
    const unsupported = test.request('unsupported');
    const supported = test.request('supported');
    test.flush();
    test.workers[0].complete(null);
    test.flush();
    test.workers[0].complete('html');
    assert.equal(await unsupported.promise, null);
    assert.equal(await supported.promise, 'html');
    const repeated = test.request('unsupported');
    test.flush();
    assert.equal(await repeated.promise, null);
    assert.equal(test.workers[0].sent.length, 2);
    assert.equal(test.workers[0].terminated, false);
  });

  it('evicts the least recently used result after the entry limit', async () => {
    const test = harness({ maxCacheEntries: 2 });
    const complete = async (key: string) => {
      const request = test.request(key);
      test.flush();
      test.workers[0].complete(`html:${key}`);
      assert.equal(await request.promise, `html:${key}`);
    };
    await complete('a');
    await complete('b');
    const touchA = test.request('a');
    test.flush();
    assert.equal(await touchA.promise, 'html:a');
    await complete('c');
    const stillCached = test.request('a');
    test.flush();
    assert.equal(await stillCached.promise, 'html:a');
    assert.equal(test.workers[0].sent.length, 3);
    await complete('b');
    assert.equal(test.workers[0].sent.length, 4);
  });

  it('bounds cached characters and does not retain oversized results', async () => {
    const test = harness({ maxCacheEntries: 10, maxCacheCharacters: 6 });
    for (const key of ['a', 'b', 'a', 'huge', 'huge']) {
      const request = test.request(key);
      test.flush();
      test.workers[0].complete(key === 'huge' ? 'too-large-to-cache' : 'html');
      await request.promise;
    }
    assert.deepEqual(
      test.workers[0].sent.map(({ code }) => code),
      ['code:a', 'code:b', 'code:a', 'code:huge', 'code:huge'],
    );
  });

  it('allows canceling a cached reply and releases pending work on disposal', async () => {
    const test = harness();
    const first = test.request('cached');
    test.flush();
    test.workers[0].complete('html');
    await first.promise;
    const cached = test.request('cached');
    cached.cancel();
    test.flush();
    assert.equal(await cached.promise, null);
    const running = test.request('running');
    const waiting = test.request('waiting');
    test.flush();
    test.broker.dispose();
    assert.equal(await running.promise, null);
    assert.equal(await waiting.promise, null);
    assert.equal(test.workers[0].terminated, true);
    assert.equal(test.deadlines.size, 0);
  });
});

describe('code highlight client without a browser', () => {
  it('returns plain-code fallback for unsupported languages and a missing Worker global', async () => {
    assert.equal(
      await requestCodeHighlight('plain content', 'not-a-language').promise,
      null,
    );
    assert.equal(await requestCodeHighlight('const value = 1', 'ts').promise, null);
  });
});
