import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';

import { userProfilePath } from '~/lib/users/user-profile.types';

type Props = Record<string, unknown> & { children?: ReactNode };
type Effect = {
  dependencies?: unknown[];
  cleanup?: () => void;
};
type TestEvent = {
  target: FakeNode;
  currentTarget: FakeNode;
  relatedTarget: FakeNode | null;
  pointerType: string;
  button: number;
  key: string;
  nativeEvent: { isComposing: boolean };
  defaultPrevented: boolean;
  preventDefault: () => void;
};
type Listener = (event: TestEvent) => void;
const eventNames: Record<string, string> = {
  pointerdown: 'PointerDown',
  pointerup: 'PointerUp',
  pointercancel: 'PointerCancel',
  mousedown: 'MouseDown',
  touchstart: 'TouchStart',
  touchcancel: 'TouchCancel',
  keydown: 'KeyDown',
};

const Link = () => null;
const Input = () => null;
const Button = () => null;
const Form = () => null;
const Icon = () => null;

class FakeNode {
  parent: FakeNode | null = null;
  children: FakeNode[] = [];
  connected = false;

  constructor(
    public element: ReactElement<Props>,
    private onFocus: (node: FakeNode) => void = () => {},
  ) {}

  get props() {
    return this.element.props;
  }

  contains(target: FakeNode | null) {
    for (let node = target; node; node = node.parent) {
      if (node === this) return true;
    }
    return false;
  }

  querySelectorAll() {
    const results: FakeNode[] = [];
    const visit = (node: FakeNode) => {
      for (const child of node.children) {
        if ('data-search-result' in child.props) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }

  querySelector() {
    return this.querySelectorAll()[0] ?? null;
  }

  focus() {
    this.onFocus(this);
  }
}

/** Run the actual JSX and preserve hook state, refs, effect dependencies and cleanup. */
function harness({ query = 'jin', queries = ['coffee', 'travel'] } = {}) {
  const hooks: unknown[] = [];
  const effects = new Map<number, Effect>();
  const pendingEffects: (() => void)[] = [];
  const listeners = new Map<string, Map<Listener, boolean>>();
  const nodes = new Map<string, FakeNode>();
  const added: string[] = [];
  const removed: string[] = [];
  const submits: { query: string; method: string; action: string }[] = [];
  const navigations: string[] = [];
  const imperativeNavigations: string[] = [];
  const recent = {
    queries: [...queries],
    add: (value: string) => added.push(value),
    remove: (value: string) => {
      removed.push(value);
      recent.queries = recent.queries.filter((keyword) => keyword !== value);
    },
    clear: () => {
      recent.queries = [];
      clears++;
    },
  };
  let clears = 0;
  let cursor = 0;
  let eventDepth = 0;
  let activeElement: FakeNode | null = null;
  let tree: FakeNode;

  const document = {
    body: new FakeNode(jsxRuntime.jsx('body', {}) as ReactElement<Props>),
    documentElement: new FakeNode(jsxRuntime.jsx('html', {}) as ReactElement<Props>),
    addEventListener: (
      name: string,
      listener: Listener,
      options?: boolean | { capture?: boolean },
    ) => {
      const entries = listeners.get(name) ?? new Map<Listener, boolean>();
      entries.set(
        listener,
        typeof options === 'boolean' ? options : Boolean(options?.capture),
      );
      listeners.set(name, entries);
    },
    removeEventListener: (name: string, listener: Listener) => {
      listeners.get(name)?.delete(listener);
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./explore-search-form.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const exports = {} as {
    ExploreSearchForm: (props: {
      query: string;
      sort: string;
      loading: boolean;
      viewerId: string;
    }) => ReactNode;
  };
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useState: (initial: unknown) => {
        const index = cursor++;
        if (!(index in hooks)) hooks[index] = initial;
        return [
          hooks[index],
          (next: unknown) => {
            hooks[index] = typeof next === 'function' ? next(hooks[index]) : next;
          },
        ];
      },
      useRef: (initial: unknown) => {
        const index = cursor++;
        if (!(index in hooks)) hooks[index] = { current: initial };
        return hooks[index];
      },
      useId: () => `search-${cursor++}`,
      useEffect: (effect: () => void | (() => void), dependencies?: unknown[]) => {
        const index = cursor++;
        const previous = effects.get(index);
        if (
          previous &&
          dependencies &&
          previous.dependencies?.length === dependencies.length &&
          dependencies.every((value, offset) =>
            Object.is(value, previous.dependencies![offset]),
          )
        )
          return;
        pendingEffects.push(() => {
          previous?.cleanup?.();
          const cleanup = effect();
          effects.set(index, {
            dependencies,
            cleanup: typeof cleanup === 'function' ? cleanup : undefined,
          });
        });
      },
    },
    'react-router': {
      Form,
      Link,
      useLocation: () => ({ pathname: '/explore' }),
      useNavigate: () => (to: string) => imperativeNavigations.push(to),
      useSubmit:
        () => (params: URLSearchParams, options: { method: string; action: string }) => {
          submits.push({ query: params.toString(), ...options });
        },
    },
    'lucide-react': { Clock3: Icon, Search: Icon, X: Icon },
    '~/components/ui/primitives/avatar': { Avatar: Icon, AvatarBlurhash: Icon },
    '~/components/ui/primitives/button': { Button },
    '~/components/ui/primitives/input': { Input },
    '~/lib/explore/explore-filters': { EXPLORE_QUERY_MAX_LENGTH: 100 },
    '~/lib/explore/explore-user-search': {
      canSearchExploreUsers: (value: string) => Boolean(value.trim()),
    },
    '~/lib/explore/use-explore-recent-searches': {
      useExploreRecentSearches: () => recent,
    },
    '~/lib/explore/use-explore-user-suggestions': {
      useExploreUserSuggestions: () => ({
        status: 'success',
        users: [{ id: 'user-jin', handle: 'jin', displayName: 'Jin' }],
      }),
    },
    '~/lib/i18n': {
      useUiTranslation: () => (key: string) => key,
    },
    '~/lib/users/user-profile.types': { userProfilePath },
  };
  runInNewContext(source, {
    exports,
    document,
    Node: FakeNode,
    URLSearchParams,
    require: (id: string) => {
      assert.ok(mocks[id], `mock required dependency: ${id}`);
      return mocks[id];
    },
  });

  const render = () => {
    cursor = 0;
    for (const node of nodes.values()) node.connected = false;
    const reconcile = (element: ReactElement<Props>, path: string): FakeNode => {
      let node = nodes.get(path);
      if (
        !node ||
        node.element.type !== element.type ||
        node.element.key !== element.key
      ) {
        node = new FakeNode(element, focus);
        nodes.set(path, node);
      }
      node.element = element;
      node.connected = true;
      node.children = Children.toArray(element.props.children).flatMap((child, index) => {
        if (!isValidElement<Props>(child)) return [];
        const childNode = reconcile(child, `${path}/${index}`);
        childNode.parent = node;
        return [childNode];
      });
      const ref = element.props.ref as { current: FakeNode | null } | undefined;
      if (ref) ref.current = node;
      return node;
    };
    const output = exports.ExploreSearchForm({
      query,
      sort: 'latest',
      loading: false,
      viewerId: 'viewer',
    });
    assert.ok(isValidElement<Props>(output));
    tree = reconcile(output, 'root');
    for (const node of nodes.values()) {
      if (node.connected) continue;
      const ref = node.props.ref as { current: FakeNode | null } | undefined;
      if (ref?.current === node) ref.current = null;
    }
    while (pendingEffects.length) pendingEffects.shift()!();
    return tree;
  };

  const dispatch = (
    name: string,
    target: FakeNode,
    overrides: Partial<TestEvent> = {},
  ) => {
    const event: TestEvent = {
      target,
      currentTarget: target,
      relatedTarget: null,
      pointerType: 'touch',
      button: 0,
      key: '',
      nativeEvent: { isComposing: false },
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      ...overrides,
    };
    const path: FakeNode[] = [];
    for (let node: FakeNode | null = target; node; node = node.parent) path.push(node);
    const documentListeners = [...(listeners.get(name)?.entries() ?? [])];
    const invoke = (node: FakeNode, suffix = '') => {
      const eventName = eventNames[name] ?? name[0].toUpperCase() + name.slice(1);
      const prop = `on${eventName}${suffix}`;
      const handler = node.props[prop] as Listener | undefined;
      event.currentTarget = node;
      handler?.(event);
    };
    eventDepth++;
    if (name === 'blur') activeElement = event.relatedTarget;
    if (name === 'focus') activeElement = target;
    for (const [listener, capture] of documentListeners) {
      if (capture) listener(event);
    }
    const delivered = target.connected;
    if (delivered) {
      for (const node of [...path].reverse()) invoke(node, 'Capture');
      for (const node of path) invoke(node);
      const link = path.find((node) => node.element.type === Link);
      if (name === 'click' && link && !event.defaultPrevented)
        navigations.push(String(link.props.to));
    }
    for (const [listener, capture] of documentListeners) {
      if (!capture) listener(event);
    }
    eventDepth--;
    if (eventDepth === 0) render();
    return { ...event, delivered };
  };
  const find = (predicate: (node: FakeNode) => boolean) => {
    const node = [...nodes.values()].find((item) => item.connected && predicate(item));
    assert.ok(node, 'expected production JSX node is mounted');
    return node;
  };
  function focus(node: FakeNode) {
    if (activeElement === node) return;
    if (activeElement) dispatch('blur', activeElement, { relatedTarget: node });
    dispatch('focus', node);
  }
  const outside = new FakeNode(jsxRuntime.jsx('button', {}) as ReactElement<Props>);
  outside.connected = true;
  render();

  return {
    added,
    removed,
    submits,
    navigations,
    imperativeNavigations,
    outside,
    body: document.body,
    documentElement: document.documentElement,
    dispatch,
    find,
    render,
    focus: () => focus(find((node) => node.element.type === Input)),
    input: () => find((node) => node.element.type === Input),
    link: () => find((node) => node.element.type === Link),
    open: () =>
      Boolean(find((node) => node.element.type === Input).props['aria-expanded']),
    clearCount: () => clears,
    listenerCount: () =>
      [...listeners.values()].reduce((sum, entries) => sum + entries.size, 0),
    dispose: () => {
      for (const effect of effects.values()) effect.cleanup?.();
      effects.clear();
    },
  };
}

function releaseAndBlur(app: ReturnType<typeof harness>, target: FakeNode) {
  const pointer = app.dispatch('pointerdown', target);
  assert.equal(
    pointer.defaultPrevented,
    true,
    'touch keeps input focus stable until click',
  );
  assert.deepEqual(app.navigations, [], 'pointerdown does not navigate');
  assert.deepEqual(app.imperativeNavigations, [], 'navigation belongs to Link click');
  app.dispatch('pointerup', target);
  app.dispatch('blur', app.input());
}

test('iOS first tap keeps the result mounted through pointerup and null-target blur, then clicks its native Link', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    assert.equal(link.props.to, '/@jin');
    releaseAndBlur(app, link);
    assert.equal(app.open(), true, 'Safari blur must preserve the panel until click');
    assert.equal(link.connected, true, 'the first tap target must stay mounted');
    const click = app.dispatch('click', link);
    assert.equal(click.delivered, true);
    assert.equal(click.defaultPrevented, false, 'retain normal Link click semantics');
    assert.deepEqual(app.navigations, ['/@jin']);
    assert.deepEqual(app.imperativeNavigations, []);
    assert.deepEqual(app.added, ['jin']);
    assert.equal(app.open(), false, 'the real result click closes the popup');
    assert.equal(app.listenerCount(), 0, 'closing runs effect cleanup');
  } finally {
    app.dispose();
  }
});

test('desktop blur into a result preserves the panel and its existing Link click', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    app.dispatch('pointerdown', link, { pointerType: 'mouse' });
    app.dispatch('blur', app.input(), { relatedTarget: link });
    app.dispatch('pointerup', link, { pointerType: 'mouse' });
    assert.equal(app.open(), true);
    assert.equal(link.connected, true);
    const click = app.dispatch('click', link, { pointerType: 'mouse' });
    assert.equal(click.defaultPrevented, false);
    assert.deepEqual(app.navigations, ['/@jin']);
    assert.deepEqual(app.added, ['jin']);
    assert.equal(app.open(), false);
  } finally {
    app.dispose();
  }
});

test('tapping a nested result label bubbles to its Link after null-target touch blur', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    const label = app.find(
      (node) => Children.toArray(node.props.children).join('') === '@jin',
    );
    assert.equal(link.contains(label), true);
    releaseAndBlur(app, label);
    assert.equal(label.connected, true, 'the touched descendant remains mounted');
    const click = app.dispatch('click', label);
    assert.equal(click.defaultPrevented, false);
    assert.deepEqual(app.navigations, ['/@jin']);
    assert.deepEqual(app.added, ['jin']);
    assert.equal(app.open(), false);
  } finally {
    app.dispose();
  }
});

test('pointer cancellation releases the activation guard and never navigates', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    app.dispatch('pointerdown', link);
    app.dispatch('pointercancel', link);
    app.dispatch('blur', app.input());
    assert.equal(app.open(), false);
    assert.equal(link.connected, false);
    assert.deepEqual(app.navigations, []);
    assert.deepEqual(app.imperativeNavigations, []);
    assert.deepEqual(app.added, []);
  } finally {
    app.dispose();
  }
});

test('a scroll gesture without click never activates a result and the next outside pointer dismisses it', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    releaseAndBlur(app, link);
    assert.deepEqual(app.navigations, []);
    assert.deepEqual(app.added, []);
    app.dispatch('pointerdown', app.outside);
    assert.equal(app.open(), false, 'a later outside gesture dismisses stale activation');
    assert.equal(link.connected, false);
    assert.deepEqual(app.navigations, []);
    assert.deepEqual(app.imperativeNavigations, []);
  } finally {
    app.dispose();
  }
});

test('a new pointerdown inside the wrapper but outside the panel releases stale activation', () => {
  const app = harness();
  try {
    app.focus();
    releaseAndBlur(app, app.link());
    app.dispatch('pointerdown', app.input());
    assert.equal(app.open(), true, 'the input still belongs to the search wrapper');
    app.dispatch('blur', app.input());
    assert.equal(
      app.open(),
      false,
      'the earlier panel gesture cannot suppress this blur',
    );
  } finally {
    app.dispose();
  }
});

test('explicit focus transfer outside the wrapper dismisses even during a pending panel activation', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    app.dispatch('pointerdown', link);
    app.dispatch('blur', app.input(), { relatedTarget: app.outside });
    assert.equal(app.open(), false, 'a known outside relatedTarget is a real dismissal');
    assert.equal(link.connected, false);
    assert.deepEqual(app.navigations, []);
  } finally {
    app.dispose();
  }
});

test('Tab and Escape release pending touch activation so keyboard dismissal still works', () => {
  for (const key of ['Tab', 'Escape']) {
    const app = harness();
    try {
      app.focus();
      releaseAndBlur(app, app.link());
      const keyboard = app.dispatch('keydown', app.input(), { key });
      if (key === 'Tab') {
        assert.equal(
          keyboard.defaultPrevented,
          false,
          'Tab retains browser focus behavior',
        );
        app.dispatch('blur', app.input());
      } else {
        assert.equal(keyboard.defaultPrevented, true);
      }
      assert.equal(
        app.open(),
        false,
        `${key} dismisses after an incomplete touch gesture`,
      );
      assert.deepEqual(app.navigations, []);
    } finally {
      app.dispose();
    }
  }
});

test('refocusing or clicking the input clears stale touch activation before a later blur', () => {
  for (const event of ['focus', 'click']) {
    const app = harness();
    try {
      app.focus();
      releaseAndBlur(app, app.link());
      app.dispatch(event, app.input());
      assert.equal(app.open(), true);
      app.dispatch('blur', app.input());
      assert.equal(app.open(), false, `${event} starts a fresh input interaction`);
    } finally {
      app.dispose();
    }
  }
});

test('ArrowDown and result keyboard navigation preserve internal focus and clear stale touch activation', () => {
  const app = harness();
  try {
    app.focus();
    const arrowDown = app.dispatch('keydown', app.input(), { key: 'ArrowDown' });
    assert.equal(arrowDown.defaultPrevented, true);
    assert.equal(app.open(), true, 'focus moving to a result stays inside the wrapper');
    const link = app.link();
    app.dispatch('pointerdown', link);
    app.dispatch('pointerup', link);
    const arrowUp = app.dispatch('keydown', link, { key: 'ArrowUp' });
    assert.equal(arrowUp.defaultPrevented, true);
    assert.equal(app.open(), true);
    app.dispatch('blur', app.input());
    assert.equal(
      app.open(),
      false,
      'keyboard focus restoration invalidates the touch guard',
    );
  } finally {
    app.dispose();
  }
});

test('document click releases the activation guard after a non-action panel click', () => {
  const app = harness();
  try {
    app.focus();
    const heading = app.find((node) => node.element.type === 'h2');
    releaseAndBlur(app, heading);
    assert.equal(heading.connected, true);
    app.dispatch('click', heading);
    assert.equal(
      app.open(),
      true,
      'clicking a heading does not select or dismiss a result',
    );
    app.dispatch('blur', app.input());
    assert.equal(app.open(), false, 'the completed click no longer suppresses blur');
  } finally {
    app.dispose();
  }
});

test('recent search, remove and clear buttons survive the first touch blur and run their real click handlers', () => {
  for (const action of ['search', 'remove', 'clear']) {
    const app = harness({ query: '' });
    try {
      app.focus();
      const target = app.find((node) => {
        if (action === 'search') return 'data-search-result' in node.props;
        if (action === 'remove')
          return String(node.props['aria-label']).startsWith(
            'explore.removeValueFromRecentSearches_',
          );
        return (
          node.element.type === Button && node.props.children === 'explore.clearAll_90334'
        );
      });
      releaseAndBlur(app, target);
      assert.equal(app.open(), true, `${action} stays available until its first click`);
      assert.equal(target.connected, true);
      const click = app.dispatch('click', target);
      assert.equal(click.delivered, true);
      assert.equal(click.defaultPrevented, false);
      assert.deepEqual(app.navigations, []);
      assert.deepEqual(app.imperativeNavigations, []);
      if (action === 'search') {
        assert.deepEqual(app.added, ['coffee']);
        assert.deepEqual(app.submits, [
          { query: 'q=coffee&sort=latest', method: 'get', action: '/explore' },
        ]);
        assert.equal(app.open(), false);
      } else if (action === 'remove') {
        assert.deepEqual(app.removed, ['coffee']);
        assert.equal(app.open(), true, 'the remaining recent search stays visible');
        assert.equal(app.input().props.value, '');
        assert.deepEqual(app.submits, []);
      } else {
        assert.equal(app.clearCount(), 1);
        assert.equal(app.open(), false, 'clearing all removes the now-empty panel');
        assert.deepEqual(app.submits, []);
      }
      app.dispatch('blur', app.input());
      assert.equal(
        app.open(),
        false,
        'button completion must not retain a stale blur guard',
      );
    } finally {
      app.dispose();
    }
  }
});

test('focused effects keep listeners across renders and remove them when dismissed or disposed', () => {
  const app = harness();
  assert.equal(app.listenerCount(), 0);
  app.focus();
  const count = app.listenerCount();
  assert.ok(count > 0);
  app.render();
  assert.equal(
    app.listenerCount(),
    count,
    'unchanged focus does not duplicate effect listeners',
  );
  releaseAndBlur(app, app.link());
  assert.equal(
    app.open(),
    true,
    'unchanged effect dependencies do not run guard cleanup',
  );
  app.dispose();
  assert.equal(app.listenerCount(), 0);
});

test('touch and pen prevent compatibility focus changes, keep clicks normal, and never navigate on down/up', () => {
  for (const pointerType of ['touch', 'pen']) {
    const app = harness();
    try {
      app.focus();
      const link = app.link();
      const down = app.dispatch('pointerdown', link, { pointerType });
      assert.equal(
        down.defaultPrevented,
        true,
        'prevent the pre-click keyboard dismissal',
      );
      app.dispatch('pointerup', link, { pointerType });
      assert.deepEqual(
        app.navigations,
        [],
        'scrolls and incomplete gestures cannot navigate',
      );
      const click = app.dispatch('click', link, { pointerType });
      assert.equal(click.defaultPrevented, false);
      assert.deepEqual(app.navigations, ['/@jin']);
      assert.deepEqual(app.imperativeNavigations, []);
    } finally {
      app.dispose();
    }
  }
});

test('transient body/html blur during a pending mobile tap preserves the result, while normal blur still dismisses', () => {
  for (const nextTarget of ['body', 'documentElement'] as const) {
    const app = harness();
    try {
      app.focus();
      const link = app.link();
      app.dispatch('pointerdown', link);
      app.dispatch('pointerup', link);
      app.dispatch('blur', app.input(), { relatedTarget: app[nextTarget] });
      assert.equal(
        app.open(),
        true,
        `${nextTarget} is not a user-selected outside control`,
      );
      assert.equal(link.connected, true);
      app.dispatch('click', link);
      assert.deepEqual(app.navigations, ['/@jin']);
      app.focus();
      app.dispatch('blur', app.input(), { relatedTarget: app[nextTarget] });
      assert.equal(
        app.open(),
        false,
        'keyboard dismissal without a pending result tap still closes',
      );
    } finally {
      app.dispose();
    }
  }
});

test('touch-only Safari fallback preserves the tap until click and touchcancel releases it without navigation', () => {
  for (const cancel of [false, true]) {
    const app = harness();
    try {
      app.focus();
      const link = app.link();
      app.dispatch('touchstart', link);
      if (cancel) {
        app.dispatch('touchcancel', link);
        app.dispatch('blur', app.input(), { relatedTarget: app.body });
        assert.equal(app.open(), false);
        assert.deepEqual(app.navigations, []);
      } else {
        const mouse = app.dispatch('mousedown', link);
        assert.equal(
          mouse.defaultPrevented,
          true,
          'compatibility mousedown cannot blur the input',
        );
        app.dispatch('blur', app.input(), { relatedTarget: app.body });
        assert.equal(link.connected, true);
        const click = app.dispatch('click', link);
        assert.equal(click.defaultPrevented, false);
        assert.deepEqual(app.navigations, ['/@jin']);
      }
    } finally {
      app.dispose();
    }
  }
});

test('outside touch and Tab invalidate an unfinished mobile activation before body blur', () => {
  for (const exit of ['touch', 'tab']) {
    const app = harness();
    try {
      app.focus();
      const link = app.link();
      app.dispatch('touchstart', link);
      if (exit === 'touch') app.dispatch('touchstart', app.outside);
      else {
        app.dispatch('keydown', app.input(), { key: 'Tab' });
        app.dispatch('blur', app.input(), { relatedTarget: app.body });
      }
      assert.equal(app.open(), false);
      assert.deepEqual(app.navigations, []);
    } finally {
      app.dispose();
    }
  }
});

test('mouse pointer and secondary mousedown retain default link interactions', () => {
  const app = harness();
  try {
    app.focus();
    const link = app.link();
    assert.equal(
      app.dispatch('pointerdown', link, { pointerType: 'mouse' }).defaultPrevented,
      false,
    );
    assert.equal(
      app.dispatch('mousedown', link, { pointerType: 'mouse', button: 2 })
        .defaultPrevented,
      false,
    );
    assert.equal(
      app.dispatch('click', link, { pointerType: 'mouse' }).defaultPrevented,
      false,
    );
    assert.deepEqual(app.navigations, ['/@jin']);
  } finally {
    app.dispose();
  }
});
