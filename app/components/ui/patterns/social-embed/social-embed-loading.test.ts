import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import ts from 'typescript';

import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { createUiTranslator } from '~/lib/i18n';

const definitions = [
  {
    provider: 'x',
    name: 'X',
    url: 'https://x.com/jack/status/20',
    next: 'https://x.com/jack/status/21',
  },
  {
    provider: 'threads',
    name: 'Threads',
    url: 'https://www.threads.com/@boutlet/post/ABCdef123',
    next: 'https://www.threads.com/@boutlet/post/ABCdef456',
  },
  {
    provider: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com/p/ABCdef123/',
    next: 'https://www.instagram.com/p/ABCdef456/',
  },
] as const;
type Definition = (typeof definitions)[number];
type Node = {
  type: string | ((props: Record<string, any>) => Node);
  props: Record<string, any>;
  key?: string;
};
type Effect = {
  setup: () => void | (() => void);
  deps: unknown[];
  cleanup?: () => void;
  layout: boolean;
};
class Element {
  tagName = 'DIV';
  className = '';
  removed = false;
  children: Element[] = [];
  attributes = new Map<string, string>();
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  replaceChildren(...elements: Element[]) {
    this.children = elements;
  }
  remove() {
    this.removed = true;
  }
}

/** Exercise the production component and effect lifecycle with controlled SDK completions. */
function fixture(definition: Definition) {
  let language = 'en';
  let theme = 'light';
  let props: Record<string, any> = {
    url: definition.url,
    title: 'Original title',
    preview: { onExpand() {} },
  };
  let values: unknown[] = [];
  let effects: Effect[] = [];
  let pending: number[] = [];
  let valueIndex = 0;
  let effectIndex = 0;
  let dirty = false;
  let key: string | undefined;
  let tree: Node;
  let generation = 0;
  let alive = true;
  let staleUpdates = 0;
  const retentions: boolean[] = [];
  const targets = new Map<string, Element>();
  const mounts: Element[] = [];
  const sdkLoads: number[] = [];
  const sdk = {};
  const jobs: Array<{
    signal: AbortSignal;
    target: Element;
    resolve: (frame: Element) => void;
    reject: (error: unknown) => void;
  }> = [];
  const coordinators: Array<{
    start: (signal: AbortSignal) => Promise<unknown>;
    options: {
      lazy: boolean;
      kind: string;
      warmup: () => Promise<unknown>;
      onError: (error: unknown) => void;
    };
    controller: AbortController;
    disposed: boolean;
  }> = [];
  const browser = {
    document: {
      createElement: () => {
        const mount = new Element();
        mounts.push(mount);
        return mount;
      },
    },
  };
  const hook = (layout: boolean) => (setup: Effect['setup'], deps: unknown[]) => {
    const index = effectIndex++;
    const previous = effects[index];
    if (
      !previous ||
      deps.length !== previous.deps.length ||
      deps.some((value, i) => !Object.is(value, previous.deps[i]))
    ) {
      effects[index] = { setup, deps, cleanup: previous?.cleanup, layout };
      pending.push(index);
    }
  };
  const element = (type: Node['type'], props: Node['props'], key?: string): Node => ({
    type,
    props,
    key,
  });
  const observeLayout = (
    _target: Element,
    _viewport: Element,
    _identity: unknown,
    changed: (value: unknown) => void,
  ) => {
    changed({ previewHeight: 400, reservedHeight: 520 });
    return {
      ready() {
        changed({ previewHeight: 400, reservedHeight: 610, naturalHeight: 610 });
      },
      refresh() {},
      dispose() {},
    };
  };
  const exports: Record<string, (props: Record<string, any>) => Node> = {};
  const code = ts.transpileModule(
    readFileSync(
      new URL(
        `../${definition.provider}-post-embed/${definition.provider}-post-embed.tsx`,
        import.meta.url,
      ),
      'utf8',
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const imports: Record<string, unknown> = {
    'react/jsx-runtime': { jsx: element, jsxs: element, Fragment: 'fragment' },
    react: {
      useRef(initial: unknown) {
        const index = valueIndex++;
        if (!(index in values)) values[index] = { current: initial };
        return values[index];
      },
      useState(initial: unknown) {
        const index = valueIndex++;
        const owner = generation;
        if (!(index in values)) values[index] = initial;
        return [
          values[index],
          (next: unknown) => {
            if (!alive || owner !== generation) {
              staleUpdates++;
              return;
            }
            const value = typeof next === 'function' ? next(values[index]) : next;
            if (!Object.is(value, values[index])) {
              values[index] = value;
              dirty = true;
            }
          },
        ];
      },
      useEffect: hook(false),
      useLayoutEffect: hook(true),
    },
    'lucide-react': { ExternalLinkIcon: 'icon' },
    'tailwind-variants': { cn: (...items: unknown[]) => items.filter(Boolean).join(' ') },
    '~/common/utils/x-post-url': { parseXPostUrl },
    '~/common/utils/threads-post-url': { parseThreadsPostUrl },
    '~/common/utils/instagram-post-url': { parseInstagramPostUrl },
    '~/components/ui/primitives/button': { Button: 'button' },
    '~/components/ui/primitives/skeleton': { Skeleton: 'skeleton' },
    '~/hooks/use-theme': { Theme: { dark: 'dark' }, useTheme: () => [theme] },
    '~/lib/i18n': {
      useUiLanguage: () => language,
      useUiTranslation: () => createUiTranslator(language),
    },
    '../iframe-embed/embed-loading': {
      observeEmbedLoad: (
        _target: Element,
        start: (signal: AbortSignal) => Promise<unknown>,
        _browser: unknown,
        options: any,
      ) => {
        const coordinator = {
          start,
          options,
          controller: new AbortController(),
          disposed: false,
        };
        coordinators.push(coordinator);
        return () => {
          coordinator.disposed = true;
          coordinator.controller.abort();
        };
      },
    },
    '../iframe-embed/use-embed-retention': {
      useEmbedRetention: (_ref: unknown, active: boolean) => retentions.push(active),
    },
    './x-post-layout': {
      observeXPostLayout: observeLayout,
      setXFrameInteractive: () => () => {},
    },
    '../social-embed/social-embed-layout': {
      observeSocialEmbedLayout: observeLayout,
      setSocialFrameInteractive: () => () => {},
    },
    [`./${definition.provider}-widgets-loader`]: {
      [`load${definition.name}Widgets`]: async () => {
        sdkLoads.push(generation);
        return sdk;
      },
      [`create${definition.name}PostWidget`]: (
        _sdk: unknown,
        _id: string,
        target: Element,
        _options: unknown,
        signal: AbortSignal,
      ) =>
        new Promise<Element>((resolve, reject) =>
          jobs.push({ target, signal, resolve, reject }),
        ),
    },
  };
  new Function('require', 'exports', 'window', 'document', code)(
    (id: string) => {
      assert.ok(id in imports, `Unexpected import ${id}`);
      return imports[id];
    },
    exports,
    browser,
    browser.document,
  );
  const attach = (node: any): any => {
    if (Array.isArray(node)) return node.map(attach);
    if (!node || typeof node !== 'object') return node;
    if (node.props.ref) {
      const name = Object.keys(node.props).find(
        (name) => name.endsWith('-widget-target') || name.endsWith('-widget-viewport'),
      )!;
      let target = targets.get(name);
      if (!target) {
        target = new Element();
        targets.set(name, target);
      }
      node.props.ref.current = target;
    }
    return { ...node, props: { ...node.props, children: attach(node.props.children) } };
  };
  const cleanup = () => {
    for (const effect of effects) effect.cleanup?.();
  };
  const render = () => {
    dirty = false;
    const outer = exports[`${definition.name}PostEmbed`](props);
    if (key !== undefined && outer.key !== key) {
      cleanup();
      generation++;
      values = [];
      effects = [];
      pending = [];
      targets.clear();
    }
    key = outer.key;
    valueIndex = 0;
    effectIndex = 0;
    tree = attach((outer.type as (props: Node['props']) => Node)(outer.props));
    const ready = pending.splice(0);
    for (const layout of [true, false])
      for (const index of ready) {
        const effect = effects[index];
        if (effect.layout !== layout) continue;
        effect.cleanup?.();
        effect.cleanup = effect.setup() || undefined;
      }
  };
  const flush = async () => {
    for (let count = 0; count < 12; count++) {
      await Promise.resolve();
      await Promise.resolve();
      if (dirty && alive) render();
    }
  };
  const find = (predicate: (node: Node) => boolean): Node[] => {
    const found: Node[] = [];
    const visit = (node: any) => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== 'object') return;
      if (predicate(node)) found.push(node);
      visit(node.props.children);
    };
    visit(tree);
    return found;
  };
  render();
  return {
    jobs,
    coordinators,
    sdkLoads,
    mounts,
    retentions,
    flush,
    find,
    viewport: () =>
      find((node) => `data-${definition.provider}-widget-viewport` in node.props)[0],
    fallback: () =>
      find((node) => `data-${definition.provider}-widget-fallback` in node.props),
    retry() {
      const button = find(
        (node) =>
          node.type === 'button' &&
          node.props.children === createUiTranslator(language)('posts.tryAgain_0c767'),
      )[0];
      assert.ok(button, 'failed widgets expose an explicit retry');
      let prevented = false,
        stopped = false;
      button.props.onClick({
        preventDefault: () => {
          prevented = true;
        },
        stopPropagation: () => {
          stopped = true;
        },
      });
      assert.ok(prevented && stopped, 'retry must not navigate to the parent post');
    },
    frame(index = jobs.length - 1) {
      const frame = new Element();
      frame.tagName = 'IFRAME';
      jobs[index].resolve(frame);
      return frame;
    },
    update(
      next: Record<string, any> = {},
      settings: { language?: string; theme?: string } = {},
    ) {
      props = { ...props, ...next };
      language = settings.language ?? language;
      theme = settings.theme ?? theme;
      render();
    },
    unmount() {
      cleanup();
      alive = false;
    },
    staleUpdates: () => staleUpdates,
  };
}

for (const definition of definitions) {
  test(`${definition.name}: SDK warmup does not create a widget or retain the row before admission`, async () => {
    const f = fixture(definition);
    const first = f.coordinators[0];
    assert.equal(first.options.kind, 'social');
    assert.equal(first.options.lazy, true);
    await first.options.warmup();
    await f.flush();
    assert.equal(f.jobs.length, 0);
    assert.equal(f.retentions.at(-1), false);
    const pending = first.start(first.controller.signal);
    await f.flush();
    assert.equal(f.jobs.length, 1);
    assert.equal(f.retentions.at(-1), true);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await f.flush();
    assert.equal(
      settled,
      false,
      'admission must remain occupied until SDK rendering completes',
    );
    f.frame();
    await pending;
    await f.flush();
    assert.equal(settled, true);
    f.unmount();
  });

  test(`${definition.name}: title, lazy policy and preview changes preserve the iframe generation`, async () => {
    const f = fixture(definition);
    const pending = f.coordinators[0].start(f.coordinators[0].controller.signal);
    await f.flush();
    f.update({ title: 'Updated while loading' });
    const frame = f.frame();
    await pending;
    await f.flush();
    assert.equal(frame.attributes.get('title'), 'Updated while loading');
    f.update({ title: 'Accessible new title', lazy: false, preview: undefined });
    await f.flush();
    assert.equal(f.coordinators.length, 1);
    assert.equal(f.jobs.length, 1);
    assert.equal(frame.attributes.get('title'), 'Accessible new title');
    f.update({ preview: { maxHeight: 320, onExpand() {} } });
    await f.flush();
    assert.equal(f.coordinators.length, 1);
    f.unmount();
  });

  test(`${definition.name}: failure preserves reserved space, releases retention and retries once explicitly`, async () => {
    const f = fixture(definition);
    const pending = f.coordinators[0].start(f.coordinators[0].controller.signal);
    await f.flush();
    f.jobs[0].reject(new Error('blocked'));
    await pending;
    await f.flush();
    assert.equal(f.fallback().length, 1);
    assert.doesNotMatch(f.viewport().props.className, /(?:^|\s)hidden(?:\s|$)/);
    assert.equal(
      f.viewport().props.style[`--${definition.provider}-reserved-height`],
      '520px',
    );
    assert.equal(f.retentions.at(-1), false);
    f.retry();
    await f.flush();
    assert.equal(f.coordinators.length, 2);
    assert.equal(f.coordinators[0].disposed, true);
    assert.equal(f.retentions.at(-1), false, 'retry warmup must not pin the row');
    assert.equal(f.fallback().length, 0);
    const retry = f.coordinators[1].start(f.coordinators[1].controller.signal);
    await f.flush();
    f.frame();
    await retry;
    await f.flush();
    assert.equal(f.fallback().length, 0);
    assert.equal(f.jobs.length, 2);
    f.unmount();
  });

  test(`${definition.name}: warmup errors show retry without creating a widget, and old completions cannot update a new URL`, async () => {
    const f = fixture(definition);
    f.coordinators[0].options.onError(new Error('SDK blocked'));
    await f.flush();
    assert.equal(f.fallback().length, 1);
    assert.equal(f.jobs.length, 0);
    assert.equal(f.retentions.at(-1), false);
    f.retry();
    await f.flush();
    const pending = f.coordinators[1].start(f.coordinators[1].controller.signal);
    await f.flush();
    f.update({ url: definition.next });
    await f.flush();
    assert.equal(f.coordinators[1].controller.signal.aborted, true);
    f.frame(0);
    await pending;
    await f.flush();
    assert.equal(f.staleUpdates(), 0);
    assert.equal(f.viewport().props['aria-busy'], true);
    f.unmount();
  });
}

test('Meta UI language updates do not rebuild native frames; only Threads SDK theme does', async () => {
  for (const definition of definitions.filter((value) => value.provider !== 'x')) {
    const f = fixture(definition);
    const pending = f.coordinators[0].start(f.coordinators[0].controller.signal);
    await f.flush();
    f.frame();
    await pending;
    await f.flush();
    f.update({}, { language: 'ja' });
    await f.flush();
    assert.equal(f.coordinators.length, 1);
    f.update({}, { theme: 'dark' });
    await f.flush();
    assert.equal(f.coordinators.length, definition.provider === 'threads' ? 2 : 1);
    f.unmount();
  }
});
