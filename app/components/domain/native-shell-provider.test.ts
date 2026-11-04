import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import ts from 'typescript';

import { getLanguageTargetPath } from '~/lib/i18n/language-target';
import { getHomePathLanguage, getLocalizedSitePath } from '~/lib/i18n/site-path';
import { createUiTranslator } from '~/lib/i18n/translate';
import * as protocol from '~/lib/native/native-shell';
import {
  PUSH_CATEGORY_KINDS,
  PUSH_NOTIFICATION_KINDS,
} from '~/lib/notifications/push.api';

import { logoutCopy } from './auth/logout-copy';

function harness() {
  const saved = ['window', 'document', 'HTMLElement'].map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  class Element {
    inert = false;
    style = { overflow: 'auto' };
    isConnected = true;
    focus() {}
    blur() {}
  }
  const viewport = new Element();
  const browser = new EventTarget() as EventTarget & Record<string, unknown>;
  const messages: { action: string; payload: Record<string, unknown> }[] = [];
  browser.top = browser;
  browser.location = { href: 'https://www.boutlet.io/@alice' };
  browser.history = { state: { idx: 1 } };
  browser.__boutletNativeShell = {
    protocol: 1,
    send: (value: (typeof messages)[number]) => {
      messages.push(value);
      return true;
    },
  };
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: browser },
    document: {
      configurable: true,
      value: { getElementById: () => viewport, activeElement: null },
    },
    HTMLElement: { configurable: true, value: Element },
  });
  let root: {
    lang: string;
    currency: string;
    boutletApp: boolean;
    user: { id: string; handle: string; displayName: string; currentAvatar: null } | null;
  } = {
    lang: 'ko',
    currency: 'USD',
    boutletApp: true,
    user: {
      id: 'secret-id-alice',
      handle: 'alice',
      displayName: 'Alice',
      currentAvatar: null,
    },
  };
  const location = { pathname: '/@alice', search: '', hash: '', key: 'entry-profile' };
  const navigations: unknown[] = [];
  const preferenceSteps: string[] = [];
  const navigate = async (target: unknown) => {
    preferenceSteps.push(`navigate:${target}`);
    navigations.push(target);
  };
  const revalidator = {
    revalidate: async () => {
      preferenceSteps.push('revalidate');
    },
  };
  let push = {
    available: true,
    viewerId: root.user!.id as string | null,
    native: { permissionStatus: 'GRANTED', supported: true },
    preferences: PUSH_NOTIFICATION_KINDS.map((kind) => ({
      kind,
      inAppEnabled: true,
      mobilePushEnabled: true,
    })),
    busy: false,
    error: false,
  };
  const categoryWrites: { category: string; enabled: boolean }[] = [];
  let permissionRequests = 0;
  let failCategory = false;
  let clearCategoryError = false;
  const pushController = {
    getSnapshot: () => push,
    setEnabled: async (enabled: boolean) => {
      push = {
        ...push,
        preferences: push.preferences.map((item) => ({
          ...item,
          mobilePushEnabled: enabled,
        })),
      };
    },
    setCategoryEnabled: async (
      category: keyof typeof PUSH_CATEGORY_KINDS,
      enabled: boolean,
    ) => {
      categoryWrites.push({ category, enabled });
      if (failCategory) {
        push = { ...push, error: true };
        if (clearCategoryError)
          queueMicrotask(() => {
            push = { ...push, error: false };
          });
        throw new Error('category-write-failed');
      }
      push = {
        ...push,
        error: false,
        preferences: push.preferences.map((item) => ({
          ...item,
          mobilePushEnabled: PUSH_CATEGORY_KINDS[category].some(
            (kind) => kind === item.kind,
          )
            ? enabled
            : item.mobilePushEnabled,
        })),
      };
    },
    sync() {},
    async requestPermission() {
      permissionRequests++;
    },
    openSettings() {},
  };
  const loginStates: boolean[] = [];
  const switchStates: boolean[] = [];
  let uuid = 0;
  const generation = () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, '0')}`;
  const slots: {
    value?: unknown;
    deps?: unknown[];
    cleanup?: () => void;
    setter?: (value: unknown) => void;
  }[] = [];
  let cursor = 0;
  let dirty = true;
  const effects: (() => void)[] = [];
  const same = (a: unknown[] | undefined, b: unknown[]) =>
    !!a && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const memo = (compute: () => unknown, deps: unknown[]) => {
    const slot = slots[cursor++] ?? (slots[cursor - 1] = {});
    if (!same(slot.deps, deps)) {
      slot.value = compute();
      slot.deps = deps;
    }
    return slot.value;
  };
  const ui = createUiTranslator('ko');
  const commitTheme = async () => {};
  let failSave = false;
  const mocks: Record<string, unknown> = {
    react: {
      createContext: () => ({ Provider: 'Provider' }),
      useContext: () => null,
      useMemo: memo,
      useCallback: (callback: () => unknown, deps: unknown[]) =>
        memo(() => callback, deps),
      useRef: (value: unknown) => {
        const slot = slots[cursor++] ?? (slots[cursor - 1] = {});
        if (!slot.value) slot.value = { current: value };
        return slot.value;
      },
      useState: (initial: unknown) => {
        const slot = slots[cursor++] ?? (slots[cursor - 1] = {});
        if (!slot.setter) {
          slot.value = initial;
          slot.setter = (next) => {
            const value = typeof next === 'function' ? next(slot.value) : next;
            if (!Object.is(value, slot.value)) {
              slot.value = value;
              dirty = true;
            }
          };
        }
        return [slot.value, slot.setter];
      },
      useEffect: (run: () => (() => void) | undefined, deps: unknown[]) => {
        const slot = slots[cursor++] ?? (slots[cursor - 1] = {});
        if (same(slot.deps, deps)) return;
        slot.deps = deps;
        effects.push(() => {
          slot.cleanup?.();
          slot.cleanup = run();
        });
      },
    },
    'react/jsx-runtime': {
      jsx: (type: unknown, props: unknown) => ({ type, props }),
      jsxs: (type: unknown, props: unknown) => ({ type, props }),
    },
    'react-router': {
      useLocation: () => location,
      useNavigate: () => navigate,
      useRevalidator: () => revalidator,
    },
    '~/common/config': {
      Language: { EN: 'en', JA: 'ja', KO: 'ko' },
      Currency: { USD: 'USD', JPY: 'JPY', KRW: 'KRW' },
    },
    '~/components/domain/auth/logout-copy': { logoutCopy },
    '~/components/domain/auth/logout-dialog': { LogoutDialog: 'LogoutDialog' },
    '~/components/domain/notifications/native-push-provider': {
      useNativePush: () => ({ snapshot: push, controller: pushController }),
    },
    '~/hooks/use-root-loader-data': { __esModule: true, default: () => root },
    '~/hooks/use-theme': {
      Theme: { light: 'light', dark: 'dark' },
      useTheme: () => ['light', () => {}, commitTheme],
    },
    '~/lib/i18n': { uiLanguage: (value: string) => value, useUiTranslation: () => ui },
    '~/lib/i18n/language-target': { getLanguageTargetPath },
    '~/lib/i18n/site-path': { getHomePathLanguage, getLocalizedSitePath },
    '~/lib/lists/list-session': {
      LIST_SESSION_RESET_EVENT: 'boutlet:list-session-reset',
    },
    '~/lib/native/native-shell': protocol,
    '~/lib/native/native-shell-settings': {
      saveNativeShellPreference: async (kind: string) => {
        preferenceSteps.push(`save:${kind}`);
        if (failSave) throw new Error('offline');
      },
      waitForNativePreference: (promise: Promise<unknown>) => promise,
    },
    '~/lib/native/push-bridge': { createPushGeneration: generation },
    '~/lib/notifications/push.api': { PUSH_CATEGORY_KINDS },
    '~/lib/users/user-profile.types': {
      userProfilePath: (handle: string) => `/@${handle}`,
    },
    '~/stores/use-login-dialog-store': {
      openLoginDialog() {
        loginStates.push(viewport.inert);
      },
      openAccountSwitchDialog() {
        switchStates.push(viewport.inert);
      },
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./native-shell-provider.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const module = {
    exports: {} as {
      NativeShellProvider: (props: unknown) => {
        props: { value: { available: boolean; open: (surface: string) => boolean } };
      };
    },
  };
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert.ok(mocks[name], name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const layouts: (() => void)[] = [];
  let parentViewer = root.user?.id ?? null;
  let parentResets = 0;
  let parentCommits = 0;
  const rootModule = { exports: {} as { default: (props: unknown) => unknown } };
  const rootSource = ts.transpileModule(
    readFileSync(new URL('../../root.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const rootMocks: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => [
        typeof initial === 'function' ? initial() : initial,
        () => {},
      ],
      useEffect: () => {},
      useLayoutEffect: (run: () => void) => layouts.push(run),
    },
    'react/jsx-runtime': mocks['react/jsx-runtime'],
    'react-router': { useRevalidator: () => revalidator },
    './hooks/use-media-query': { useMobileQuery: () => false },
    './hooks/use-user-activity': { useUserActivity: () => {} },
    './lib/query-client': { getQueryClient: () => ({}) },
    './lib/lists/list-session': {
      setListSession: (_client: unknown, value: { viewerId: string | null }) => {
        parentCommits++;
        if (parentViewer !== value.viewerId) {
          parentResets++;
          browser.dispatchEvent(new Event('boutlet:list-session-reset'));
        }
        parentViewer = value.viewerId;
      },
    },
  };
  new Function(
    'require',
    'module',
    'exports',
    rootSource.replaceAll('import.meta', '({ env: {} })'),
  )((name: string) => rootMocks[name] ?? {}, rootModule, rootModule.exports);
  let tree: ReturnType<typeof module.exports.NativeShellProvider>;
  const render = (beforePassive?: () => void) => {
    for (let count = 0; count < 30; count++) {
      dirty = false;
      cursor = 0;
      tree = module.exports.NativeShellProvider({ children: null });
      beforePassive?.();
      while (effects.length) effects.shift()!();
      if (!dirty) return;
    }
    throw new Error('provider did not settle');
  };
  const flush = async () => {
    await new Promise<void>((resolve) => setImmediate(resolve));
    render();
  };
  const snapshot = () =>
    messages.filter((message) => message.action === 'state').at(-1)!
      .payload as unknown as protocol.ShellSnapshot;
  const event = (name: string, detail: unknown) =>
    browser.dispatchEvent(new CustomEvent(name, { detail }));
  render();
  return {
    viewport,
    messages,
    categoryWrites,
    permissionRequests: () => permissionRequests,
    loginStates,
    switchStates,
    failCategory: (clearSharedError = false) => {
      failCategory = true;
      clearCategoryError = clearSharedError;
    },
    location,
    navigations,
    preferenceSteps,
    setRootLanguage: (language: string) => {
      root = { ...root, lang: language };
    },
    setHistoryIndex: (index: number) => {
      browser.history = { state: { idx: index } };
    },
    snapshot,
    render,
    flush,
    event,
    parentResets: () => parentResets,
    commitVerifiedRoot: () => {
      const previousCommits = parentCommits;
      rootModule.exports.default({ loaderData: root });
      render(() => {
        while (layouts.length) layouts.shift()!();
      });
      assert.ok(
        parentCommits > previousCommits,
        'verified parent session must commit in layout phase before child passive restoration',
      );
    },
    open: (surface: string) => tree.props.value.open(surface),
    setRootUser: (handle: string | null) => {
      root = {
        ...root,
        user: handle
          ? {
              id: `secret-id-${handle}`,
              handle,
              displayName: handle,
              currentAvatar: null,
            }
          : null,
      };
      push.viewerId = root.user?.id ?? null;
      dirty = true;
    },
    failSave: () => {
      failSave = true;
    },
    dispose: () => {
      slots.forEach((slot) => slot.cleanup?.());
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    },
  };
}

test('native back uses real history and otherwise returns directly to the current locale home once', async () => {
  const app = harness();
  try {
    for (const language of ['en', 'ja', 'ko']) {
      app.setRootLanguage(language);
      app.setHistoryIndex(0);
      for (const pathname of ['/', `/${language}`, `/${language}/`]) {
        app.location.pathname = pathname;
        app.render();
        app.event('boutlet:native-shell-back', {});
        await app.flush();
        assert.deepEqual(app.navigations, [], pathname);
      }
      app.location.pathname = '/posts/post';
      app.render();
      app.event('boutlet:native-shell-back', {});
      await app.flush();
      assert.deepEqual(app.navigations, [`/${language}`]);
      app.navigations.length = 0;
      app.setHistoryIndex(1);
      app.location.pathname = `/${language}`;
      app.render();
      app.event('boutlet:native-shell-back', {});
      await app.flush();
      assert.deepEqual(app.navigations, [-1]);
      app.navigations.length = 0;
    }
  } finally {
    app.dispose();
  }
});

test('native home language settings save before direct locale navigation without revalidating the old home', async () => {
  for (const pathname of ['/', '/ko', '/ko/']) {
    const app = harness();
    try {
      app.location.pathname = pathname;
      app.location.search = '?type=ARTICLE';
      app.location.hash = '#feed';
      app.render();
      const snapshot = app.snapshot();
      app.event(protocol.NATIVE_SHELL_ACTION, {
        routeKey: snapshot.routeKey,
        sessionKey: snapshot.sessionKey,
        requestId: 'home-language',
        id: 'set-language',
        value: 'ja',
      });
      assert.deepEqual(app.navigations, []);
      await app.flush();
      assert.deepEqual(app.preferenceSteps, [
        'save:language',
        'navigate:/ja?type=ARTICLE#feed',
      ]);
      assert.deepEqual(app.navigations, ['/ja?type=ARTICLE#feed']);
    } finally {
      app.dispose();
    }
  }
});

test('provider sends public display data, accepts only current scoped actions and resets after account changes', async () => {
  const app = harness();
  try {
    const first = app.snapshot();
    assert.equal(first.viewer?.handle, 'alice');
    assert.equal(JSON.stringify(first).includes('secret-id'), false);
    assert.equal(first.push.ready, true);
    assert.equal(app.open('profile-menu'), true);
    const base = { routeKey: first.routeKey, sessionKey: first.sessionKey };
    app.event(protocol.NATIVE_SHELL_ACTION, { ...base, requestId: 'one', id: 'wallets' });
    await app.flush();
    assert.deepEqual(app.navigations, ['/@alice/accounts']);
    app.event(protocol.NATIVE_SHELL_ACTION, { ...base, requestId: 'one', id: 'wallets' });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...base,
      routeKey: 'old',
      requestId: 'two',
      id: 'wallets',
    });
    await app.flush();
    assert.equal(app.navigations.length, 1);
    app.event('boutlet:list-session-reset', null);
    app.render();
    assert.equal(app.open('profile-menu'), false);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...base,
      requestId: 'three',
      id: 'wallets',
    });
    await app.flush();
    assert.equal(app.navigations.length, 1);
    app.setRootUser('bob');
    app.render();
    const second = app.snapshot();
    assert.notEqual(second.sessionKey, first.sessionKey);
    assert.equal(second.viewer?.handle, 'bob');
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...base,
      requestId: 'four',
      id: 'wallets',
    });
    await app.flush();
    assert.equal(app.navigations.length, 1);
  } finally {
    app.dispose();
  }
});

test('native surfaces lock the web viewport without changing padding and release on close or route commit', () => {
  const app = harness();
  try {
    const first = app.snapshot();
    const scope = {
      routeKey: first.routeKey,
      sessionKey: first.sessionKey,
      surface: 'profile-menu',
    };
    app.event(protocol.NATIVE_SHELL_OPENED, scope);
    assert.equal(app.viewport.inert, true);
    assert.equal(app.viewport.style.overflow, 'hidden');
    app.event(protocol.NATIVE_SHELL_CLOSED, { ...scope, sessionKey: 'old' });
    assert.equal(app.viewport.inert, true);
    app.event(protocol.NATIVE_SHELL_CLOSED, scope);
    assert.equal(app.viewport.inert, false);
    assert.equal(app.viewport.style.overflow, 'auto');
    app.event(protocol.NATIVE_SHELL_OPENED, scope);
    app.location.key = 'home-entry';
    app.location.pathname = '/';
    app.render();
    assert.equal(app.viewport.inert, false);
    assert.equal(app.viewport.style.overflow, 'auto');
  } finally {
    app.dispose();
  }
});

test('failed settings saves return a bounded generic failure instead of success', async () => {
  const app = harness();
  try {
    app.failSave();
    const current = app.snapshot();
    app.event(protocol.NATIVE_SHELL_ACTION, {
      routeKey: current.routeKey,
      sessionKey: current.sessionKey,
      requestId: 'save-failure',
      id: 'set-currency',
      value: 'KRW',
    });
    await app.flush();
    const result = app.messages.find(
      (message) =>
        message.action === 'result' && message.payload.requestId === 'save-failure',
    );
    assert.equal(result?.payload.ok, false);
    assert.equal(result?.payload.error, 'ACTION_FAILED');
    assert.equal(app.snapshot().push.busy, false);
  } finally {
    app.dispose();
  }
});

test('verified root layout reset precedes child restoration during account switches and session expiry', () => {
  const app = harness();
  try {
    const alice = app.snapshot();
    app.setRootUser('bob');
    app.commitVerifiedRoot();
    const bob = app.snapshot();
    assert.equal(app.parentResets(), 1);
    assert.equal(bob.viewer?.handle, 'bob');
    assert.notEqual(bob.sessionKey, alice.sessionKey);
    assert.equal(app.open('main-menu'), true);
    app.event('boutlet:list-session-reset', null);
    app.render();
    assert.equal(
      app.open('main-menu'),
      false,
      'an explicit reset cannot restore stale root data',
    );
    app.setRootUser('bob');
    app.commitVerifiedRoot();
    assert.equal(app.snapshot().viewer?.handle, 'bob');
    assert.notEqual(app.snapshot().sessionKey, bob.sessionKey);
    assert.equal(app.open('main-menu'), true);
    app.setRootUser(null);
    app.commitVerifiedRoot();
    const expired = app.snapshot();
    assert.equal(app.parentResets(), 2);
    assert.equal(expired.viewer, null);
    assert.equal(expired.push.ready, false);
    assert.equal(expired.push.authenticated, false);
    assert.equal(
      app.open('main-menu'),
      true,
      'verified signed-out state keeps public navigation usable',
    );
    assert.equal(app.open('profile-menu'), false);
    app.event('boutlet:list-session-reset', null);
    app.render();
    assert.equal(app.open('main-menu'), false);
    app.setRootUser(null);
    app.commitVerifiedRoot();
    assert.equal(app.snapshot().viewer, null);
    assert.notEqual(app.snapshot().sessionKey, expired.sessionKey);
    assert.equal(
      app.open('main-menu'),
      true,
      'a verified anonymous root commit also resumes public navigation',
    );
  } finally {
    app.dispose();
  }
});

test('native device-permission action requires the settings surface and leaves saved categories unchanged', async () => {
  const app = harness();
  try {
    const first = app.snapshot();
    assert.equal(first.push.permissionRequestAvailable, true);
    const scope = { routeKey: first.routeKey, sessionKey: first.sessionKey };
    const request = (requestId: string, changes = {}) =>
      app.event(protocol.NATIVE_SHELL_ACTION, {
        ...scope,
        requestId,
        id: 'push-request-permission',
        ...changes,
      });
    request('closed-permission');
    await app.flush();
    assert.equal(app.permissionRequests(), 0);
    app.event(protocol.NATIVE_SHELL_OPENED, { ...scope, surface: 'push-settings' });
    request('permission-with-value', { value: true });
    request('old-permission', { sessionKey: 'old-account' });
    await app.flush();
    assert.equal(app.permissionRequests(), 0);
    request('permission-request');
    await app.flush();
    assert.equal(app.permissionRequests(), 1);
    assert.deepEqual(app.snapshot().push.categories, first.push.categories);
    assert.equal(app.snapshot().push.enabled, first.push.enabled);
    assert.deepEqual(app.categoryWrites, []);
    assert.equal(
      app.messages.find((message) => message.payload.requestId === 'permission-request')
        ?.payload.ok,
      true,
    );
    request('permission-request');
    await app.flush();
    assert.equal(app.permissionRequests(), 1);
    app.event(protocol.NATIVE_SHELL_CLOSED, { ...scope, surface: 'push-settings' });
    request('after-permission-close');
    await app.flush();
    assert.equal(app.permissionRequests(), 1);
  } finally {
    app.dispose();
  }
});

test('native category actions require the current settings surface and return saved group states', async () => {
  const app = harness();
  try {
    const first = app.snapshot();
    assert.deepEqual(first.push.categories, {
      comments: true,
      mentions: true,
      channels: true,
      recruitments: true,
      rewards: true,
    });
    const scope = { routeKey: first.routeKey, sessionKey: first.sessionKey };
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'not-open',
      id: 'push-comments',
      value: false,
    });
    await app.flush();
    assert.deepEqual(app.categoryWrites, []);
    assert.equal(
      app.messages.find((message) => message.payload.requestId === 'not-open')?.payload
        .ok,
      false,
    );
    app.event(protocol.NATIVE_SHELL_OPENED, { ...scope, surface: 'push-settings' });
    for (const [id, category] of [
      ['push-comments', 'comments'],
      ['push-mentions', 'mentions'],
      ['push-channels', 'channels'],
      ['push-recruitments', 'recruitments'],
      ['push-rewards', 'rewards'],
    ] as const) {
      app.event(protocol.NATIVE_SHELL_ACTION, {
        ...scope,
        requestId: id,
        id,
        value: false,
      });
      await app.flush();
      assert.equal(
        app.messages.find((message) => message.payload.requestId === id)?.payload.ok,
        true,
      );
      assert.equal(app.snapshot().push.categories?.[category], false);
    }
    assert.deepEqual(app.categoryWrites, [
      { category: 'comments', enabled: false },
      { category: 'mentions', enabled: false },
      { category: 'channels', enabled: false },
      { category: 'recruitments', enabled: false },
      { category: 'rewards', enabled: false },
    ]);
    assert.equal(app.snapshot().push.enabled, false);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'push-comments',
      id: 'push-comments',
      value: false,
    });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'bad-boolean',
      id: 'push-comments',
      value: 'false',
    });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      sessionKey: 'old',
      requestId: 'old-account',
      id: 'push-comments',
      value: false,
    });
    await app.flush();
    assert.equal(app.categoryWrites.length, 5);
    app.event(protocol.NATIVE_SHELL_CLOSED, { ...scope, surface: 'push-settings' });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'closed',
      id: 'push-comments',
      value: true,
    });
    await app.flush();
    assert.equal(app.categoryWrites.length, 5);
  } finally {
    app.dispose();
  }
});

test('failed native category saves acknowledge failure and retain confirmed switch values', async () => {
  const app = harness();
  try {
    const current = app.snapshot();
    const scope = { routeKey: current.routeKey, sessionKey: current.sessionKey };
    app.event(protocol.NATIVE_SHELL_OPENED, { ...scope, surface: 'push-settings' });
    app.failCategory();
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'group-failure',
      id: 'push-mentions',
      value: false,
    });
    await app.flush();
    assert.equal(
      app.messages.find((message) => message.payload.requestId === 'group-failure')
        ?.payload.ok,
      false,
    );
    assert.equal(app.snapshot().push.categories?.mentions, true);
    assert.equal(app.snapshot().push.error, true);
  } finally {
    app.dispose();
  }
});

test('a concurrent native refresh clearing shared error cannot turn a failed category action into a success', async () => {
  const app = harness();
  try {
    const current = app.snapshot();
    const scope = { routeKey: current.routeKey, sessionKey: current.sessionKey };
    app.event(protocol.NATIVE_SHELL_OPENED, { ...scope, surface: 'push-settings' });
    app.failCategory(true);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'group-refresh-race',
      id: 'push-comments',
      value: false,
    });
    await app.flush();
    assert.equal(
      app.snapshot().push.error,
      false,
      'the native refresh has cleared the shared flag',
    );
    assert.equal(
      app.messages.find((message) => message.payload.requestId === 'group-refresh-race')
        ?.payload.ok,
      false,
    );
    assert.equal(app.snapshot().push.categories?.comments, true);
  } finally {
    app.dispose();
  }
});

test('guest login opens the existing dialog after native close and ignores duplicates, stale sessions and authenticated requests', async () => {
  const app = harness();
  try {
    assert.equal(app.snapshot().loginAvailable, false);
    app.setRootUser(null);
    app.commitVerifiedRoot();
    const guest = app.snapshot();
    assert.equal(guest.loginAvailable, true);
    assert.equal(
      guest.mainMenu.some((item) => item.id === 'login'),
      false,
      'legacy native apps keep their known menu IDs',
    );
    const scope = { routeKey: guest.routeKey, sessionKey: guest.sessionKey };
    const opened = { ...scope, surface: 'main-menu' };
    app.event(protocol.NATIVE_SHELL_OPENED, opened);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'before-close',
      id: 'login',
    });
    await app.flush();
    assert.deepEqual(app.loginStates, []);
    app.event(protocol.NATIVE_SHELL_CLOSED, opened);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'login',
      id: 'login',
    });
    await app.flush();
    assert.deepEqual(
      app.loginStates,
      [false],
      'dialog opens only after web viewport is interactive again',
    );
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'login',
      id: 'login',
    });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'value',
      id: 'login',
      value: '/other',
    });
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      sessionKey: 'old',
      requestId: 'stale',
      id: 'login',
    });
    await app.flush();
    assert.equal(app.loginStates.length, 1);
    app.setRootUser('alice');
    app.commitVerifiedRoot();
    const signedIn = app.snapshot();
    assert.equal(signedIn.loginAvailable, false);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      routeKey: signedIn.routeKey,
      sessionKey: signedIn.sessionKey,
      requestId: 'signed-in',
      id: 'login',
    });
    await app.flush();
    assert.equal(app.loginStates.length, 1);
  } finally {
    app.dispose();
  }
});

test('native account switching requires an authenticated current session and a closed native surface', async () => {
  const app = harness();
  try {
    const current = app.snapshot();
    const scope = { routeKey: current.routeKey, sessionKey: current.sessionKey };
    const surface = { ...scope, surface: 'profile-menu' };
    app.event(protocol.NATIVE_SHELL_OPENED, surface);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'switch-open',
      id: 'switch-account',
    });
    await app.flush();
    assert.deepEqual(app.switchStates, []);
    app.event(protocol.NATIVE_SHELL_CLOSED, surface);
    app.event(protocol.NATIVE_SHELL_ACTION, {
      ...scope,
      requestId: 'switch-closed',
      id: 'switch-account',
    });
    await app.flush();
    assert.deepEqual(app.switchStates, [false]);
    assert.deepEqual(app.loginStates, []);
    app.setRootUser(null);
    app.commitVerifiedRoot();
    const guest = app.snapshot();
    app.event(protocol.NATIVE_SHELL_ACTION, {
      routeKey: guest.routeKey,
      sessionKey: guest.sessionKey,
      requestId: 'guest-switch',
      id: 'switch-account',
    });
    await app.flush();
    assert.deepEqual(app.switchStates, [false]);
  } finally {
    app.dispose();
  }
});
