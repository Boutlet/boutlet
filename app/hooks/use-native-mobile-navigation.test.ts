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
  const visibilityRoutes: string[] = [];
  const effects: (() => void | (() => void))[] = [];
  let cleanups: (() => void)[] = [];
  const navigate = () => {};
  const root: { lang: string; user: { handle: string } | null } = {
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
    '~/stores/use-login-dialog-store': { openLoginDialog() {} },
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
    visibilityRoutes,
    mount,
    root,
    request: () => window.dispatchEvent(new Event(navigation.REQUEST_MOBILE_BAR_EVENT)),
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
