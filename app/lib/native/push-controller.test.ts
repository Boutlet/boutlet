import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PUSH_CATEGORY_KINDS,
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
    setCategoryPreference: async (_viewer, category, next) =>
      prefs(enabled).map((item) => ({
        ...item,
        mobilePushEnabled: PUSH_CATEGORY_KINDS[category].some(
          (kind) => kind === item.kind,
        )
          ? next
          : item.mobilePushEnabled,
      })),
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

test('device permission opt-in preserves category and account OFF choices without preference writes', async () => {
  for (const enabled of [false, true]) {
    let preferenceWrites = 0;
    const saved = prefs(enabled).map((preference, index) => ({
      ...preference,
      inAppEnabled: index !== 1,
      mobilePushEnabled: enabled && index !== 0,
    }));
    const h = harness({
      preferences: async () => saved,
      setPreference: async () => {
        preferenceWrites++;
        return prefs(true);
      },
      setCategoryPreference: async () => {
        preferenceWrites++;
        return prefs(true);
      },
    });
    try {
      h.controller.setContext('A', 'ko');
      h.controller.activate(true);
      await flush();
      h.controller.receive(
        h.state({
          permissionStatus: 'NOT_DETERMINED',
          canAskAgain: true,
          expoToken: undefined,
        }),
      );
      const generation = h.generation();
      h.actions.length = 0;
      await h.controller.requestPermission();
      await h.controller.requestPermission();
      assert.deepEqual(h.actions, [
        {
          action: 'register',
          payload: { generation, prompt: true },
        },
      ]);
      assert.equal(h.controller.getSnapshot().busy, true);
      h.controller.receive(h.state({ generation }));
      await flush();
      assert.deepEqual(h.controller.getSnapshot().preferences, saved);
      assert.equal(preferenceWrites, 0);
      assert.equal(h.controller.getSnapshot().busy, false);
      assert.equal(h.registrations.length, enabled ? 1 : 0);
    } finally {
      h.controller.dispose();
    }
  }
});

test('denied device permission opens system settings; unavailable or unknown states never prompt', async () => {
  for (const [permissionStatus, canAskAgain, supported, settings] of [
    ['DENIED', false, true, true],
    ['DENIED', true, true, true],
    ['NOT_DETERMINED', false, true, true],
    ['UNKNOWN', false, true, false],
    ['GRANTED', false, true, false],
    ['NOT_DETERMINED', true, false, false],
  ] as const) {
    const h = harness({ preferences: async () => prefs(true) });
    try {
      h.controller.setContext('A', 'ko');
      h.controller.activate(true);
      await flush();
      const generation = h.generation();
      h.controller.receive(
        h.state({ permissionStatus, canAskAgain, supported, expoToken: undefined }),
      );
      h.actions.length = 0;
      await h.controller.requestPermission();
      assert.deepEqual(
        h.actions,
        settings ? [{ action: 'open-settings', payload: { generation } }] : [],
      );
      assert.equal(h.controller.getSnapshot().busy, false);
    } finally {
      h.controller.dispose();
    }
  }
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

test('category writes update confirmed group preferences without altering other groups or in-app settings', async () => {
  let saved = prefs(true).map((item, index) => ({
    ...item,
    inAppEnabled: index % 2 === 0,
  }));
  const writes: { viewer: string; category: string; enabled: boolean }[] = [];
  const h = harness({
    preferences: async () => saved,
    setCategoryPreference: async (viewer, category, enabled) => {
      writes.push({ viewer, category, enabled });
      saved = saved.map((item) => ({
        ...item,
        mobilePushEnabled: PUSH_CATEGORY_KINDS[category].some(
          (kind) => kind === item.kind,
        )
          ? enabled
          : item.mobilePushEnabled,
      }));
      return saved;
    },
  });
  h.controller.setContext('A', 'ko');
  h.controller.activate(true);
  await flush();
  h.controller.receive(h.state());
  await flush();
  const actionsBefore = h.actions.length;
  const registrationsBefore = h.registrations.length;
  const previous = h.controller.getSnapshot().preferences;
  await h.controller.setCategoryEnabled('comments', false);
  assert.deepEqual(writes, [{ viewer: 'A', category: 'comments', enabled: false }]);
  assert.deepEqual(h.controller.getSnapshot().preferences, saved);
  assert.deepEqual(
    saved.map((item) => item.inAppEnabled),
    previous?.map((item) => item.inAppEnabled),
  );
  assert.ok(
    saved
      .filter((item) => !PUSH_CATEGORY_KINDS.comments.some((kind) => kind === item.kind))
      .every((item) => item.mobilePushEnabled),
  );
  assert.equal(
    h.actions.length,
    actionsBefore,
    'category saves never request OS permission',
  );
  assert.equal(h.registrations.length, registrationsBefore);
  assert.deepEqual(h.revoked, []);
  assert.equal(h.controller.getSnapshot().busy, false);
  h.controller.dispose();
});

test('category writes are not optimistic and stay pending through native state refreshes', async () => {
  const delayed = deferred<ReturnType<typeof prefs>>();
  let writes = 0;
  const h = harness({
    preferences: async () => prefs(true),
    setCategoryPreference: async () => {
      writes++;
      return delayed.promise;
    },
  });
  h.controller.setContext('A', 'ko');
  h.controller.activate(true);
  await flush();
  const saving = h.controller.setCategoryEnabled('comments', false);
  assert.equal(h.controller.getSnapshot().busy, true);
  assert.ok(
    h.controller.getSnapshot().preferences?.every((item) => item.mobilePushEnabled),
  );
  h.controller.receive(h.state());
  assert.equal(h.controller.getSnapshot().busy, true);
  await assert.rejects(h.controller.setCategoryEnabled('channels', false), /UNAVAILABLE/);
  await h.controller.setEnabled(false);
  assert.equal(writes, 1);
  delayed.resolve(
    prefs(true).map((item) => ({
      ...item,
      mobilePushEnabled: !PUSH_CATEGORY_KINDS.comments.some((kind) => kind === item.kind),
    })),
  );
  await saving;
  assert.equal(h.controller.getSnapshot().busy, false);
  h.controller.dispose();
});

test('turning the final enabled category off revokes the device and leaves every category off', async () => {
  const h = harness({
    preferences: async () =>
      prefs().map((item) => ({
        ...item,
        mobilePushEnabled: PUSH_CATEGORY_KINDS.channels.some(
          (kind) => kind === item.kind,
        ),
      })),
    setCategoryPreference: async () => prefs(),
  });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  h.controller.receive(h.state());
  await flush();
  const actionsBefore = h.actions.length;
  await h.controller.setCategoryEnabled('channels', false);
  assert.ok(
    h.controller.getSnapshot().preferences?.every((item) => !item.mobilePushEnabled),
  );
  assert.deepEqual(h.revoked, ['device']);
  assert.equal(h.actions.length, actionsBefore);
  await assert.rejects(h.controller.setCategoryEnabled('comments', true), /UNAVAILABLE/);
  h.controller.dispose();
});

test('failed category saves keep confirmed preferences, expose the failure and allow retry', async () => {
  let fail = true;
  const h = harness({
    preferences: async () => prefs(true),
    setCategoryPreference: async () => {
      if (fail) throw new Error('offline');
      return prefs(true).map((item) => ({
        ...item,
        mobilePushEnabled: !PUSH_CATEGORY_KINDS.mentions.some(
          (kind) => kind === item.kind,
        ),
      }));
    },
  });
  h.controller.setContext('A', 'ja');
  h.controller.activate(true);
  await flush();
  await assert.rejects(h.controller.setCategoryEnabled('mentions', false), /offline/);
  assert.equal(h.controller.getSnapshot().error, true);
  assert.equal(h.controller.getSnapshot().busy, false);
  assert.ok(
    h.controller.getSnapshot().preferences?.every((item) => item.mobilePushEnabled),
  );
  fail = false;
  await h.controller.setCategoryEnabled('mentions', false);
  assert.equal(h.controller.getSnapshot().error, false);
  assert.ok(
    h.controller
      .getSnapshot()
      .preferences?.filter((item) =>
        PUSH_CATEGORY_KINDS.mentions.some((kind) => kind === item.kind),
      )
      .every((item) => !item.mobilePushEnabled),
  );
  h.controller.dispose();
});

test('account changes discard late category responses and preserve the new account state', async () => {
  const delayed = deferred<ReturnType<typeof prefs>>();
  const h = harness({
    preferences: async () => prefs(true),
    setCategoryPreference: async () => delayed.promise,
  });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  const saving = h.controller.setCategoryEnabled('comments', false);
  h.controller.setContext('B', 'ko');
  await flush();
  delayed.resolve(prefs());
  await saving;
  assert.equal(h.controller.getSnapshot().viewerId, 'B');
  assert.ok(
    h.controller.getSnapshot().preferences?.every((item) => item.mobilePushEnabled),
  );
  assert.equal(h.controller.getSnapshot().busy, false);
  assert.equal(h.controller.getSnapshot().error, false);
  h.controller.dispose();
});

test('an older foreground preference read cannot replace a newer confirmed category save', async () => {
  const delayed = deferred<ReturnType<typeof prefs>>();
  let reads = 0;
  const updated = prefs(true).map((item) => ({
    ...item,
    mobilePushEnabled: !PUSH_CATEGORY_KINDS.comments.some((kind) => kind === item.kind),
  }));
  const h = harness({
    preferences: async () => (++reads === 1 ? prefs(true) : delayed.promise),
    setCategoryPreference: async () => updated,
  });
  h.controller.setContext('A', 'en');
  h.controller.activate(true);
  await flush();
  h.controller.sync();
  await h.controller.setCategoryEnabled('comments', false);
  delayed.resolve(prefs(true));
  await flush();
  assert.deepEqual(h.controller.getSnapshot().preferences, updated);
  h.controller.dispose();
});
