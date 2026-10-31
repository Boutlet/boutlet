import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';
import { parseFragment } from 'parse5';
import { type ComponentProps, useContext } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { Link, MemoryRouter } from 'react-router';
import { cn } from 'tailwind-variants';
import ts from 'typescript';

import { ComposeIcon } from '~/components/icons/compose-icon';
import { NotificationIcon } from '~/components/icons/notification-icon';
import { UserIcon } from '~/components/icons/user-icon';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import { createUiTranslator, type UiLanguage, uiLanguage } from '~/lib/i18n/translate';
import { notificationUnreadCountKey } from '~/lib/notifications/notifications.types';
import { userProfilePath } from '~/lib/users/user-profile.types';

import { SideMenuUiContext, type SideMenuVariant } from './side-menu-ui-context';

type ItemProps = ComponentProps<typeof import('./components/side-menu-item').default>;
type HtmlNode = {
  nodeName: string;
  tagName?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: HtmlNode[];
  parentNode?: HtmlNode;
  value?: string;
};
const labels = {
  ko: { plain: '알림', unread: '알림, 읽지 않은 알림 있음' },
  en: { plain: 'Notifications', unread: 'Notifications, Unread notifications' },
  ja: { plain: '通知', unread: '通知, 未読の通知あり' },
};
const languages = ['ko', 'en', 'ja'] as const;
const variants = ['sidebar', 'drawer'] as const;

function loadComponent<T>(url: URL, mocks: Record<string, unknown>): T {
  const source = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected component dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports as T;
}

// Execute both production components; stub only their shell/router/data dependencies.
const actualItem = loadComponent<typeof import('./components/side-menu-item')>(
  new URL('./components/side-menu-item.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    'react-router': { Link },
    'tailwind-variants': { cn },
  },
).default;

function attribute(node: HtmlNode, name: string) {
  return node.attrs?.find((entry) => entry.name === name)?.value;
}
function descendants(node: HtmlNode): HtmlNode[] {
  return [node, ...(node.childNodes ?? []).flatMap(descendants)];
}
function accessibleText(node: HtmlNode): string {
  if (attribute(node, 'aria-hidden') === 'true') return '';
  const explicit = attribute(node, 'aria-label');
  if (explicit) return explicit;
  if (node.nodeName === '#text') return node.value ?? '';
  return (node.childNodes ?? []).map(accessibleText).join('');
}
function isHidden(node: HtmlNode): boolean {
  return (
    attribute(node, 'aria-hidden') === 'true' ||
    (!!node.parentNode && isHidden(node.parentNode))
  );
}
function findNotification(html: string, language: UiLanguage, tagName = 'button') {
  const tree = parseFragment(html) as unknown as HtmlNode;
  const node = descendants(tree).find(
    (entry) =>
      entry.tagName === tagName &&
      accessibleText(entry).startsWith(labels[language].plain),
  );
  assert.ok(node, `Missing ${language} notification ${tagName}`);
  return node;
}
function indicators(node: HtmlNode) {
  return descendants(node).filter(
    (entry) => attribute(entry, 'data-unread-indicator') !== undefined,
  );
}

function fixture({
  language = 'ko',
  count,
  user = { id: 'viewer', handle: 'viewer' },
  pathname = '/explore',
}: {
  language?: UiLanguage;
  count?: number;
  user?: { id: string; handle: string } | null;
  pathname?: string;
} = {}) {
  const client = new QueryClient();
  const key = notificationUnreadCountKey(user?.id ?? 'stale-viewer');
  if (count !== undefined) client.setQueryData(key, count);
  const captured: ItemProps[] = [];
  const hookCalls: { viewerId: string | null; enabled: boolean }[] = [];
  const navigation: string[] = [];
  const contexts: SideMenuVariant[] = [];
  const cacheWrites: string[] = [];
  let loginCalls = 0;
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type === 'added' || event.type === 'removed' || event.type === 'updated')
      cacheWrites.push(event.type);
  });
  function CapturedItem(props: ItemProps) {
    captured.push(props);
    const ActualItem = actualItem;
    return <ActualItem {...props} />;
  }
  function Navigation() {
    contexts.push(useContext(SideMenuUiContext).variant);
    return null;
  }
  const Content = loadComponent<typeof import('./side-menu-content')>(
    new URL('./side-menu-content.tsx', import.meta.url),
    {
      'react/jsx-runtime': jsxRuntime,
      'react-router': {
        useLocation: () => ({ pathname }),
        useNavigate: () => (destination: string) => navigation.push(destination),
      },
      'tailwind-variants': { cn },
      '~/components/icons': { ComposeIcon, NotificationIcon, UserIcon },
      '~/components/svg/logo.svg?react': { default: () => null },
      '~/hooks/use-root-loader-data': { default: () => ({ lang: language, user }) },
      '~/lib/i18n': { uiLanguage, useUiTranslation: () => createUiTranslator(language) },
      '~/lib/i18n/site-path': { getLocalizedSitePath },
      '~/lib/notifications/use-notification-unread-count': {
        useNotificationUnreadCount: (
          viewerId: string | null,
          options?: { enabled?: boolean },
        ) => {
          hookCalls.push({ viewerId, enabled: options?.enabled ?? false });
          // A stale anonymous result deliberately challenges the component's auth guard.
          return {
            data: client.getQueryData(
              viewerId ? notificationUnreadCountKey(viewerId) : key,
            ),
          };
        },
      },
      '~/lib/users/user-profile.types': { userProfilePath },
      '~/stores/use-login-dialog-store': {
        openLoginDialog: () => {
          loginCalls++;
        },
      },
      './components/side-menu-item': { default: CapturedItem },
      './components/side-menu-navigation': { default: Navigation },
      './components/side-menu-profile': { default: () => null },
      './components/side-menu-settings': { default: () => null },
      './side-menu-ui-context': { SideMenuUiContext },
    },
  ).default;
  return {
    client,
    key,
    hookCalls,
    navigation,
    contexts,
    cacheWrites,
    get loginCalls() {
      return loginCalls;
    },
    render: (variant: SideMenuVariant) => {
      captured.length = 0;
      return renderToStaticMarkup(<Content variant={variant} />);
    },
    notificationAction: () => {
      const item = captured.find((entry) => entry.icon === NotificationIcon);
      assert.ok(item?.onClick);
      return item.onClick;
    },
    dispose: () => {
      unsubscribe();
      client.clear();
    },
  };
}

test('Sidebar and Drawer hide the indicator for unknown/zero counts and show it for real unread counts', () => {
  for (const variant of variants) {
    for (const count of [undefined, 0, 1, 25]) {
      const f = fixture({ count });
      try {
        const notification = findNotification(f.render(variant), 'ko');
        assert.equal(indicators(notification).length, count > 0 ? 1 : 0);
        assert.equal(
          accessibleText(notification),
          count > 0 ? labels.ko.unread : labels.ko.plain,
        );
        assert.deepEqual(f.hookCalls, [{ viewerId: 'viewer', enabled: false }]);
        assert.deepEqual(f.contexts, [variant]);
        assert.deepEqual(f.cacheWrites, []);
      } finally {
        f.dispose();
      }
    }
  }
});

test('Sidebar and Drawer brand links target the confirmed UI locale directly', () => {
  for (const language of languages)
    for (const variant of variants) {
      const f = fixture({ language });
      try {
        assert.match(
          f.render(variant),
          new RegExp(`href="/${language}"[^>]*aria-label=`),
        );
      } finally {
        f.dispose();
      }
    }
});

test('anonymous Sidebar and Drawer never expose a stale account unread count', () => {
  for (const variant of variants) {
    const f = fixture({ user: null, count: 9 });
    try {
      const notification = findNotification(f.render(variant), 'ko');
      assert.equal(indicators(notification).length, 0);
      assert.equal(accessibleText(notification), labels.ko.plain);
      assert.deepEqual(f.hookCalls, [{ viewerId: null, enabled: false }]);
      f.notificationAction()({} as Parameters<NonNullable<ItemProps['onClick']>>[0]);
      assert.equal(f.loginCalls, 1);
      assert.deepEqual(f.navigation, []);
      assert.equal(f.client.getQueryData(f.key), 9);
      assert.deepEqual(f.cacheWrites, []);
    } finally {
      f.dispose();
    }
  }
});

test('every locale announces unread status once and keeps the dot on the active notification route', () => {
  for (const language of languages) {
    for (const variant of variants) {
      const f = fixture({ language, count: 3, pathname: '/notifications' });
      try {
        const notification = findNotification(f.render(variant), language);
        assert.equal(accessibleText(notification), labels[language].unread);
        assert.equal(attribute(notification, 'aria-current'), 'page');
        assert.equal(indicators(notification).length, 1);
        assert.equal(
          descendants(notification).filter(
            (node) => attribute(node, 'class') === 'sr-only',
          ).length,
          1,
        );
      } finally {
        f.dispose();
      }
    }
  }
});

test('the bell and six-pixel brand indicator are decorative, static, and use the Sidebar/Drawer surface ring', () => {
  for (const variant of variants) {
    const f = fixture({ count: 1 });
    try {
      const html = f.render(variant);
      const notification = findNotification(html, 'ko');
      const icon = descendants(notification).find((node) => node.tagName === 'svg');
      assert.ok(icon);
      assert.ok(isHidden(icon));
      assert.equal(attribute(icon, 'focusable'), 'false');
      const [indicator] = indicators(notification);
      assert.ok(isHidden(indicator));
      assert.equal(accessibleText(indicator), '');
      const classes = attribute(indicator, 'class').split(/\s+/);
      for (const token of [
        'absolute',
        '-top-0.5',
        '-right-0.5',
        'size-1.5',
        'bg-brand',
        'ring-2',
      ])
        assert.ok(classes.includes(token), `Missing indicator requirement ${token}`);
      assert.ok(!classes.some((token) => /animate|transition/.test(token)));
      assert.ok(classes.includes('ring-[var(--side-menu-surface,var(--bui-surface))]'));
      assert.ok(
        html.includes(
          variant === 'drawer'
            ? '[--side-menu-surface:var(--bui-surface-raised)]'
            : '[--side-menu-surface:var(--bui-surface)]',
        ),
      );
    } finally {
      f.dispose();
    }
  }
});

test('shared count changes clear/reintroduce the indicator without hiding active-page semantics', () => {
  for (const variant of variants) {
    const f = fixture({ count: 2, pathname: '/notifications' });
    try {
      assert.equal(indicators(findNotification(f.render(variant), 'ko')).length, 1);
      f.client.setQueryData(f.key, 0);
      const read = findNotification(f.render(variant), 'ko');
      assert.equal(indicators(read).length, 0);
      assert.equal(accessibleText(read), labels.ko.plain);
      assert.equal(attribute(read, 'aria-current'), 'page');
      f.client.setQueryData(f.key, 1);
      assert.equal(indicators(findNotification(f.render(variant), 'ko')).length, 1);
    } finally {
      f.dispose();
    }
  }
});

test('opening either menu and clicking notifications only navigates; neither acknowledges or mutates unread state', () => {
  const f = fixture({ count: 5 });
  try {
    for (const variant of variants) {
      f.render(variant);
      f.notificationAction()({} as Parameters<NonNullable<ItemProps['onClick']>>[0]);
      assert.equal(f.client.getQueryData(f.key), 5);
      assert.equal(indicators(findNotification(f.render(variant), 'ko')).length, 1);
    }
    assert.deepEqual(f.navigation, ['/notifications', '/notifications']);
    assert.equal(f.loginCalls, 0);
    assert.deepEqual(f.cacheWrites, []);
    assert.ok(f.hookCalls.every((call) => !call.enabled));
  } finally {
    f.dispose();
  }
});

test('SideMenuItem Link preserves the same unread accessible name, decorative dot and active-page semantics', () => {
  const Item = actualItem;
  for (const language of languages) {
    const ui = createUiTranslator(language);
    for (const unread of [false, true]) {
      const html = renderToStaticMarkup(
        <MemoryRouter initialEntries={['/notifications']}>
          <Item
            href="/notifications"
            icon={NotificationIcon}
            label={ui('shell.notifications_e29d1')}
            indicatorLabel={unread ? ui('shell.unreadNotifications') : undefined}
            isActive
          />
        </MemoryRouter>,
      );
      const link = findNotification(html, language, 'a');
      assert.equal(attribute(link, 'href'), '/notifications');
      assert.equal(attribute(link, 'aria-current'), 'page');
      assert.equal(
        accessibleText(link),
        unread ? labels[language].unread : labels[language].plain,
      );
      assert.equal(indicators(link).length, unread ? 1 : 0);
      if (unread) assert.ok(isHidden(indicators(link)[0]));
    }
  }
});
