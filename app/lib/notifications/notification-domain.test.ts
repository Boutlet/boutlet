import assert from 'node:assert/strict';
import { test } from 'node:test';

import en from '../../.server/locales/en/notifications';
import ja from '../../.server/locales/ja/notifications';
import ko from '../../.server/locales/ko/notifications';
import type { SafeNotification } from '../../common/types/data.types';
import {
  DOMAIN_NOTIFICATION_TEMPLATES,
  domainNotificationPresentation,
} from './notification-domain';
import { notificationPresentation } from './notification-presentation';
const notice = (templateKey: string, data: object = {}) =>
  ({
    templateKey,
    templateData: { eventVersion: 1, ...data },
    actorUser: null,
    status: 'UNREAD',
    createdAt: '2026-11-03T00:00:00Z',
  }) as unknown as SafeNotification;

test('all five system notifications have localized copy without an invented actor', () => {
  for (const [language, t] of [
    ['en', en.notifications],
    ['ko', ko.notifications],
    ['ja', ja.notifications],
  ] as const)
    for (const key of Object.keys(DOMAIN_NOTIFICATION_TEMPLATES)) {
      const view = domainNotificationPresentation(
        notice(key, { post: { id: 'post', title: 'A Bout' } }),
        t,
        language,
      )!;
      assert.equal(view.name, 'Boutlet');
      assert.ok(view.sentence.length > 5);
      assert.doesNotMatch(view.sentence, /\{\{/);
      assert.equal(view.preview, 'A Bout');
    }
});

test('structured result and reward targets override the related post and preserve exact amounts', () => {
  const result = notificationPresentation(
    {
      ...notice('submission.result.published', {
        submissionId: 's_1',
        decision: {
          stage: 'PROVISIONAL',
          verdict: 'ACCEPTED',
          appealDeadlineAt: '2026-11-05T00:00:00Z',
        },
      }),
      post: { id: 'post' },
    } as SafeNotification,
    en.notifications,
    'en',
  );
  assert.equal(result.href, '/activity?submissionId=s_1');
  assert.equal(result.domain?.verdict, 'Accepted');
  assert.equal(result.domain?.amount, null);
  assert.equal(result.domain?.deadlineAt, '2026-11-05T00:00:00Z');
  const reward = domainNotificationPresentation(
    notice('reward.finalized', {
      rewardId: 'r_1',
      reward: {
        amountUnits: '900719925474099312345',
        unitDecimals: 6,
        unitSymbol: 'BOUT',
      },
    }),
    en.notifications,
    'en',
  )!;
  assert.equal(reward.href, '/activity?rewardId=r_1');
  assert.equal(reward.amount, '900,719,925,474,099.312345 BOUT');
  assert.equal(reward.amountLabel, 'Confirmed reward');
});

test('invalid structural values cannot create arbitrary links, fabricated zero rewards or invalid dates', () => {
  const view = domainNotificationPresentation(
    notice('submission.result.published', {
      submissionId: '../../users',
      decision: { verdict: 'UNREVIEWED', appealDeadlineAt: 'invalid' },
      reward: { amountUnits: '5e6', unitDecimals: 36, unitSymbol: 'BOUT' },
    }),
    ko.notifications,
    'ko',
  )!;
  assert.equal(view.href, '/activity?status=results');
  assert.equal(view.amount, null);
  assert.equal(view.verdict, null);
  assert.equal(view.deadlineAt, null);
});
