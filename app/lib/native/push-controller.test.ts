import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PUSH_NOTIFICATION_KINDS,
  type PushApi,
  PushApiError,
} from '../notifications/push.api';
import type { NativePushState, PushAction } from './push-bridge';
import { NativePushController } from './push-controller';

const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
const prefs = (enabled = false) =>
  PUSH_NOTIFICATION_KINDS.map((kind) => ({
    kind,
    inAppEnabled: true,
    mobilePushEnabled: enabled,
  }));
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function harness(overrides: Partial<PushApi> = {}) {
  const actions: { action: PushAction; payload: any }[] = [];
  const registrations: { viewerId: string; locale: string }[] = [];
  const revoked: string[] = [];
  const refreshed: string[] = [];
  const navigated: string[] = [];
  let enabled = false;
  let sequence = 0;
  const api: PushApi = {
    preferences: async () => prefs(enabled),
    setPreference: async (_viewer, next) => {
      enabled = next;
      return prefs(next);
    },
    register: async (viewerId, _state, locale) => {
      registrations.push({ viewerId, locale });
      return { id: 'device', bindingVersion: 1, isActive: true };
    },
    revoke: async (binding) => {
      revoked.push(binding.id);
    },
    revokeInstallation: async (viewerId) => {
      revoked.push(`installation:${viewerId}`);
    },
    resolve: async () => '/posts/owned-post',
    ...overrides,
  };
  const controller = new NativePushController({
    api,
    send: (action, payload) => {
      actions.push({ action, payload });
      return true;
    },
    uuid: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
    refresh: async (viewer) => {
      refreshed.push(viewer);
    },
    navigate: (path) => {
      navigated.push(path);
    },
  });
  const generation = () =>
    actions.filter((item) => item.action === 'context').at(-1)?.payload.generation;
  const state = (changes: Partial<NativePushState> = {}): NativePushState => ({
    type: 'state',
    generation: generation(),
    supported: true,
    installationId: '11111111-1111-4111-8111-111111111111',
    projectId: '22222222-2222-4222-8222-222222222222',
    environment: 'PRODUCTION',
    platform: 'IOS',
    permissionStatus: 'GRANTED',
    canAskAgain: false,
    expoToken: 'ExpoPushToken[token]',
    ...changes,
  });
  return {
    controller,
    actions,
    registrations,
    revoked,
    refreshed,
    navigated,
    generation,
    state,
  };
}

test('browsers/older apps do not load preferences, register tokens, or ask permission', async () => {
  let calls = 0;
  const h = harness({
    preferences: async () => {
      calls++;
      return prefs();
    },
  });
  h.controller.setContext('A', 'ko');
  h.controller.activate(false);
  await flush();
  assert.equal(calls, 0);
  assert.equal(h.actions.length, 0);
  assert.equal(h.controller.getSnapshot().available, false);
  h.controller.dispose();
});

test('permission request is explicit opt-in; existing preferences only request silent registration', async () => {
  const h = harness();
  h.controller.setContext('A', 'ko');
  h.controller.activate(true);
  await flush();
  assert.equal(
    h.actions.some((item) => item.action === 'register'),
    false,
  );
  await h.controller.setEnabled(true);
  assert.deepEqual(h.actions.at(-1), {
    action: 'register',
    payload: { generation: h.generation(), prompt: true },
  });
  h.controller.receive(h.state());
  await flush();
  assert.deepEqual(h.registrations, [{ viewerId: 'A', locale: 'ko' }]);
  await h.controller.setEnabled(false);
  assert.deepEqual(h.revoked, ['device']);
  assert.ok(h.controller.getSnapshot().preferences?.every((item) => item.inAppEnabled));
  h.controller.dispose();
});

test('cold-start denied permission revokes the installation without obtaining an Expo token', async () => {
  const h = harness({ preferences: async () => prefs(true) });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  h.controller.receive(h.state({ permissionStatus: 'DENIED', expoToken: undefined }));
  await flush();
  assert.ok(h.revoked.includes('installation:A'));
  assert.equal(h.registrations.length, 0);
  assert.ok(
    h.actions
      .filter((item) => item.action === 'register')
      .every((item) => item.payload.prompt === false),
  );
  h.controller.dispose();
});

test('late A events and resolve responses cannot register/navigate/ack for B', async () => {
  const delayed = deferred<string>();
  const h = harness({
    preferences: async () => prefs(true),
    resolve: () => delayed.promise,
  });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  const oldState = h.state();
  h.controller.receive({
    type: 'notification',
    generation: h.generation(),
    eventId: 'eventA',
    notificationId: 'notificationA',
    interaction: 'tap',
  });
  h.controller.setContext('B', 'ja');
  h.controller.receive(oldState);
  delayed.resolve('/posts/private-A');
  await flush();
  assert.deepEqual(h.registrations, []);
  assert.deepEqual(h.navigated, []);
  assert.equal(
    h.actions.some((item) => item.action === 'ack'),
    false,
  );
  assert.equal(h.controller.getSnapshot().viewerId, 'B');
  h.controller.dispose();
});

test('foreground receipt only refreshes current viewer; taps resolve owned URLs and deduplicate', async () => {
  const h = harness({ preferences: async () => prefs(true) });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  const event = {
    type: 'notification' as const,
    generation: h.generation(),
    eventId: 'one',
    notificationId: 'note',
    interaction: 'received' as const,
  };
  h.controller.receive(event);
  await flush();
  assert.deepEqual(h.refreshed, ['A']);
  assert.deepEqual(h.navigated, []);
  assert.equal(
    h.actions.some((item) => item.action === 'ack'),
    false,
  );
  h.controller.receive({ ...event, interaction: 'tap' });
  h.controller.receive({ ...event, interaction: 'tap' });
  await flush();
  assert.deepEqual(h.navigated, ['/posts/owned-post']);
  assert.equal(h.actions.filter((item) => item.action === 'ack').length, 1);
  h.controller.dispose();
});

test('unavailable/deleted destinations fall back; external targets never navigate out of app', async () => {
  for (const resolve of [
    async () => 'https://evil.example',
    async () => {
      throw new PushApiError('PUSH_REQUEST_FAILED', 404);
    },
  ]) {
    const h = harness({ resolve });
    h.controller.setContext('A', 'en');
    h.controller.activate(true);
    h.controller.receive({
      type: 'notification',
      generation: h.generation(),
      eventId: 'one',
      notificationId: 'note',
      interaction: 'tap',
    });
    await flush();
    assert.deepEqual(h.navigated, ['/notifications']);
    assert.equal(h.actions.filter((item) => item.action === 'ack').length, 1);
    h.controller.dispose();
  }
});

test('transient resolve failure leaves the tap unacknowledged and allows a retry', async () => {
  let attempts = 0;
  const h = harness({
    resolve: async () => {
      attempts += 1;
      if (attempts === 1) throw new PushApiError('PUSH_REQUEST_FAILED', 503);
      return '/posts/retried';
    },
  });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  const event = {
    type: 'notification' as const,
    generation: h.generation(),
    eventId: 'retry',
    notificationId: 'note',
    interaction: 'tap' as const,
  };
  h.controller.receive(event);
  await flush();
  assert.deepEqual(h.navigated, []);
  assert.equal(
    h.actions.some((item) => item.action === 'ack'),
    false,
  );
  h.controller.receive(event);
  await flush();
  assert.deepEqual(h.navigated, ['/posts/retried']);
  assert.equal(h.actions.filter((item) => item.action === 'ack').length, 1);
  h.controller.dispose();
});

test('foreground sync renews a same-token binding at a bounded interval', async (t) => {
  const originalNow = Date.now;
  let now = 100_000;
  Date.now = () => now;
  t.after(() => {
    Date.now = originalNow;
  });
  const h = harness({ preferences: async () => prefs(true) });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  h.controller.receive(h.state());
  await flush();
  h.controller.sync();
  await flush();
  assert.equal(h.registrations.length, 1);
  now += 60_001;
  h.controller.sync();
  await flush();
  assert.equal(h.registrations.length, 2);
  h.controller.dispose();
});

test('auth reset suspends immediately; later token events cannot resurrect logged-out registration', async () => {
  const h = harness({ preferences: async () => prefs(true) });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  const state = h.state();
  h.controller.suspend();
  h.controller.receive(state);
  await h.controller.setEnabled(true);
  await flush();
  assert.equal(h.registrations.length, 0);
  assert.equal(h.actions.at(-1)?.payload.authenticated, false);
  h.controller.dispose();
});

test('locale changes update the device registration without another OS prompt', async () => {
  const h = harness({ preferences: async () => prefs(true) });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  h.controller.receive(h.state());
  await flush();
  h.controller.setContext('A', 'ja');
  await flush();
  assert.deepEqual(
    h.registrations.map((item) => item.locale),
    ['en', 'ja'],
  );
  assert.ok(
    h.actions
      .filter((item) => item.action === 'register')
      .every((item) => item.payload.prompt === false),
  );
  h.controller.dispose();
});
