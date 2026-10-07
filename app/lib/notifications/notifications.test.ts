import assert from 'node:assert/strict';
import { it } from 'node:test';

import en from '../../.server/locales/en/notifications';
import ja from '../../.server/locales/ja/notifications';
import ko from '../../.server/locales/ko/notifications';
import type { SafeNotification } from '../../common/types/data.types';
import { notificationPresentation } from './notification-presentation';
import { parseNotificationStream } from './notification-stream';
import {
  applyNotificationReads,
  applyNotificationUpserts,
  notificationItems,
  notificationObservation,
} from './notifications-cache';

const item = (id: string, status = 'UNREAD') =>
  ({
    id,
    status,
    createdAt: '2026-09-16T00:00:00Z',
    templateKey: 'post.commented',
    templateData: {
      actor: { displayName: 'Jin' },
      post: { id: 'post' },
      comment: { content: 'Hello @{jin}' },
    },
  }) as unknown as SafeNotification;

it('every legacy template has meaningful localized copy and destinations', () => {
  for (const dictionary of [en.notifications, ja.notifications, ko.notifications]) {
    for (const key of [
      'post.mention',
      'post.commented',
      'comment.mention',
      'comment.replied',
      'channel.created',
      'channel.join.requested',
      'channel.request.approved',
    ]) {
      const notification = {
        ...item('one'),
        templateKey: key,
        templateData: {
          actor: { displayName: 'Jin' },
          post: { id: 'post', previewText: 'Preview' },
          comment: { content: 'Reply' },
          channel: { id: 'channel', slug: 'research', name: 'Research' },
          member: { id: 'member' },
          resolution: { status: 'pending' },
        },
      } as SafeNotification;
      const result = notificationPresentation(notification, dictionary);
      assert.notEqual(result.sentence, dictionary.page.fallback);
      assert.equal(result.actorName, 'Jin');
      assert.equal(
        result.href,
        key.startsWith('channel.') ? '/channels/research' : '/posts/post',
      );
      assert.equal(!!result.request, key === 'channel.join.requested');
    }
  }
});

it('uses Japanese channel and post translations in notification presentation', () => {
  const channel = notificationPresentation(
    {
      ...item('channel'),
      templateKey: 'channel.created',
      templateData: {
        channel: {
          id: 'channel',
          slug: 'research',
          name: 'Research',
          i18n: { name: { ja: 'リサーチ' } },
        },
      },
    } as unknown as SafeNotification,
    ja.notifications,
    'ja',
  );
  const post = notificationPresentation(
    {
      ...item('post'),
      templateKey: 'post.mention',
      templateData: {
        actor: { displayName: 'Jin' },
        post: {
          id: 'post',
          previewText: 'Original preview',
          i18n: { previewText: { ja: '日本語のプレビュー' } },
        },
      },
    } as unknown as SafeNotification,
    ja.notifications,
    'ja',
  );

  assert.equal(channel.channelName, 'リサーチ');
  assert.equal(post.preview, '日本語のプレビュー');
});

it('old or malformed templates render safely and never produce executable or external links', () => {
  for (const templateKey of ['new.event', 'toString', null]) {
    for (const url of [
      'javascript:alert(1)',
      '//evil.test',
      '/\\evil.test',
      'https://evil.test',
    ]) {
      const result = notificationPresentation(
        {
          ...item('one'),
          templateKey,
          templateData: null,
          url,
        } as unknown as SafeNotification,
        en.notifications,
      );
      assert.equal(result.sentence, en.notifications.page.fallback);
      assert.equal(result.href, undefined);
    }
  }
  const result = notificationPresentation(
    {
      ...item('one'),
      templateData: { comment: { status: 'DELETED', content: 'old text' } },
    },
    ko.notifications,
  );
  assert.equal(result.preview, ko.notifications.page.deletedComment);
});

it('legacy notification destinations remove public locale prefixes and valid post language aliases', () => {
  for (const [url, expected] of [
    ['/ko', '/'],
    ['/ja/?feed=following#latest', '/?feed=following#latest'],
    ['/en/explore?sort=recent#posts', '/explore?sort=recent#posts'],
    ['/KO/channels/research?tab=posts#latest', '/channels/research?tab=posts#latest'],
    ['/ja/markets/BTC?range=week#news', '/markets/BTC?range=week#news'],
    ['/posts/post/en?comment=latest#comments', '/posts/post?comment=latest#comments'],
    ['/posts/post%2Fid/KO-KR/#comments', '/posts/post%2Fid#comments'],
    ['/posts/post/es', '/posts/post'],
    ['/posts/post/%65n', '/posts/post'],
    ['/posts/post/edit?tab=content#heading', '/posts/post/edit?tab=content#heading'],
    ['/posts/post/unknown', '/posts/post/unknown'],
    ['/posts/post/%zz', '/posts/post/%zz'],
    ['/fr/explore', '/fr/explore'],
  ]) {
    const result = notificationPresentation(
      {
        ...item('legacy'),
        templateData: null,
        url,
      } as unknown as SafeNotification,
      en.notifications,
    );
    assert.equal(result.href, expected, url);
  }
  for (const url of [
    '//notification.local/posts/post/en',
    '//evil.test/ko/explore',
    '/\\evil.test/posts/post/en',
    'https://evil.test/posts/post/en',
  ]) {
    const result = notificationPresentation(
      {
        ...item('legacy'),
        templateData: null,
        url,
      } as unknown as SafeNotification,
      en.notifications,
    );
    assert.equal(result.href, undefined, url);
  }
});

it('individual reads do not clear unrelated notifications or double-decrement duplicate pages', () => {
  const data = {
    pages: [
      { items: [item('one'), item('two')], cursor: 'next', unreadCount: 8 },
      { items: [item('one'), item('three', 'READ')], cursor: null },
    ],
    pageParams: [null, 'next'],
  };
  const next = applyNotificationReads(data, {
    observations: [{ id: 'one', version: 1 }],
  });
  assert.equal(next.pages[0].items[0].status, 'READ');
  assert.equal(next.pages[0].items[1].status, 'UNREAD');
  assert.equal(next.pages[0].unreadCount, 7);
  assert.equal(
    applyNotificationReads(next, { observations: [{ id: 'one', version: 1 }] }).pages[0]
      .unreadCount,
    7,
  );
  assert.equal(data.pages[0].items[0].status, 'UNREAD');
  assert.equal(
    applyNotificationReads(next, { before: '2026-09-17T00:00:00Z' }, { unreadCount: 0 })
      .pages[0].unreadCount,
    0,
  );
});

const bundle = (
  id: string,
  version: number,
  readVersion = 0,
  activity = '2026-09-16T00:01:00Z',
) =>
  ({
    ...item(id, readVersion >= version ? 'READ' : 'UNREAD'),
    bundleCount: version,
    bundleVersion: version,
    readVersion,
    lastActivityAt: activity,
    lastBundledAt: activity,
  }) as SafeNotification;

it('grouped templates show total events, new events and latest activity in all locales', () => {
  for (const dictionary of [en.notifications, ko.notifications, ja.notifications]) {
    for (const templateKey of [
      'post.mention',
      'post.commented',
      'comment.mention',
      'comment.replied',
    ]) {
      const view = notificationPresentation(
        { ...bundle('group', 4, 2), templateKey } as SafeNotification,
        dictionary,
      );
      assert.equal(view.grouped, true);
      assert.equal(view.bundleCount, 4);
      assert.equal(view.newCount, 2);
      assert.equal(view.activityAt, '2026-09-16T00:01:00Z');
      assert.ok(view.sentence.includes('4'));
      assert.ok(view.sentence.includes('{{actor}}'));
      assert.equal(view.sentence.includes('{{count}}'), false);
    }
    const channel = notificationPresentation(
      {
        ...bundle('channel', 4, 2),
        templateKey: 'channel.created',
      } as SafeNotification,
      dictionary,
    );
    assert.equal(channel.grouped, false);
    assert.equal(channel.sentence, dictionary.templates.channelCreated);
  }
});

it('upserts replace an existing bundle, move it to the top, and use the server unread row count', () => {
  const data = {
    pages: [
      {
        items: [bundle('newer', 1, 0, '2026-09-16T00:02:00Z')],
        cursor: 'next',
        unreadCount: 1,
      },
      { items: [bundle('group', 2, 2)], cursor: null },
    ],
    pageParams: [null, 'next'],
  };
  const updated = applyNotificationUpserts(
    data,
    [bundle('group', 3, 2, '2026-09-16T00:03:00Z')],
    2,
  );
  assert.deepEqual(
    notificationItems(updated.pages).map((row) => row.id),
    ['group', 'newer'],
  );
  assert.equal(updated.pages[0].items[0].status, 'UNREAD');
  assert.equal(updated.pages[0].unreadCount, 2);
  assert.equal(updated.pages[1].items.length, 0);
  const replayed = applyNotificationUpserts(
    updated,
    [bundle('group', 3, 2, '2026-09-16T00:03:00Z')],
    2,
  );
  assert.equal(replayed.pages[0].unreadCount, 2);
  assert.equal(notificationItems(replayed.pages).length, 2);
});

it('selected reads acknowledge only the observed version when a newer event arrives first', () => {
  const data = {
    pages: [{ items: [bundle('group', 2)], cursor: null, unreadCount: 1 }],
    pageParams: [null],
  };
  const observation = notificationObservation(data.pages[0].items[0]);
  const updated = applyNotificationUpserts(data, [bundle('group', 3)], 1);
  const read = applyNotificationReads(
    updated,
    { observations: [observation] },
    { unreadCount: 0, expectedRevision: 0 },
  );
  assert.equal(read.pages[0].items[0].status, 'UNREAD');
  assert.equal(read.pages[0].items[0].readVersion, 2);
  assert.equal(read.pages[0].unreadCount, 1);
  assert.equal(
    notificationPresentation(read.pages[0].items[0], en.notifications).newCount,
    1,
  );
});

it('all-read cutoff preserves a concurrent event and its count, including a reused bundle ID', () => {
  const data = {
    pages: [
      {
        items: [bundle('group', 2), bundle('old', 1)],
        cursor: null,
        unreadCount: 2,
      },
    ],
    pageParams: [null],
  };
  const updated = applyNotificationUpserts(
    data,
    [
      bundle('group', 3, 0, '2026-09-16T00:03:00Z'),
      bundle('new', 1, 0, '2026-09-16T00:03:00Z'),
    ],
    3,
  );
  const read = applyNotificationReads(
    updated,
    { before: '2026-09-16T00:02:00Z' },
    { unreadCount: 0, expectedRevision: 0 },
  );
  const byId = new Map(notificationItems(read.pages).map((row) => [row.id, row]));
  assert.equal(byId.get('old').status, 'READ');
  assert.equal(byId.get('group').status, 'UNREAD');
  assert.equal(byId.get('new').status, 'UNREAD');
  assert.equal(read.pages[0].unreadCount, 2);
});

it('dedupe retains the newest bundle and read version, so stale pages cannot clear a new generation', () => {
  const data = {
    pages: [
      { items: [bundle('group', 3, 2)], cursor: 'next', unreadCount: 1 },
      { items: [bundle('group', 2)], cursor: null },
    ],
    pageParams: [null, 'next'],
  };
  const read = applyNotificationReads(data, {
    observations: [{ id: 'group', version: 2 }],
  });
  assert.equal(notificationItems(read.pages)[0].status, 'UNREAD');
  assert.equal(read.pages[0].unreadCount, 1);
  const merged = notificationItems([
    { items: [bundle('group', 3, 3)] },
    { items: [bundle('group', 3, 2)] },
  ]);
  assert.equal(merged[0].status, 'READ');
  assert.equal(merged[0].readVersion, 3);
});

it('older stream snapshots do not regress the authoritative count or a read bundle', () => {
  const data = {
    pages: [
      {
        items: [bundle('group', 3, 3)],
        cursor: null,
        unreadCount: 0,
        snapshotAsOf: '2026-09-16T00:04:00Z',
      },
    ],
    pageParams: [null],
  };
  const updated = applyNotificationUpserts(
    data,
    [bundle('group', 2)],
    1,
    '2026-09-16T00:02:00Z',
  );
  assert.equal(updated.pages[0].unreadCount, 0);
  assert.equal(updated.pages[0].items[0].status, 'READ');
  assert.equal(updated.pages[0].items[0].bundleVersion, 3);
});

it('notification SSE parsing accepts push and upsert only for the current recipient', () => {
  for (const op of ['push', 'upsert']) {
    const update = parseNotificationStream(
      {
        topic: 'notifications',
        data: {
          kind: 'notification',
          bucket: { recipientId: 'viewer' },
          ops: [
            {
              op,
              notification: { ...bundle('one', 2), recipientId: 'viewer' },
            },
          ],
          unreadCount: 1,
          snapshotAsOf: '2026-09-16T00:04:00Z',
        },
      },
      'viewer',
    );
    assert.equal(update.notifications.length, 1);
    assert.equal(update.unreadCount, 1);
    assert.equal(
      parseNotificationStream(
        {
          topic: 'notifications',
          data: {
            kind: 'notification',
            bucket: { recipientId: 'other' },
            ops: [],
          },
        },
        'viewer',
      ),
      null,
    );
  }
});

it('all-read leaves same-millisecond activity unread at the strict server cutoff boundary', () => {
  const data = {
    pages: [
      {
        items: [
          bundle('earlier', 1, 0, '2026-09-16T00:01:59.999Z'),
          bundle('boundary', 2, 0, '2026-09-16T00:02:00.000Z'),
        ],
        cursor: null,
        unreadCount: 2,
      },
    ],
    pageParams: [null],
  };
  const read = applyNotificationReads(data, {
    before: '2026-09-16T00:02:00.000Z',
  });
  const byId = new Map(notificationItems(read.pages).map((row) => [row.id, row]));
  assert.equal(byId.get('earlier').status, 'READ');
  assert.equal(byId.get('boundary').status, 'UNREAD');
  assert.equal(read.pages[0].unreadCount, 1);
});

it('equal activity timestamps keep the API ascending ID tie-breaker across pages', () => {
  const rows = notificationItems([
    { items: [bundle('z', 1), bundle('m', 2)] },
    { items: [bundle('a', 1)] },
  ]);
  assert.deepEqual(
    rows.map((row) => row.id),
    ['a', 'm', 'z'],
  );
});
