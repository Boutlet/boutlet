import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import * as navigation from '~/lib/native/mobile-navigation';
import { userProfilePath } from '~/lib/users/user-profile.types';

function harness() {
  const window = new EventTarget();
  const location = { pathname: '/', key: 'first' };
  const reported = { current: 'home' as navigation.MobileTab };
  const messages: navigation.MobileTab[] = [];
  const navigations: string[] = [];
  const state = { loginRequests: 0 };
  const visibilityRoutes: string[] = [];
  const effects: (() => void | (() => void))[] = [];
  let cleanups: (() => void)[] = [];
  const navigate = (destination: string) => {
    navigations.push(destination);
  };
  const root: { lang: string | undefined; user: { handle: string } | null } = {
    lang: 'ko',
    user: { handle: 'alice' },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./use-native-mobile-navigation.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    },
  ).outputText;
  const exports = {} as { useNativeMobileNavigation: () => void };
  const mocks: Record<string, unknown> = {
    react: {
      useRef: () => reported,
      useEffect: (effect: () => void | (() => void)) => effects.push(effect),
    },
    'react-router': { useNavigate: () => navigate, useLocation: () => location },
    '~/hooks/use-native-mobile-bar-visibility': {
      useNativeMobileBarVisibility: (_key: string, pathname: string) =>
        visibilityRoutes.push(pathname),
    },
    '~/hooks/use-root-loader-data': { __esModule: true, default: () => root },
    '~/hooks/use-theme': { useTheme: () => ['light'] },
    '~/lib/native/mobile-navigation': {
      ...navigation,
      postMobileBarReady: (tab: navigation.MobileTab) => messages.push(tab),
    },
    '~/lib/users/user-profile.types': { userProfilePath },
    '~/stores/use-login-dialog-store': {
      openLoginDialog() {
        state.loginRequests++;
      },
    },
  };
  runInNewContext(source, {
    exports,
    window,
    require: (id: string) => {
      assert.ok(mocks[id], id);
      return mocks[id];
    },
  });
  const mount = (pathname: string, previous: navigation.MobileTab) => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    reported.current = previous;
    location.pathname = pathname;
    location.key += '-next';
    exports.useNativeMobileNavigation();
    while (effects.length) {
      const cleanup = effects.shift()!();
      if (cleanup) cleanups.push(cleanup);
    }
  };
  return {
    messages,
    navigations,
    state,
    visibilityRoutes,
    mount,
    root,
    request: () => window.dispatchEvent(new Event(navigation.REQUEST_MOBILE_BAR_EVENT)),
    select: (tab: navigation.MobileTab) =>
      window.dispatchEvent(
        new CustomEvent(navigation.SELECT_MOBILE_TAB_EVENT, { detail: { tab } }),
      ),
    dispose: () => cleanups.forEach((cleanup) => cleanup()),
  };
}

test('compose replaces every previous tab and readiness replay reports profile on direct entry and refresh', () => {
  const app = harness();
  try {
    for (const pathname of [
      '/compose',
      '/compose/',
      '/compose?draft=1',
      '/compose/?channel=news#editor',
    ]) {
      for (const previous of navigation.MOBILE_TABS) {
        app.mount(pathname, previous);
        assert.equal(app.messages.at(-1), 'profile');
        app.request();
        assert.equal(app.messages.at(-1), 'profile');
        assert.equal(
          app.visibilityRoutes.at(-1),
          pathname,
          'keep the existing keyboard/scroll visibility hook active',
        );
      }
    }
    app.root.user = null;
    app.mount('/compose', 'home');
    assert.equal(app.messages.at(-1), 'profile');
    app.mount('/posts/42/edit', 'channels');
    assert.equal(
      app.messages.at(-1),
      'channels',
      'post edit retains its existing previous-tab behavior',
    );
  } finally {
    app.dispose();
  }
});

test('native home selection navigates directly to the finalized root UI language', () => {
  const app = harness();
  try {
    for (const language of ['en', 'ja', 'ko']) {
      app.root.lang = language;
      app.mount('/explore', 'explore');
      app.select('home');
      assert.equal(app.navigations.at(-1), `/${language}`);
      assert.equal(app.messages.at(-1), 'home');
    }
    for (const language of [undefined, '', 'fr-FR']) {
      app.root.lang = language;
      app.mount('/channels', 'channels');
      app.select('home');
      assert.equal(app.navigations.at(-1), '/en');
    }
    assert.equal(app.state.loginRequests, 0);
  } finally {
    app.dispose();
  }
});

test('retapping a localized home, including its trailing slash, does not add history', () => {
  const app = harness();
  try {
    for (const language of ['en', 'ja', 'ko']) {
      app.root.lang = language;
      for (const pathname of [`/${language}`, `/${language}/`]) {
        app.mount(pathname, 'channels');
        assert.equal(app.messages.at(-1), 'home');
        const before = app.navigations.length;
        app.select('home');
        app.select('home');
        assert.equal(app.navigations.length, before);
        assert.equal(app.messages.at(-1), 'home');
      }
    }
    app.root.lang = 'ko';
    app.mount('/posts/example/en', 'explore');
    app.select('home');
    assert.deepEqual(app.navigations, ['/ko']);
    app.mount('/ko', 'home');
    app.select('home');
    assert.deepEqual(app.navigations, ['/ko']);
  } finally {
    app.dispose();
  }
});

test('a home in a different UI language resolves to the finalized language rather than the current prefix', () => {
  const app = harness();
  try {
    app.root.lang = 'ja';
    app.mount('/ko', 'home');
    app.select('home');
    assert.deepEqual(app.navigations, ['/ja']);
    app.root.lang = 'en';
    app.mount('/', 'home');
    app.select('home');
    assert.deepEqual(app.navigations, ['/ja', '/en']);
  } finally {
    app.dispose();
  }
});

test('guest notification and profile tabs keep login gating while public tabs retain their destinations', () => {
  const app = harness();
  try {
    app.root.user = null;
    app.root.lang = 'ko';
    app.mount('/explore', 'explore');
    const reports = app.messages.length;
    app.select('notifications');
    app.select('profile');
    assert.equal(app.state.loginRequests, 2);
    assert.deepEqual(app.navigations, []);
    assert.equal(app.messages.length, reports);
    assert.equal(app.messages.at(-1), 'explore');
    app.select('home');
    app.select('channels');
    assert.deepEqual(app.navigations, ['/ko', '/channels']);
    app.mount('/ko', 'home');
    app.select('explore');
    assert.equal(app.navigations.at(-1), '/explore');
    app.root.user = { handle: 'alice' };
    app.mount('/ko', 'home');
    app.select('notifications');
    app.select('profile');
    assert.deepEqual(app.navigations.slice(-2), ['/notifications', '/@alice']);
    assert.equal(app.state.loginRequests, 2);
  } finally {
    app.dispose();
  }
});
