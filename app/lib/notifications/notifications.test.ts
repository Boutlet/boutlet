import assert from 'node:assert/strict';
import { it } from 'node:test';

import en from '../../.server/locales/en/notifications';
import ja from '../../.server/locales/ja/notifications';
import ko from '../../.server/locales/ko/notifications';
import type { SafeNotification } from '../../common/types/data.types';
import { notificationPresentation } from './notification-presentation';
import { applyNotificationReads } from './notifications-cache';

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
      { ...item('legacy'), templateData: null, url } as unknown as SafeNotification,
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
      { ...item('legacy'), templateData: null, url } as unknown as SafeNotification,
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
  const next = applyNotificationReads(data, ['one']);
  assert.equal(next.pages[0].items[0].status, 'READ');
  assert.equal(next.pages[0].items[1].status, 'UNREAD');
  assert.equal(next.pages[0].unreadCount, 7);
  assert.equal(applyNotificationReads(next, ['one']).pages[0].unreadCount, 7);
  assert.equal(data.pages[0].items[0].status, 'UNREAD');
  assert.equal(applyNotificationReads(next, 'all').pages[0].unreadCount, 0);
});
