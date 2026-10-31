import assert from 'node:assert/strict';
import test from 'node:test';

import {
  hasNativeMobileBarBridge,
  isMobileTab,
  isPostDetailPathname,
  mobileBarCopy,
  mobileTabFromEvent,
  NOTIFICATION_BADGE_MESSAGE_TYPE,
  pathForMobileTab,
  postMobileBarReady,
  postMobileBarVisibility,
  postNativeNotificationBadge,
  tabForPathname,
} from './mobile-navigation';

test('notification badges send only a validated unread count', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const messages: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      ReactNativeWebView: { postMessage: (message: string) => messages.push(message) },
    },
  });
  try {
    for (const count of [0, 3, Number.MAX_SAFE_INTEGER])
      postNativeNotificationBadge(count);
    for (const invalid of [
      NaN,
      Infinity,
      -1,
      0.5,
      Number.MAX_SAFE_INTEGER + 1,
      '3',
      true,
      null,
      undefined,
    ])
      postNativeNotificationBadge(invalid as number);
    assert.equal(NOTIFICATION_BADGE_MESSAGE_TYPE, 'boutlet:notification-badge');
    assert.deepEqual(
      messages.map((message) => JSON.parse(message)),
      [
        { type: 'boutlet:notification-badge', unreadCount: 0 },
        { type: 'boutlet:notification-badge', unreadCount: 3 },
        { type: 'boutlet:notification-badge', unreadCount: Number.MAX_SAFE_INTEGER },
      ],
    );
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('notification badge reporting is safe during SSR and without a native bridge', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    Reflect.deleteProperty(globalThis, 'window');
    assert.doesNotThrow(() => postNativeNotificationBadge(2));
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
    assert.doesNotThrow(() => postNativeNotificationBadge(2));
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { ReactNativeWebView: { postMessage: null } },
    });
    assert.doesNotThrow(() => postNativeNotificationBadge(2));
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('accepts only the five tabs the native app injects', () => {
  for (const tab of ['home', 'explore', 'channels', 'notifications', 'profile']) {
    assert.equal(isMobileTab(tab), true);
  }
  assert.equal(isMobileTab('settings'), false);
  assert.equal(isMobileTab(null), false);
});

test('reads a tab only from the native select event', () => {
  assert.equal(
    mobileTabFromEvent(
      new CustomEvent('boutlet:select-mobile-tab', { detail: { tab: 'channels' } }),
    ),
    'channels',
  );
  assert.equal(
    mobileTabFromEvent(
      new CustomEvent('boutlet:select-mobile-tab', { detail: { tab: 'nope' } }),
    ),
    null,
  );
  assert.equal(mobileTabFromEvent(new Event('boutlet:request-mobile-bar')), null);
});

test('maps routes onto the bottom tabs and leaves unrelated routes unassigned', () => {
  assert.equal(tabForPathname('/', null), 'home');
  assert.equal(tabForPathname('/channels', null), 'channels');
  assert.equal(tabForPathname('/channels/btc/', null), 'channels');
  assert.equal(tabForPathname('/notifications', null), 'notifications');
  for (const pathname of ['/activity', '/activity/', '/activity?period=week#summary'])
    assert.equal(tabForPathname(pathname, '/@alice'), 'profile', pathname);
  assert.equal(tabForPathname('/activity', null), 'profile');
  assert.equal(tabForPathname('/activity-log', '/@alice'), null);
  assert.equal(tabForPathname('/activity/history', '/@alice'), null);
  assert.equal(tabForPathname('/@alice', '/@alice'), 'profile');
  assert.equal(tabForPathname('/@alice/block-users', '/@alice'), 'profile');
  assert.equal(tabForPathname('/explore', '/@alice'), 'explore');
  assert.equal(tabForPathname('/explore/topics/art', null), 'explore');
  assert.equal(tabForPathname('/explorers', null), null);
  assert.equal(tabForPathname('/posts/1', null), null);
  assert.equal(tabForPathname('/@someone', '/@alice'), 'home');
});

test('turns a web-action into a path, or null when login is required', () => {
  const user = { handle: 'alice' };
  assert.equal(pathForMobileTab('home', null), '/en');
  assert.equal(pathForMobileTab('channels', null), '/channels');
  assert.equal(pathForMobileTab('explore', null), '/explore');
  assert.equal(pathForMobileTab('notifications', null), null);
  assert.equal(pathForMobileTab('notifications', user), '/notifications');
  assert.equal(pathForMobileTab('profile', null), null);
  assert.equal(pathForMobileTab('profile', user), '/@alice');
  assert.equal(pathForMobileTab('profile', { handle: '@alice' }), '/@alice');
});

test('compose selects the profile tab on direct entry regardless of query, trailing slash or authenticated profile path', () => {
  for (const pathname of [
    '/compose',
    '/compose/',
    '/compose?draft=1',
    '/compose/?channel=tech#editor',
  ]) {
    for (const profilePath of [null, '/@alice', '/@bob'])
      assert.equal(tabForPathname(pathname, profilePath), 'profile', pathname);
  }
  assert.equal(tabForPathname('/composers', '/@alice'), null);
  assert.equal(tabForPathname('/posts/42/edit', '/@alice'), null);
});

test('localized pages map to the same native tabs while non-home destinations stay neutral', () => {
  assert.equal(tabForPathname('/en', null), 'home');
  assert.equal(tabForPathname('/ja/', null), 'home');
  assert.equal(tabForPathname('/ko/channels/btc', null), 'channels');
  assert.equal(tabForPathname('/en/explore', null), 'explore');
  assert.equal(tabForPathname('/ja/explore/topics/art/', null), 'explore');
  assert.equal(pathForMobileTab('home', null), '/en');
  assert.equal(pathForMobileTab('channels', null), '/channels');
  assert.equal(pathForMobileTab('explore', null), '/explore');
  assert.equal(pathForMobileTab('profile', { handle: 'alice' }), '/@alice');
});

test('home destinations use the finalized UI locale with an English fallback', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const user of [null, { handle: 'alice' }])
      assert.equal(pathForMobileTab('home', user, language), `/${language}`);
  }
  for (const [language, expected] of [
    [undefined, '/en'],
    ['', '/en'],
    ['fr-FR', '/en'],
    ['en-GB', '/en'],
    ['JA-jp', '/ja'],
    ['ko-KR', '/ko'],
  ])
    assert.equal(pathForMobileTab('home', null, language), expected);
  for (const language of ['en', 'ja', 'ko', 'unsupported']) {
    assert.equal(pathForMobileTab('explore', null, language), '/explore');
    assert.equal(pathForMobileTab('channels', null, language), '/channels');
    assert.equal(pathForMobileTab('notifications', null, language), null);
    assert.equal(pathForMobileTab('profile', null, language), null);
    assert.equal(
      pathForMobileTab('notifications', { handle: 'alice' }, language),
      '/notifications',
    );
    assert.equal(pathForMobileTab('profile', { handle: 'alice' }, language), '/@alice');
  }
});

test('shares the exact sidebar labels for every supported UI language', () => {
  assert.deepEqual(mobileBarCopy('ko-KR'), {
    language: 'ko',
    labels: {
      home: '홈',
      explore: '탐색',
      channels: '채널',
      notifications: '알림',
      profile: '마이페이지',
    },
  });
  assert.deepEqual(mobileBarCopy('en-GB'), {
    language: 'en',
    labels: {
      home: 'Home',
      explore: 'Explore',
      channels: 'Channels',
      notifications: 'Notifications',
      profile: 'Profile',
    },
  });
  assert.deepEqual(mobileBarCopy('ja-JP'), {
    language: 'ja',
    labels: {
      home: 'ホーム',
      explore: '見つける',
      channels: 'チャンネル',
      notifications: '通知',
      profile: 'プロフィール',
    },
  });
  assert.deepEqual(mobileBarCopy('fr-FR'), mobileBarCopy('en'));
  assert.deepEqual(mobileBarCopy(), mobileBarCopy('en'));
});

test('reports the selected tab, resolved language and current sidebar labels together', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const messages: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      ReactNativeWebView: { postMessage: (message: string) => messages.push(message) },
    },
  });
  try {
    postMobileBarReady('channels', 'ko-KR');
    postMobileBarReady('channels', 'ja-JP');
    postMobileBarReady('profile', 'en-GB');
    assert.deepEqual(
      messages.map((message) => JSON.parse(message)),
      [
        {
          type: 'boutlet:mobile-bar',
          ready: true,
          tab: 'channels',
          ...mobileBarCopy('ko'),
        },
        {
          type: 'boutlet:mobile-bar',
          ready: true,
          tab: 'channels',
          ...mobileBarCopy('ja'),
        },
        {
          type: 'boutlet:mobile-bar',
          ready: true,
          tab: 'profile',
          ...mobileBarCopy('en'),
        },
      ],
    );
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('ready reporting is a no-op during SSR and in ordinary browsers', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    Reflect.deleteProperty(globalThis, 'window');
    assert.doesNotThrow(() => postMobileBarReady('home', 'ko', 'dark'));
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
    assert.doesNotThrow(() => postMobileBarReady('home', 'ja'));
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { ReactNativeWebView: { postMessage: null } },
    });
    assert.doesNotThrow(() => postMobileBarReady('home', 'en'));
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('reports live light/dark changes and omits an unresolved or invalid theme', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const messages: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      ReactNativeWebView: { postMessage: (message: string) => messages.push(message) },
    },
  });
  try {
    postMobileBarReady('explore', 'ko', 'light');
    postMobileBarReady('explore', 'ko', 'dark');
    postMobileBarReady('home', 'en', null);
    postMobileBarReady('home', 'en');
    postMobileBarReady('home', 'en', 'system' as 'light');
    const decoded = messages.map((message) => JSON.parse(message));
    assert.deepEqual(decoded[0], {
      type: 'boutlet:mobile-bar',
      ready: true,
      tab: 'explore',
      ...mobileBarCopy('ko'),
      theme: 'light',
    });
    assert.deepEqual(decoded[1], { ...decoded[0], theme: 'dark' });
    for (const message of decoded.slice(2))
      assert.equal(Object.hasOwn(message, 'theme'), false);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('reports visibility as a strict boolean and is safe without a native bridge', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const messages: string[] = [];
  try {
    Reflect.deleteProperty(globalThis, 'window');
    assert.equal(hasNativeMobileBarBridge(), false);
    assert.doesNotThrow(() => postMobileBarVisibility(true));
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
    assert.equal(hasNativeMobileBarBridge(), false);
    assert.doesNotThrow(() => postMobileBarVisibility(false));
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        ReactNativeWebView: { postMessage: (value: string) => messages.push(value) },
      },
    });
    assert.equal(hasNativeMobileBarBridge(), true);
    postMobileBarVisibility(true);
    postMobileBarVisibility(false);
    postMobileBarVisibility('false' as unknown as boolean);
    assert.deepEqual(
      messages.map((value) => JSON.parse(value)),
      [
        { type: 'boutlet:mobile-bar-visibility', visible: true },
        { type: 'boutlet:mobile-bar-visibility', visible: false },
      ],
    );
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('post detail policy covers direct and localized routes without matching edit or connection lists', () => {
  for (const path of [
    '/posts/p123',
    '/posts/p123/',
    '/posts/p123/ko',
    '/posts/p123/en-GB/',
    '/posts/p123/ja?comment=latest#comments',
    '/POSTS/p123/KO',
    '/posts/id%2Fencoded/en',
    '/%70osts/p123',
    '/posts/p123/%zz',
  ])
    assert.equal(isPostDetailPathname(path), true, path);
  for (const path of [
    '/',
    '/posts',
    '/posts/',
    '/posts//ko',
    '/posts/p123/edit',
    '/posts/p123/EDIT/',
    '/posts/p123/%65dit',
    '/posts/p123/connections',
    '/posts/p123/CONNECTIONS/',
    '/posts/p123/%63onnections',
    '/posts/p123/connections?type=signal',
    '/posts/p123/edit/ko',
    '/posts/p123/ko/comments',
    '/ko/posts/p123',
    '/posts-invalid/p123',
    '/%zz/p123',
    '/@alice',
    '/channels/btc',
  ])
    assert.equal(isPostDetailPathname(path), false, path);
});
