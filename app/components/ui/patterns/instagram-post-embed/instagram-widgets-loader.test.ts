import assert from 'node:assert/strict';
import test from 'node:test';

import { loadThreadsWidgets } from '../threads-post-embed/threads-widgets-loader';
import {
  createInstagramPostWidget,
  INSTAGRAM_WIDGETS_SCRIPT_URL,
  type InstagramWidgets,
  loadInstagramWidgets,
} from './instagram-widgets-loader';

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
      querySelector: (selector: string) =>
        scripts.find((script) => !script.removed && selector.includes(script.src)) ??
        null,
      createElement: (tag: string) => new Element(tag.toUpperCase()),
      head: { appendChild: (script: Element) => scripts.push(script) },
    },
    MutationObserver: Observer,
    ResizeObserver: Observer,
    instgrm: undefined as { Embeds: InstagramWidgets } | undefined,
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
const url = 'https://www.instagram.com/p/fA9uwTtkSN/';
const options = { title: 'Instagram post' };
const api: InstagramWidgets = { registeredEmbedSDKs: { instagram: true }, process() {} };
const asTarget = (target: Element) => target as unknown as HTMLElement;
function frameIn(
  target: Element,
  height = 300,
  source = `${url}embed/captioned/?cr=1&v=14`,
  mounted = true,
) {
  const frame = new Element('IFRAME');
  frame.src = source;
  frame.height = height;
  frame.className = mounted
    ? 'instagram-media instagram-media-rendered'
    : 'instagram-media';
  if (mounted) target.querySelector('blockquote')?.remove();
  target.appendChild(frame);
  return frame;
}

test('one official Instagram script and ready promise are shared by concurrent widgets', async () => {
  const f = fixture();
  const first = loadInstagramWidgets(f.win);
  assert.equal(loadInstagramWidgets(f.win), first);
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, INSTAGRAM_WIDGETS_SCRIPT_URL);
  assert.equal(f.scripts[0].async, true);
  f.browser.instgrm = { Embeds: api };
  f.scripts[0].dispatchEvent(new Event('load'));
  assert.equal(await first, api);
  assert.equal(await loadInstagramWidgets(f.win), api);
});

test('a Threads-only global does not falsely report that the Instagram SDK is ready', async () => {
  const f = fixture();
  f.browser.instgrm = {
    Embeds: { registeredEmbedSDKs: { threads: true }, process() {} },
  };
  const pending = loadInstagramWidgets(f.win);
  assert.equal(f.scripts.length, 1);
  f.browser.instgrm.Embeds.registeredEmbedSDKs!.instagram = true;
  f.scripts[0].dispatchEvent(new Event('load'));
  assert.equal(await pending, f.browser.instgrm.Embeds);
});

test('a shared process function without Instagram registration times out instead of claiming success', async () => {
  const f = fixture();
  f.browser.instgrm = { Embeds: { process() {} } };
  const pending = loadInstagramWidgets(f.win, 5);
  f.scripts[0].dispatchEvent(new Event('load'));
  await assert.rejects(pending, /could not be loaded/);
});

test('reuses an existing official SDK script without removing another owner on timeout', async () => {
  const script = new Element('SCRIPT');
  script.src = 'https://www.instagram.com/embed.js';
  const f = fixture(script);
  await assert.rejects(loadInstagramWidgets(f.win, 5), /could not be loaded/);
  assert.equal(script.removed, false);
  const retry = loadInstagramWidgets(f.win);
  f.browser.instgrm = { Embeds: api };
  script.dispatchEvent(new Event('load'));
  assert.equal(await retry, api);
  assert.equal(f.scripts.length, 1);
});

test('blocked loads discard their own script and allow a fresh retry', async () => {
  const f = fixture();
  const pending = loadInstagramWidgets(f.win);
  f.scripts[0].dispatchEvent(new Event('error'));
  await assert.rejects(pending, /could not be loaded/);
  assert.equal(f.scripts[0].removed, true);
  const retry = loadInstagramWidgets(f.win);
  f.browser.instgrm = { Embeds: api };
  f.scripts[1].dispatchEvent(new Event('load'));
  assert.equal(await retry, api);
});

test('constructs only the verified canonical blockquote contract and accepts a resized official frame', async () => {
  const f = fixture();
  const target = new Element('DIV');
  let frame: Element;
  const widgets: InstagramWidgets = {
    process() {
      const quote = target.querySelector('blockquote')!;
      assert.equal(quote.className, 'instagram-media');
      assert.equal(quote.getAttribute('data-theme'), null);
      assert.equal(quote.getAttribute('data-instgrm-permalink'), url);
      assert.equal(quote.getAttribute('data-instgrm-version'), '14');
      assert.equal(quote.getAttribute('data-instgrm-captioned'), '');
      assert.match(quote.id, /^boutlet-instagram-payload-\d+$/);
      assert.equal(quote.children.length, 0);
      frame = frameIn(target);
    },
  };
  const result = await createInstagramPostWidget(
    widgets,
    `${url}?tracking=discarded`,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
  );
  assert.equal(result, frame!);
  assert.equal(frame!.getAttribute('title'), 'Instagram post');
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
  const pending = createInstagramPostWidget(
    {
      process() {
        frame = frameIn(target, 1, `${url}embed/captioned/?cr=1`, false);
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
  await Promise.resolve();
  assert.equal(ready, false);
  assert.ok(target.querySelector('blockquote'));
  frame!.className += ' instagram-media-rendered';
  target.querySelector('blockquote')?.remove();
  f.notify();
  assert.equal(await pending, frame!);
  assert.equal(ready, true);
});

test('rejects unsupported URLs before creating markup or calling the provider', async () => {
  const f = fixture();
  let calls = 0;
  for (const value of [
    'https://evil.test/p/abc/',
    'https://www.instagram.com/instagram/',
    'javascript:alert(1)',
  ]) {
    await assert.rejects(
      createInstagramPostWidget(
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
  const pending = createInstagramPostWidget(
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
  const first = createInstagramPostWidget(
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
  const next = createInstagramPostWidget(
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
    createInstagramPostWidget(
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
    createInstagramPostWidget(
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

for (const firstProvider of ['instagram', 'threads'] as const) {
  test(`Meta SDKs retain both registered process handlers when ${firstProvider} loads first`, async () => {
    const f = fixture();
    const calls: string[] = [];
    const register = (provider: 'instagram' | 'threads') => {
      const widgets = f.browser.instgrm?.Embeds ?? {
        registeredEmbedSDKs: {},
        process() {},
      };
      widgets.registeredEmbedSDKs ??= {};
      const prior = widgets.process;
      widgets.registeredEmbedSDKs[provider] = true;
      widgets.process = () => {
        prior();
        calls.push(provider);
      };
      f.browser.instgrm = { Embeds: widgets };
    };
    register(firstProvider);
    const secondProvider = firstProvider === 'instagram' ? 'threads' : 'instagram';
    const pending =
      secondProvider === 'instagram'
        ? loadInstagramWidgets(f.win)
        : loadThreadsWidgets(f.win);
    assert.equal(f.scripts.length, 1);
    assert.equal(
      f.scripts[0].src,
      secondProvider === 'instagram'
        ? INSTAGRAM_WIDGETS_SCRIPT_URL
        : 'https://www.threads.com/embed.js',
    );
    register(secondProvider);
    f.scripts[0].dispatchEvent(new Event('load'));
    const widget = await pending;
    widget.process();
    assert.deepEqual(calls, [firstProvider, secondProvider]);
    assert.equal(await loadInstagramWidgets(f.win), widget);
    assert.equal(await loadThreadsWidgets(f.win), widget);
    assert.equal(f.scripts.length, 1);
  });
}

test('reel URLs retain their official iframe path and cannot finish from another post iframe', async () => {
  const f = fixture();
  const reel = 'https://www.instagram.com/reel/ABCdef12345/';
  const target = new Element('DIV');
  let frame: Element;
  const pending = createInstagramPostWidget(
    {
      process() {
        assert.equal(
          target.querySelector('blockquote')?.getAttribute('data-instgrm-permalink'),
          reel,
        );
        frame = frameIn(target, 500, `${reel}embed/captioned/?cr=1&v=14`);
      },
    },
    reel,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
  );
  assert.equal(await pending, frame!);
});

test('success never removes an SDK payload before its own MOUNTED processing', async () => {
  const f = fixture();
  const target = new Element('DIV');
  let frame: Element;
  const pending = createInstagramPostWidget(
    {
      process() {
        frame = frameIn(target, 700, `${url}embed/captioned/`, false);
      },
    },
    url,
    asTarget(target),
    options,
    new AbortController().signal,
    f.win,
  );
  await Promise.resolve();
  assert.ok(target.querySelector('blockquote'));
  frame!.className += ' instagram-media-rendered';
  target.querySelector('blockquote')?.remove();
  f.notify();
  assert.equal(await pending, frame!);
});
