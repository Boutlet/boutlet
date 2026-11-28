import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createPushGeneration,
  hasNativePushBridge,
  parseNativePushEvent,
  pushNotificationPath,
  sendPushAction,
} from './push-bridge';

test('older browsers without randomUUID still receive valid non-authentication generations', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'crypto', original);
    else Reflect.deleteProperty(globalThis, 'crypto');
  });
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
  assert.match(
    createPushGeneration(),
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

test('capabilities require the exact injected protocol/helper and the main frame', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const fake: any = { __BOUTLET_PUSH_PROTOCOL__: 1, __BOUTLET_PUSH__: () => true };
  fake.top = fake;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: fake });
  assert.equal(hasNativePushBridge(), true);
  assert.equal(sendPushAction('context', {}), true);
  fake.top = {};
  assert.equal(hasNativePushBridge(), false);
  fake.top = fake;
  fake.__BOUTLET_PUSH_PROTOCOL__ = 2;
  assert.equal(hasNativePushBridge(), false);
});

test('invalid event metadata never enters the registration/tap lifecycle', () => {
  const notification = {
    type: 'notification',
    generation: '00000000-0000-4000-8000-000000000001',
    notificationId: 'cuid',
    eventId: 'uuid',
    interaction: 'tap',
  };
  assert.deepEqual(parseNativePushEvent(notification), notification);
  for (const change of [
    { generation: 'invalid' },
    { notificationId: '../../api' },
    { interaction: 'click' },
  ])
    assert.equal(parseNativePushEvent({ ...notification, ...change }), null);
  assert.equal(parseNativePushEvent(null), null);
});

test('tap URLs come only from safe server-resolved content routes', () => {
  assert.equal(pushNotificationPath('/posts/abc#comment'), '/posts/abc#comment');
  assert.equal(pushNotificationPath('/channels/ai'), '/channels/ai');
  for (const value of [
    '//evil.example',
    'https://evil.example',
    '/auth/google',
    '/api/users',
    '/\\evil.example',
    '/posts/a\n',
    '/settings',
  ])
    assert.equal(pushNotificationPath(value), '/notifications');
});

test('failure metadata can render configuration feedback but never supplies a registration scope', () => {
  const event = {
    type: 'state',
    generation: '00000000-0000-4000-8000-000000000001',
    supported: true,
    installationId: '',
    projectId: '',
    environment: 'PRODUCTION',
    platform: 'IOS',
    permissionStatus: 'UNKNOWN',
    canAskAgain: false,
    error: 'configuration',
  };
  assert.deepEqual(parseNativePushEvent(event), event);
  assert.equal(parseNativePushEvent({ ...event, error: undefined }), null);
});

test('activity push destinations allow only validated private-list state and target identities', () => {
  for (const path of [
    '/activity?submissionId=s_1',
    '/activity?rewardId=r-2',
    '/activity?season=season-0&status=results&page=2',
  ])
    assert.equal(pushNotificationPath(path), path);
  for (const path of [
    '/activity?submissionId=a&rewardId=b',
    '/activity?submissionId=../secret',
    '/activity?rewardId=x&rewardId=y',
    '/activity?userId=someone',
    '/activity?returnTo=https://evil.test',
    '/activity/admin',
    '//evil.test/activity',
  ])
    assert.equal(pushNotificationPath(path), '/notifications');
});
