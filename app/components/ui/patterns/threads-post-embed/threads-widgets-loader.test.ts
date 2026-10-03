import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createThreadsPostWidget,
  loadThreadsWidgets,
  THREADS_WIDGETS_SCRIPT_URL,
  type ThreadsWidgets,
} from './threads-widgets-loader';

class Element extends EventTarget {
  src = '';
  async = false;
  charset = '';
  className = '';
  id = '';
  height = 0;
  removed = false;
  style = { width: '', minWidth: '', margin: '' };
  attributes = new Map<string, string>();
  children: Element[] = [];
  parent: Element | undefined;
  constructor(readonly tagName: string) {
    super();
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  appendChild(child: Element) {
    child.parent = this;
    this.children.push(child);
  }
  remove() {
    this.removed = true;
    if (this.parent)
      this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  querySelector(selector: string): Element | null {
    return (
      this.children.find(
        (child) => !child.removed && child.tagName === selector.toUpperCase(),
      ) ?? null
    );
  }
  getBoundingClientRect() {
    return { height: this.height };
  }
}

function fixture(existingScript?: Element) {
  const scripts = existingScript ? [existingScript] : [];
  const observers: Array<{ disconnected: boolean; callback: () => void }> = [];
  class Observer {
    disconnected = false;
    constructor(readonly callback: () => void) {
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }
  const browser = {
    document: {
      querySelector: () => scripts.find((script) => !script.removed) ?? null,
      createElement: (tag: string) => new Element(tag.toUpperCase()),
      head: { appendChild: (script: Element) => scripts.push(script) },
    },
    MutationObserver: Observer,
    ResizeObserver: Observer,
    instgrm: undefined as { Embeds: ThreadsWidgets } | undefined,
  };
  return {
    browser,
    win: browser as unknown as Window,
    scripts,
    notify: () =>
      observers
        .filter((observer) => !observer.disconnected)
        .forEach((observer) => observer.callback()),
    observers,
  };
}
const url = 'https://www.threads.com/@threads/post/DWjTI0cgH5O';
const options = { theme: 'dark' as const, title: 'Threads post' };
const api: ThreadsWidgets = { registeredEmbedSDKs: { threads: true }, process() {} };
const asTarget = (target: Element) => target as unknown as HTMLElement;
function frameIn(target: Element, height = 300, source = `${url}/embed/?theme=dark`) {
  const frame = new Element('IFRAME');
  frame.src = source;
  frame.height = height;
  target.appendChild(frame);
  return frame;
}

test('one official Threads script and ready promise are shared by concurrent widgets', async () => {
  const f = fixture();
  const first = loadThreadsWidgets(f.win);
  assert.equal(loadThreadsWidgets(f.win), first);
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, THREADS_WIDGETS_SCRIPT_URL);
  assert.equal(f.scripts[0].async, true);
  f.browser.instgrm = { Embeds: api };
  f.scripts[0].dispatchEvent(new Event('load'));
  assert.equal(await first, api);
  assert.equal(await loadThreadsWidgets(f.win), api);
});

test('an Instagram-only global does not falsely report that the Threads SDK is ready', async () => {
  const f = fixture();
  f.browser.instgrm = {
    Embeds: { registeredEmbedSDKs: { instagram: true }, process() {} },
  };
  const pending = loadThreadsWidgets(f.win);
  assert.equal(f.scripts.length, 1);
  f.browser.instgrm.Embeds.registeredEmbedSDKs!.threads = true;
  f.scripts[0].dispatchEvent(new Event('load'));
  assert.equal(await pending, f.browser.instgrm.Embeds);
});

test('a shared process function without Threads registration times out instead of claiming success', async () => {
  const f = fixture();
  f.browser.instgrm = { Embeds: { process() {} } };
  const pending = loadThreadsWidgets(f.win, 5);
  f.scripts[0].dispatchEvent(new Event('load'));
  await assert.rejects(pending, /could not be loaded/);
});

test('reuses an existing legacy official SDK script without removing another owner on timeout', async () => {
  const script = new Element('SCRIPT');
  script.src = 'https://www.threads.net/embed.js';
  const f = fixture(script);
  await assert.rejects(loadThreadsWidgets(f.win, 5), /could not be loaded/);
  assert.equal(script.removed, false);
  const retry = loadThreadsWidgets(f.win);
  f.browser.instgrm = { Embeds: api };
  script.dispatchEvent(new Event('load'));
  assert.equal(await retry, api);
  assert.equal(f.scripts.length, 1);
});

test('blocked loads discard their own script and allow a fresh retry', async () => {
  const f = fixture();
  const pending = loadThreadsWidgets(f.win);
  f.scripts[0].dispatchEvent(new Event('error'));
  await assert.rejects(pending, /could not be loaded/);
  assert.equal(f.scripts[0].removed, true);
  const retry = loadThreadsWidgets(f.win);
  f.browser.instgrm = { Embeds: api };
  f.scripts[1].dispatchEvent(new Event('load'));
  assert.equal(await retry, api);
});

test('constructs only the verified canonical blockquote contract and accepts a resized official frame', async () => {
  const f = fixture();
  const target = new Element('DIV');
  let frame: Element;
  const widgets: ThreadsWidgets = {
    process() {
      const quote = target.querySelector('blockquote')!;
      assert.equal(quote.className, 'text-post-media');
      assert.equal(quote.getAttribute('data-theme'), 'dark');
      assert.equal(quote.getAttribute('data-text-post-permalink'), url);
      assert.match(quote.id, /^boutlet-threads-payload-\d+$/);
      assert.equal(quote.children.length, 0);
      frame = frameIn(target);
    },
  };
  const result = await createThreadsPostWidget(
    widgets,
    `${url}?tracking=discarded`,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
  );
  assert.equal(result, frame!);
  assert.equal(frame!.getAttribute('title'), 'Threads post');
  assert.equal(frame!.style.width, '100%');
  assert.equal(frame!.style.minWidth, '0');
  assert.equal(target.querySelector('blockquote'), null);
  assert.ok(f.observers.every((observer) => observer.disconnected));
});

test('0/1px bootstrap frames stay pending until the SDK reports a usable height', async () => {
  const f = fixture();
  const target = new Element('DIV');
  let frame: Element;
  let ready = false;
  const pending = createThreadsPostWidget(
    {
      process() {
        frame = frameIn(target, 1);
      },
    },
    url,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
  );
  void pending.then(() => {
    ready = true;
  });
  await Promise.resolve();
  assert.equal(ready, false);
  frame!.height = 480;
  f.notify();
  assert.equal(await pending, frame!);
  assert.equal(ready, true);
});

test('rejects unsupported URLs before creating markup or calling the provider', async () => {
  const f = fixture();
  let calls = 0;
  for (const value of [
    'https://evil.test/@threads/post/abc',
    'https://www.threads.com/@threads',
    'javascript:alert(1)',
  ]) {
    await assert.rejects(
      createThreadsPostWidget(
        {
          process() {
            calls++;
          },
        },
        value,
        asTarget(new Element('DIV')),
        options,
        new AbortController().signal,
        f.win,
      ),
      /Invalid/,
    );
  }
  assert.equal(calls, 0);
});

test('only the matching official iframe can finish a widget generation', async () => {
  const f = fixture();
  const target = new Element('DIV');
  const pending = createThreadsPostWidget(
    {
      process() {
        frameIn(target, 600, 'https://evil.test/embed/');
      },
    },
    url,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
    5,
  );
  await assert.rejects(pending, /timed out/);
  assert.equal(target.querySelector('blockquote'), null);
});

test('abort removes only its own block/frame and late resize cannot complete a cancelled generation', async () => {
  const f = fixture();
  const firstTarget = new Element('DIV');
  const secondTarget = new Element('DIV');
  const controller = new AbortController();
  let firstFrame: Element;
  const first = createThreadsPostWidget(
    {
      process() {
        firstFrame = frameIn(firstTarget, 0);
      },
    },
    url,
    asTarget(firstTarget),
    options,
    controller.signal,
    f.win,
  );
  controller.abort();
  await assert.rejects(first, (error: Error) => error.name === 'AbortError');
  assert.equal(firstTarget.querySelector('blockquote'), null);
  assert.equal(firstFrame!.removed, true);
  const secondFrame = frameIn(secondTarget, 320);
  const next = createThreadsPostWidget(
    { process() {} },
    url,
    asTarget(secondTarget),
    options,
    new AbortController().signal,
    f.win,
  );
  firstFrame!.height = 800;
  f.notify();
  assert.equal(await next, secondFrame);
  assert.equal(secondFrame.removed, false);
});

test('provider errors and hanging renders become bounded fallback conditions', async () => {
  const f = fixture();
  const target = new Element('DIV');
  await assert.rejects(
    createThreadsPostWidget(
      {
        process() {
          throw new Error('provider failed');
        },
      },
      url,
      asTarget(target),
      options,
      new AbortController().signal,
      f.win,
    ),
    /provider failed/,
  );
  assert.equal(target.querySelector('blockquote'), null);
  await assert.rejects(
    createThreadsPostWidget(
      api,
      url,
      asTarget(target),
      options,
      new AbortController().signal,
      f.win,
      5,
    ),
    /timed out/,
  );
  assert.equal(target.querySelector('blockquote'), null);
});
