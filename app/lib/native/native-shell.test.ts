import assert from 'node:assert/strict';
import test from 'node:test';

import {
  appHeaderKind,
  hasNativeShell,
  isCurrentShellAction,
  parseShellAction,
  sendNativeShell,
} from './native-shell';

const action = {
  requestId: 'request-1',
  routeKey: 'profile-entry',
  sessionKey: 'session-1',
  id: 'profile-edit' as const,
};
test('native menu actions reject old routes, old accounts and malformed values', () => {
  assert.equal(
    isCurrentShellAction(action, { routeKey: 'profile-entry', sessionKey: 'session-1' }),
    true,
  );
  assert.equal(
    isCurrentShellAction(action, { routeKey: 'home-entry', sessionKey: 'session-1' }),
    false,
  );
  assert.equal(
    isCurrentShellAction(action, { routeKey: 'profile-entry', sessionKey: 'session-2' }),
    false,
  );
  for (const invalid of [
    null,
    [],
    {},
    { ...action, id: 'delete-user-by-id' },
    { ...action, value: {} },
    { ...action, requestId: '' },
    { ...action, routeKey: 'x'.repeat(201) },
  ])
    assert.equal(parseShellAction(invalid), null);
  assert.deepEqual(
    parseShellAction({ ...action, token: 'never-pass', userId: 'private' }),
    action,
  );
});

test('push switch actions accept only explicit booleans', () => {
  for (const id of ['push-enable', 'push-comments', 'push-mentions', 'push-channels']) {
    for (const value of [true, false])
      assert.deepEqual(parseShellAction({ ...action, id, value }), {
        ...action,
        id,
        value,
      });
    for (const value of [undefined, 'true', 'false', 1, null, {}])
      assert.equal(parseShellAction({ ...action, id, value }), null);
  }
});

test('device permission action is distinct from preference toggles and accepts no value', () => {
  const permission = { ...action, id: 'push-request-permission' };
  assert.deepEqual(parseShellAction(permission), permission);
  for (const value of [true, false, 'true', 'settings', 1, null, {}])
    assert.equal(parseShellAction({ ...permission, value }), null);
});

test('app header policy uses web back controls on detail and profile, independent of screen width', () => {
  for (const path of ['/', '/ko', '/en/markets', '/activity', '/bookmarks', '/markets'])
    assert.equal(appHeaderKind(path, 'alice'), 'main', path);
  for (const path of [
    '/explore',
    '/en/explore',
    '/explore/topics/music',
    '/channels',
    '/notifications',
    '/compose',
    '/compose/',
    '/compose?draft=1',
    '/compose/#editor',
  ])
    assert.equal(appHeaderKind(path, 'alice'), 'none', path);
  assert.equal(appHeaderKind('/channels/news', 'alice'), 'channel');
  for (const path of [
    '/posts/42',
    '/posts/42/en',
    '/posts/42/edit',
    '/posts/42/connections',
    '/posts/42/connections/?type=signal',
    '/@bob',
  ])
    assert.equal(appHeaderKind(path, 'alice'), 'back', path);
  assert.equal(appHeaderKind('/@alice', 'alice'), 'profile');
  assert.equal(appHeaderKind('/@alice/block-users', 'alice'), 'profile');
  assert.equal(appHeaderKind('/@alice2', 'alice'), 'back');
  assert.equal(appHeaderKind('/@alice', null), 'back');
});

test('new native menu capability is explicit, scoped to the main frame and safe during SSR', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    Reflect.deleteProperty(globalThis, 'window');
    assert.equal(hasNativeShell(), false);
    assert.equal(sendNativeShell('reset', {}), false);
    const messages: unknown[] = [];
    const value: Record<string, unknown> = {
      __boutletNativeShell: {
        protocol: 1,
        send: (message: unknown) => {
          messages.push(message);
          return true;
        },
      },
    };
    value.top = value;
    Object.defineProperty(globalThis, 'window', { configurable: true, value });
    assert.equal(hasNativeShell(), true);
    assert.equal(sendNativeShell('open', { surface: 'main-menu' }), true);
    assert.deepEqual(messages, [{ action: 'open', payload: { surface: 'main-menu' } }]);
    value.top = {};
    assert.equal(hasNativeShell(), false);
    assert.equal(sendNativeShell('reset', {}), false);
    value.top = value;
    value.__boutletNativeShell = {
      protocol: 0,
      send() {
        throw new Error('must not call');
      },
    };
    assert.equal(hasNativeShell(), false);
    value.__boutletNativeShell = {
      protocol: 1,
      send() {
        throw new Error('bridge unavailable');
      },
    };
    assert.equal(sendNativeShell('reset', {}), false);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('guest login action never accepts an alternate target or value', () => {
  const login = { ...action, id: 'login' as const };
  assert.deepEqual(parseShellAction(login), login);
  for (const value of [true, false, 'url', 1, null, {}])
    assert.equal(parseShellAction({ ...login, value }), null);
});
