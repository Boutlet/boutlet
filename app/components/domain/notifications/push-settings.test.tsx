import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { BellIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { uiLanguage } from '~/lib/i18n';
import type { NativePushState } from '~/lib/native/push-bridge';
import type { PushSnapshot } from '~/lib/native/push-controller';
import en from '~/locales/en/notifications/push.json';
import ja from '~/locales/ja/notifications/push.json';
import ko from '~/locales/ko/notifications/push.json';

const copies = { en, ja, ko };
const allowedPermissions = ['GRANTED', 'PROVISIONAL', 'EPHEMERAL'] as const;

type ButtonProps = {
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
};
type Call = { action: 'setEnabled'; enabled: boolean } | { action: 'sync' | 'settings' };

const preferences = (enabled: boolean) => [
  { kind: 'POST_MENTION' as const, inAppEnabled: true, mobilePushEnabled: enabled },
  { kind: 'COMMENT_REPLIED' as const, inAppEnabled: true, mobilePushEnabled: false },
];
const nativeState = (overrides: Partial<NativePushState> = {}): NativePushState => ({
  type: 'state',
  generation: '00000000-0000-4000-8000-000000000001',
  supported: true,
  installationId: '11111111-1111-4111-8111-111111111111',
  projectId: '22222222-2222-4222-8222-222222222222',
  environment: 'PRODUCTION',
  platform: 'IOS',
  permissionStatus: 'GRANTED',
  canAskAgain: false,
  expoToken: 'ExpoPushToken[fixture]',
  ...overrides,
});
const { outputText } = ts.transpileModule(
  readFileSync(new URL('./push-settings.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

/** Exercise the real component with native snapshots, without a bridge or permission request. */
function fixture(
  overrides: Partial<PushSnapshot> = {},
  language: keyof typeof copies = 'ko',
  controllerAvailable = true,
) {
  const snapshot: PushSnapshot = {
    available: true,
    viewerId: 'viewer',
    native: nativeState(),
    preferences: preferences(false),
    busy: false,
    error: false,
    ...overrides,
  };
  const buttons: ButtonProps[] = [];
  const calls: Call[] = [];
  const controller = {
    setEnabled: async (enabled: boolean) => {
      calls.push({ action: 'setEnabled', enabled });
    },
    sync: () => calls.push({ action: 'sync' }),
    openSettings: () => calls.push({ action: 'settings' }),
  };
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    'lucide-react': { BellIcon },
    '~/components/ui/primitives/button': {
      Button: (props: ButtonProps) => {
        buttons.push(props);
        return (
          <button
            type="button"
            className={props.className}
            aria-label={props['aria-label']}
            disabled={props.disabled}
            aria-busy={props.loading || undefined}
          >
            {props.children}
          </button>
        );
      },
    },
    '~/lib/i18n': { uiLanguage },
    '~/locales/en/notifications/push.json': { default: en },
    '~/locales/ja/notifications/push.json': { default: ja },
    '~/locales/ko/notifications/push.json': { default: ko },
    './native-push-provider': {
      useNativePush: () => ({
        controller: controllerAvailable ? controller : null,
        snapshot,
      }),
    },
  };
  const module = { exports: {} as typeof import('./push-settings') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const html = renderToStaticMarkup(
    <module.exports.PushSettings language={language} viewerId="viewer" />,
  );
  return {
    html,
    buttons,
    calls,
    copy: copies[language],
    button: (label: string) => {
      const button = buttons.find(
        (item) => item.children === label || item['aria-label'] === label,
      );
      assert.ok(button, `Missing button: ${label}`);
      return button;
    },
  };
}

function assertNoConfirmedState(html: string, copy = ko) {
  assert.ok(!html.includes(copy.enabledState));
  assert.ok(!html.includes(copy.disabledState));
}

test('push settings remain hidden without native capability, the viewer, or a controller', () => {
  for (const overrides of [{ available: false }, { viewerId: 'other' }]) {
    const f = fixture(overrides);
    assert.equal(f.html, '');
    assert.equal(f.buttons.length, 0);
  }
  assert.equal(fixture({}, 'ko', false).html, '');
});

test('permitted native states show a compact enabled setting and preserve explicit opt-out', () => {
  for (const permissionStatus of allowedPermissions) {
    const f = fixture({
      preferences: preferences(true),
      native: nativeState({ permissionStatus }),
    });
    assert.ok(f.html.includes(f.copy.enabledState));
    assert.doesNotMatch(f.html, /<h2|rounded-2xl|border-border-subtle/);
    assert.ok(!f.html.includes(f.copy.description));
    assert.equal(f.buttons.length, 1);
    const button = f.button(f.copy.disableShort);
    assert.equal(button['aria-label'], f.copy.disable);
    button.onClick();
    assert.deepEqual(f.calls, [{ action: 'setEnabled', enabled: false }]);
  }
});

test('normal disabled settings stay compact in every locale without requiring a push token', () => {
  for (const language of ['en', 'ja', 'ko'] as const) {
    for (const permissionStatus of allowedPermissions) {
      const f = fixture(
        { native: nativeState({ permissionStatus, expoToken: undefined }) },
        language,
      );
      assert.ok(f.html.includes(f.copy.disabledState));
      assert.doesNotMatch(f.html, /<h2|rounded-2xl|border-border-subtle/);
      assert.equal(f.buttons.length, 1);
      const button = f.button(f.copy.enableShort);
      assert.equal(button['aria-label'], f.copy.enable);
      assert.match(button.className, /h-11 d:h-8/);
      button.onClick();
      assert.deepEqual(f.calls, [{ action: 'setEnabled', enabled: true }]);
    }
  }
});

test('initial permission setup retains its explanation and requests on even if already opted in', () => {
  for (const enabled of [false, true]) {
    const f = fixture({
      preferences: preferences(enabled),
      native: nativeState({ permissionStatus: 'NOT_DETERMINED', expoToken: undefined }),
    });
    assert.match(f.html, /<h2/);
    assert.ok(f.html.includes(f.copy.description));
    assertNoConfirmedState(f.html);
    f.button(f.copy.enable).onClick();
    assert.deepEqual(f.calls, [{ action: 'setEnabled', enabled: true }]);
  }
});

test('unconfirmed native state shows loading with a sync recovery instead of an on/off claim', () => {
  for (const enabled of [false, true]) {
    for (const native of [
      null,
      nativeState({ permissionStatus: 'UNKNOWN', expoToken: undefined }),
    ]) {
      const f = fixture({ preferences: preferences(enabled), native });
      assert.ok(f.html.includes(f.copy.loading));
      assertNoConfirmedState(f.html);
      f.button(f.copy.retry).onClick();
      assert.deepEqual(f.calls, [{ action: 'sync' }]);
      assert.ok(!f.buttons.some((button) => button.children === f.copy.enable));
    }
  }
});

test('server opt-in and permission alone do not advertise enabled before a token exists', () => {
  const f = fixture({
    preferences: preferences(true),
    native: nativeState({ expoToken: undefined }),
  });
  assertNoConfirmedState(f.html);
  assert.ok(f.html.includes(f.copy.loading));
  f.button(f.copy.retry).onClick();
  f.button(f.copy.disable).onClick();
  assert.deepEqual(f.calls, [
    { action: 'sync' },
    { action: 'setEnabled', enabled: false },
  ]);
});

test('initial preference loading never invents a disabled setting and retains recovery', () => {
  const f = fixture({ preferences: null });
  assertNoConfirmedState(f.html);
  assert.ok(f.html.includes(f.copy.loading));
  assert.equal(f.buttons.length, 1);
  f.button(f.copy.retry).onClick();
  assert.deepEqual(f.calls, [{ action: 'sync' }]);
});

test('denied permission points to device settings without requesting permission again', () => {
  for (const enabled of [false, true]) {
    for (const canAskAgain of [false, true]) {
      const f = fixture({
        preferences: preferences(enabled),
        native: nativeState({
          permissionStatus: 'DENIED',
          canAskAgain,
          expoToken: undefined,
        }),
      });
      assert.ok(f.html.includes(f.copy.denied));
      assertNoConfirmedState(f.html);
      assert.ok(!f.buttons.some((button) => button.children === f.copy.enable));
      f.button(f.copy.openSettings).onClick();
      assert.deepEqual(f.calls, [{ action: 'settings' }]);
      if (enabled) {
        f.button(f.copy.disable).onClick();
        assert.deepEqual(f.calls.at(-1), { action: 'setEnabled', enabled: false });
      }
    }
  }
});

test('unsupported builds retain update guidance and allow an existing preference to be disabled', () => {
  for (const enabled of [false, true]) {
    const f = fixture({
      preferences: preferences(enabled),
      native: nativeState({ supported: false, expoToken: undefined }),
    });
    assert.ok(f.html.includes(f.copy.unavailable));
    assertNoConfirmedState(f.html);
    assert.ok(!f.buttons.some((button) => button.children === f.copy.enable));
    if (enabled) {
      f.button(f.copy.disable).onClick();
      assert.deepEqual(f.calls, [{ action: 'setEnabled', enabled: false }]);
    }
  }
});

test('errors retain sync recovery along with permission-specific guidance and actions', () => {
  for (const native of [
    nativeState(),
    nativeState({ permissionStatus: 'DENIED' }),
    nativeState({ supported: false }),
    null,
  ]) {
    const f = fixture({ preferences: preferences(true), native, error: true });
    assertNoConfirmedState(f.html);
    assert.match(f.html, /role="alert"/);
    assert.ok(f.html.includes(f.copy.error));
    f.button(f.copy.retry).onClick();
    assert.deepEqual(f.calls, [{ action: 'sync' }]);
    f.button(f.copy.disable);
    if (native?.permissionStatus === 'DENIED') {
      assert.ok(f.html.includes(f.copy.denied));
      f.button(f.copy.openSettings);
    }
    if (native?.supported === false) assert.ok(f.html.includes(f.copy.unavailable));
  }
});

test('a retained native error cannot become a confirmed enabled setting after preference reload', () => {
  const f = fixture({
    preferences: preferences(true),
    error: false,
    native: nativeState({ error: 'registration_failed' }),
  });
  assertNoConfirmedState(f.html);
  assert.match(f.html, /role="alert"/);
  f.button(f.copy.retry).onClick();
  assert.deepEqual(f.calls, [{ action: 'sync' }]);
});

test('a normal setting stays one row while changing and reports loading instead of a confirmed state', () => {
  for (const enabled of [false, true]) {
    const f = fixture({ preferences: preferences(enabled), busy: true });
    assertNoConfirmedState(f.html);
    assert.ok(f.html.includes(f.copy.loading));
    assert.match(f.html, /aria-busy="true"/);
    assert.doesNotMatch(f.html, /<h2/);
    assert.equal(f.buttons.length, 1);
    assert.equal(f.buttons[0].disabled, true);
    assert.equal(f.buttons[0].loading, true);
  }
});

test('expanded setting actions use touch-sized buttons and block repeat actions while busy', () => {
  const f = fixture({
    preferences: preferences(true),
    native: nativeState({ permissionStatus: 'NOT_DETERMINED', expoToken: undefined }),
    busy: true,
  });
  assert.ok(f.buttons.length > 0);
  for (const button of f.buttons) {
    assert.match(button.className, /h-11 d:h-8/);
    assert.equal(button.disabled, true);
  }
});
