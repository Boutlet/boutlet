import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type { ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { createUiTranslator, uiLanguage } from '~/lib/i18n';
import type { PushSnapshot } from '~/lib/native/push-controller';
import en from '~/locales/en/notifications/push.json';
import ja from '~/locales/ja/notifications/push.json';
import ko from '~/locales/ko/notifications/push.json';

const copies = { en, ja, ko };
type ButtonProps = {
  children: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  'aria-label'?: string;
};

test('setup copy describes device push setup without the old trailing opt-in sentence', () => {
  assert.equal(
    ko.description,
    '이 기기에서 푸시 알림을 설정하고 앱 알림으로 소식을 받아보세요.',
  );
  assert.ok(!ko.description.includes('원할 때'));
});

function execute<Exports>(file: string, mocks: Record<string, unknown>): Exports {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  );
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id: string) => mocks[id] ?? {},
    module,
    module.exports,
  );
  return module.exports as Exports;
}

/** Render the production notification page, including its actual native setup prompt. */
function fixture({
  language = 'ko',
  snapshot: overrides = {},
  nativeShell = true,
  controllerAvailable = true,
  rootViewer = 'viewer',
  pageViewer = 'viewer',
}: {
  language?: keyof typeof copies;
  snapshot?: Partial<PushSnapshot>;
  nativeShell?: boolean;
  controllerAvailable?: boolean;
  rootViewer?: string | null;
  pageViewer?: string;
} = {}) {
  const snapshot: PushSnapshot = {
    available: true,
    viewerId: 'viewer',
    preferences: [{ kind: 'POST_MENTION', inAppEnabled: true, mobilePushEnabled: false }],
    native: null,
    busy: false,
    error: false,
    ...overrides,
  };
  const opened: string[] = [];
  const buttons: ButtonProps[] = [];
  const calls: string[] = [];
  const controller = {
    setEnabled: () => calls.push('enable'),
    openSettings: () => calls.push('permission'),
    sync: () => calls.push('sync'),
  };
  const ui = createUiTranslator(language);
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: { useEffect: () => {}, useLayoutEffect: () => {} },
    'react-router': { useRevalidator: () => ({ state: 'idle', revalidate() {} }) },
    '~/components/domain/native-shell-provider': {
      useNativeShell: () => ({
        available: nativeShell,
        open: (surface: string) => {
          opened.push(surface);
          return true;
        },
      }),
    },
    './native-push-provider': {
      useNativePush: () => ({
        controller: controllerAvailable ? controller : null,
        snapshot,
      }),
    },
    '~/components/icons': {
      NotificationIcon: () => <svg aria-hidden="true" />,
      SettingsIcon: () => <svg aria-hidden="true" />,
    },
    '~/components/page-seo': { PageSeo: () => null },
    '~/components/ui/primitives/button': {
      Button: (props: ButtonProps) => {
        buttons.push(props);
        return (
          <button
            type="button"
            disabled={props.disabled}
            aria-label={props['aria-label']}
          >
            {props.children}
          </button>
        );
      },
    },
    '~/lib/i18n': { uiLanguage, useUiTranslation: () => ui },
    '~/locales/en/notifications/push.json': { __esModule: true, default: en },
    '~/locales/ja/notifications/push.json': { __esModule: true, default: ja },
    '~/locales/ko/notifications/push.json': { __esModule: true, default: ko },
    '~/hooks/use-root-loader-data': {
      __esModule: true,
      default: () => ({ user: rootViewer ? { id: rootViewer } : null }),
    },
    '~/stores/use-root-scroll-store': { useRootScrollStore: () => null },
    '~/components/domain/notifications/push-settings': {
      PushSettings: () => <aside data-legacy-push-settings />,
    },
    './components/notification-list': {
      NotificationList: ({
        settings,
        settingsButton,
      }: {
        settings?: ReactNode;
        settingsButton?: ReactNode;
      }) => (
        <div data-notification-list>
          <h1>Notifications</h1>
          {settingsButton}
          {settings}
        </div>
      ),
      NotificationSkeleton: () => <div data-notification-skeleton />,
    },
  };
  const prompt = execute<typeof import('./native-push-setup-prompt')>(
    './native-push-setup-prompt.tsx',
    mocks,
  );
  mocks['~/components/domain/notifications/native-push-setup-prompt'] = prompt;
  const page = execute<{ default: (props: unknown) => ReactNode }>(
    '../../../routes/pages/notifications/notifications.tsx',
    mocks,
  );
  const render = () => {
    buttons.length = 0;
    return renderToStaticMarkup(
      page.default({
        loaderData: {
          language,
          viewerId: pageViewer,
          initialPage: null,
          t: {
            page: {
              title: 'Notifications',
              needLogin: 'Sign in',
              login: 'Sign in',
              loading: 'Loading',
            },
            meta: { title: 'Notifications', description: 'Notifications' },
          },
        },
      }),
    );
  };
  return {
    html: render(),
    render,
    snapshot,
    opened,
    buttons,
    calls,
    copy: copies[language],
  };
}

test('the app notification page explains confirmed OFF settings in all locales and opens native setup without asking permission', () => {
  for (const language of ['ko', 'en', 'ja'] as const) {
    const f = fixture({ language });
    assert.ok(f.html.includes(f.copy.title));
    assert.ok(f.html.includes(f.copy.description));
    assert.ok(f.html.includes(f.copy.setupAction));
    assert.doesNotMatch(f.html, /data-legacy-push-settings/);
    const setup = f.buttons.find((button) => button.children === f.copy.setupAction);
    assert.ok(setup);
    assert.equal(setup.disabled, false);
    setup.onClick?.();
    assert.deepEqual(f.opened, ['push-settings']);
    assert.deepEqual(f.calls, []);
  }
});

test('enabled preferences, loading, missing capability and other-account state do not show a setup prompt', () => {
  for (const options of [
    {
      snapshot: {
        preferences: [
          { kind: 'POST_MENTION' as const, inAppEnabled: true, mobilePushEnabled: true },
        ],
      },
    },
    { snapshot: { preferences: null } },
    { snapshot: { available: false } },
    { snapshot: { viewerId: 'another-viewer' } },
    { nativeShell: false },
    { controllerAvailable: false },
    { rootViewer: 'another-viewer' },
    { rootViewer: null },
  ]) {
    const f = fixture(options);
    assert.ok(!f.html.includes(f.copy.setupAction));
    assert.ok(!f.html.includes(f.copy.description));
  }
  const legacy = fixture({ nativeShell: false });
  assert.match(legacy.html, /data-legacy-push-settings/);
});

test('an OFF setting still offers setup when native permission is unknown, denied or registration has failed', () => {
  for (const native of [
    null,
    { permissionStatus: 'UNKNOWN' },
    { permissionStatus: 'DENIED' },
    { permissionStatus: 'GRANTED', error: 'registration_failed' },
  ]) {
    const f = fixture({
      snapshot: { native: native as PushSnapshot['native'], error: true },
    });
    const setup = f.buttons.find((button) => button.children === f.copy.setupAction);
    assert.ok(setup);
    assert.equal(setup.disabled, false);
    setup.onClick?.();
    assert.deepEqual(f.opened, ['push-settings']);
    assert.deepEqual(f.calls, []);
  }
});

test('saving disables the setup action and confirmed changes remove the prompt without using another session preferences', () => {
  const f = fixture({ snapshot: { busy: true } });
  assert.equal(
    f.buttons.find((button) => button.children === f.copy.setupAction)?.disabled,
    true,
  );
  f.snapshot.busy = false;
  f.snapshot.preferences = [
    { kind: 'POST_MENTION', inAppEnabled: true, mobilePushEnabled: true },
  ];
  assert.ok(!f.render().includes(f.copy.setupAction));
  f.snapshot.preferences = null;
  assert.ok(!f.render().includes(f.copy.setupAction));
  f.snapshot.preferences = [
    { kind: 'POST_MENTION', inAppEnabled: true, mobilePushEnabled: false },
  ];
  f.snapshot.viewerId = 'new-viewer';
  assert.ok(!f.render().includes(f.copy.setupAction));
});
