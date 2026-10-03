import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createXPostWidget,
  loadXWidgets,
  X_WIDGETS_SCRIPT_URL,
  type XWidgetOptions,
  type XWidgets,
} from './x-widgets-loader';

class Script extends EventTarget {
  src = '';
  async = false;
  charset = '';
  removed = false;
  remove() {
    this.removed = true;
  }
}
function browserFixture(existing?: Script) {
  const scripts: Script[] = existing ? [existing] : [];
  const browser = {
    document: {
      querySelector: () => scripts.find((script) => !script.removed) ?? null,
      createElement: () => new Script(),
      head: { appendChild: (script: Script) => scripts.push(script) },
    },
    twttr: undefined as
      | {
          widgets?: XWidgets;
          ready?: (callback: (sdk: { widgets: XWidgets }) => void) => void;
        }
      | undefined,
  };
  return { browser, win: browser as unknown as Window, scripts };
}
const options: XWidgetOptions = {
  theme: 'dark',
  lang: 'ko',
  conversation: 'none',
  dnt: true,
  align: 'center',
};
const target = {} as HTMLElement;
const element = {} as HTMLElement;
const api: XWidgets = { createTweet: async () => element };

test('concurrent widgets share one official async script and one ready promise', async () => {
  const fixture = browserFixture();
  const first = loadXWidgets(fixture.win);
  const second = loadXWidgets(fixture.win);
  assert.equal(first, second);
  assert.equal(fixture.scripts.length, 1);
  assert.equal(fixture.scripts[0].src, X_WIDGETS_SCRIPT_URL);
  assert.equal(fixture.scripts[0].async, true);
  fixture.browser.twttr = { widgets: api };
  fixture.scripts[0].dispatchEvent(new Event('load'));
  assert.equal(await first, api);
  assert.equal(await loadXWidgets(fixture.win), api);
});
test('reuses an existing legacy official script and awaits queued SDK readiness', async () => {
  const script = new Script();
  script.src = 'https://platform.twitter.com/widgets.js';
  const fixture = browserFixture(script);
  let notify: (sdk: { widgets: XWidgets }) => void;
  fixture.browser.twttr = {
    ready: (callback) => {
      notify = callback;
    },
  };
  const promise = loadXWidgets(fixture.win);
  assert.equal(fixture.scripts.length, 1);
  notify!({ widgets: api });
  assert.equal(await promise, api);
  assert.equal(script.removed, false);
});
test('failed or blocked SDK loads can retry without leaving a rejected shared promise', async () => {
  const fixture = browserFixture();
  const first = loadXWidgets(fixture.win);
  fixture.scripts[0].dispatchEvent(new Event('error'));
  await assert.rejects(first, /could not be loaded/);
  assert.equal(fixture.scripts[0].removed, true);
  const retry = loadXWidgets(fixture.win);
  fixture.browser.twttr = { widgets: api };
  fixture.scripts[1].dispatchEvent(new Event('load'));
  assert.equal(await retry, api);
});
test('an existing script with no ready event times out and stays available to its owner', async () => {
  const fixture = browserFixture(new Script());
  await assert.rejects(loadXWidgets(fixture.win, 5), /could not be loaded/);
  assert.equal(fixture.scripts[0].removed, false);
});
test('factory receives validated string ID and official options', async () => {
  let passed: unknown[];
  const widgets: XWidgets = {
    createTweet: async (...args) => {
      passed = args;
      return element;
    },
  };
  assert.equal(
    await createXPostWidget(
      widgets,
      '1843208300298123456',
      target,
      options,
      new AbortController().signal,
    ),
    element,
  );
  assert.deepEqual(passed!, ['1843208300298123456', target, options]);
  await assert.rejects(
    createXPostWidget(
      widgets,
      '20/unsafe',
      target,
      options,
      new AbortController().signal,
    ),
    /Invalid/,
  );
});
test('unavailable posts, provider failures and hanging renders resolve to fallback conditions', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(
    createXPostWidget(
      { createTweet: async () => undefined },
      '20',
      target,
      options,
      signal,
    ),
    /unavailable/,
  );
  await assert.rejects(
    createXPostWidget(
      {
        createTweet: async () => {
          throw new Error('provider failure');
        },
      },
      '20',
      target,
      options,
      signal,
    ),
    /provider failure/,
  );
  await assert.rejects(
    createXPostWidget(
      { createTweet: () => new Promise(() => {}) },
      '20',
      target,
      options,
      signal,
      5,
    ),
    /timed out/,
  );
});
test('cancels pending widget generation and ignores its late result', async () => {
  const controller = new AbortController();
  let complete: (element: HTMLElement) => void;
  const widgets: XWidgets = {
    createTweet: () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  };
  const pending = createXPostWidget(widgets, '20', target, options, controller.signal);
  controller.abort();
  await assert.rejects(pending, (error: Error) => error.name === 'AbortError');
  complete!(element);
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(
    createXPostWidget(api, '20', target, options, aborted.signal),
    (error: Error) => error.name === 'AbortError',
  );
});

test('returning to a previous post uses a fresh widget generation after cancellations', async () => {
  const controllers = [
    new AbortController(),
    new AbortController(),
    new AbortController(),
  ];
  const targets = [{}, {}, {}] as HTMLElement[];
  const completions: Array<(element: HTMLElement) => void> = [];
  const widgets: XWidgets = {
    createTweet: (_id, container) =>
      new Promise((resolve) => {
        assert.equal(container, targets[completions.length]);
        completions.push(resolve);
      }),
  };
  const firstA = createXPostWidget(
    widgets,
    '20',
    targets[0],
    options,
    controllers[0].signal,
  );
  controllers[0].abort();
  await assert.rejects(firstA, (error: Error) => error.name === 'AbortError');
  const postB = createXPostWidget(
    widgets,
    '21',
    targets[1],
    options,
    controllers[1].signal,
  );
  controllers[1].abort();
  await assert.rejects(postB, (error: Error) => error.name === 'AbortError');
  const newA = createXPostWidget(
    widgets,
    '20',
    targets[2],
    options,
    controllers[2].signal,
  );
  completions[0](targets[0]);
  completions[1](targets[1]);
  completions[2](targets[2]);
  assert.equal(await newA, targets[2]);
});

test('at most three native widget generations run while queued cancellation never calls the provider', async () => {
  const completions: Array<(value: HTMLElement) => void> = [];
  const started: string[] = [];
  const widgets: XWidgets = {
    createTweet: (id) =>
      new Promise((resolve) => {
        started.push(id);
        completions.push(resolve);
      }),
  };
  const controllers = Array.from({ length: 5 }, () => new AbortController());
  const promises = controllers.map((controller, index) =>
    createXPostWidget(widgets, String(index + 20), target, options, controller.signal),
  );
  assert.deepEqual(started, ['20', '21', '22']);
  controllers[3].abort();
  await assert.rejects(promises[3], (error: Error) => error.name === 'AbortError');
  controllers[0].abort();
  await assert.rejects(promises[0], (error: Error) => error.name === 'AbortError');
  assert.deepEqual(started, ['20', '21', '22']);
  // Caller cancellation does not cancel the native SDK promise or free its slot.
  completions[0](element);
  await Promise.resolve();
  assert.deepEqual(started, ['20', '21', '22', '24']);
  completions[1](element);
  completions[2](element);
  completions[3](element);
  await Promise.all([promises[1], promises[2], promises[4]]);
});

test('timed-out native generations release queue slots, including already-aborted callers', async () => {
  let calls = 0;
  const widgets: XWidgets = {
    createTweet: () => {
      calls++;
      return calls <= 3 ? new Promise(() => {}) : Promise.resolve(element);
    },
  };
  const controller = new AbortController();
  const first = createXPostWidget(widgets, '20', target, options, controller.signal, 5);
  const others = [21, 22].map((id) =>
    createXPostWidget(
      widgets,
      String(id),
      target,
      options,
      new AbortController().signal,
      5,
    ),
  );
  const rejectedOthers = others.map((pending) => assert.rejects(pending, /timed out/));
  const next = createXPostWidget(
    widgets,
    '23',
    target,
    options,
    new AbortController().signal,
    5,
  );
  controller.abort();
  await assert.rejects(first, (error: Error) => error.name === 'AbortError');
  assert.equal(calls, 3);
  assert.equal(await next, element);
  await Promise.all(rejectedOthers);
});
