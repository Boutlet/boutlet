import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { UiLocaleProvider } from '~/lib/i18n';
import {
  createPostCardFixture,
  withPostDetailReward,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { PostRewardConditions } from './post-reward-conditions';

function render(context: PostBoutContext, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <PostRewardConditions context={context} />
    </UiLocaleProvider>,
  );
}

it('shows a localized reward conditions dialog trigger for the exact current Bout round', () => {
  const context = withPostDetailReward(
    createPostCardFixture('bout', 'NOTE'),
  ).boutContext!;
  for (const [language, label] of [
    ['ko', '보상 조건'],
    ['en', 'Reward details'],
    ['ja', '報酬条件'],
  ]) {
    const html = render(context, language);
    assert.match(html, /data-slot="post-reward-conditions"/);
    assert.match(html, /aria-haspopup="dialog"/);
    assert.ok(html.includes(label));
    assert.match(html, /underline/);
    assert.doesNotMatch(html, /<a\b|1,000 R|editor\.reward/);
  }
});

it('does not show a trigger for drafts, legacy feed amounts or a different displayed round', () => {
  const context = withPostDetailReward(
    createPostCardFixture('bout', 'NOTE'),
  ).boutContext!;
  for (const candidate of [
    { ...context, rewardInfo: null },
    { ...context, rewardInfo: undefined },
    { ...context, round: null },
    {
      ...context,
      round: { ...context.round!, budgetUnits: '0' },
      rewardInfo: {
        ...context.rewardInfo!,
        budget: { ...context.rewardInfo!.budget, budgetUnits: '0', displayBudget: '0 R' },
      },
    },
    { ...context, round: { ...context.round!, id: 'replacement-round' } },
    { ...context, role: 'MISSION' as const },
    { ...context, role: 'SIGNAL' as const },
  ])
    assert.equal(render(candidate), '');
});
