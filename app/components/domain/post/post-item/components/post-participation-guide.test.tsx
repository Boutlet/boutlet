import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { UiLocaleProvider } from '~/lib/i18n';
import { getSignalComposeTarget } from '~/lib/posts/compose/signal-compose';
import {
  createPostCardFixture,
  POST_STORY_SNAPSHOT_AT,
  withPostDetailReward,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { PostParticipationGuide } from './post-participation-guide';

function context(role: 'bout' | 'mission' = 'bout') {
  return withPostDetailReward(createPostCardFixture(role, 'NOTE')).boutContext!;
}

function render(source: PostBoutContext, now = POST_STORY_SNAPSHOT_AT, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostParticipationGuide
          context={source}
          target={getSignalComposeTarget({ boutContext: source })!}
          snapshotAt={now}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('uses the actual exact-round amounts and keeps the correct Bout/Mission compose target', () => {
  for (const role of ['bout', 'mission'] as const) {
    const source = context(role);
    const html = render(source);
    assert.match(html, /data-reward-state="open"/);
    assert.ok(html.includes(source.rewardInfo!.budget.displayBudget));
    assert.ok(html.includes(source.rewardInfo!.budget.displayMaxAward));
    assert.doesNotMatch(
      html,
      /제출만으로 보상이 확정되지는 않아요|의견과 근거|내 생각과 근거/,
    );
    assert.match(html, /잠정 결과/);
    assert.match(html, /참여·보상 안내/);
    assert.match(html, /aria-haspopup="dialog"/);
    assert.match(
      html,
      role === 'bout'
        ? /href="\/compose\/signal\?boutId=bui-topic"/
        : /href="\/compose\/signal\?boutId=bui-topic&amp;missionId=bui-mission"/,
    );
  }
});

it('shows the earlier season deadline and hides reward amounts at the exact cutoff', () => {
  const source = context();
  const cutoff = new Date(POST_STORY_SNAPSHOT_AT + 60_000).toISOString();
  source.rewardInfo!.season!.submissionsEndAt = cutoff;
  const html = render(source);
  assert.match(html, /data-reward-state="open"/);
  assert.ok(html.includes(`dateTime="${cutoff}"`));
  for (const now of [Date.parse(cutoff), Date.parse(cutoff) + 1]) {
    const closed = render(source, now);
    assert.match(closed, /data-reward-state="closed"/);
    assert.match(closed, /참여글은 계속 작성할 수 있어요/);
    assert.match(closed, /이번 모집의 보상 대상에 포함되지 않아요/);
    assert.doesNotMatch(closed, /participation-guide-reward|120 R|1,000 R/);
    assert.match(closed, /href="\/compose\/signal/);
    assert.match(closed, /aria-haspopup="dialog"/);
  }
});

it('treats review and finalization as closed even before the calendar cutoff', () => {
  for (const status of ['REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'] as const) {
    const source = context('mission');
    source.round!.status = status;
    const html = render(source);
    assert.match(html, /data-reward-state="closed"/);
    assert.doesNotMatch(html, /participation-guide-reward|120 R|600 R/);
    assert.match(html, /missionId=bui-mission/);
  }
});

it('offers participation guidance when no direct reward exists without denying Mission parent rewards', () => {
  for (const role of ['bout', 'mission'] as const) {
    const source = context(role);
    source.round = null;
    source.bountyBudget = null;
    source.rewardInfo = null;
    const html = render(source);
    assert.match(html, /data-reward-state="none"/);
    assert.match(html, /직접 연결된 보상 모집이 없어요/);
    assert.match(html, /aria-haspopup="dialog"/);
    assert.match(html, /참여 안내/);
    assert.doesNotMatch(
      html,
      /participation-guide-reward|120 R|보상 제출 마감|보상 대상에 포함되지/,
    );
    if (role === 'mission') assert.match(html, /상위 함께 알아보기의 보상 적용 여부/);
  }
});

it('does not replace missing or mismatched public conditions with a no-reward claim or an invented amount', () => {
  const source = context();
  for (const candidate of [
    { ...source, rewardInfo: undefined },
    { ...source, rewardInfo: null },
    { ...source, rewardInfo: { ...source.rewardInfo!, id: 'stale-round' } },
    { ...source, round: null },
  ]) {
    const html = render(candidate);
    assert.match(html, /data-reward-state="unavailable"/);
    assert.match(html, /보상 모집과 조건은 작성 화면에서 확인/);
    assert.doesNotMatch(
      html,
      /직접 연결된 보상 모집이 없어요|참여·보상 안내|aria-haspopup="dialog"|120 R|1,000 R/,
    );
    assert.match(html, /href="\/compose\/signal/);
  }
});

it('localizes guidance and keeps large exact token values as text', () => {
  const source = context();
  source.round!.budgetUnits = '123456789012345678901234567890';
  source.rewardInfo!.budget.budgetUnits = source.round!.budgetUnits;
  source.rewardInfo!.budget.displayBudget = '123,456,789,012,345,678,901,234.56789 R';
  for (const [lang, title] of [
    ['en', 'Continue the conversation with your contribution'],
    ['ja', 'あなたの考えを参加投稿でつなげましょう'],
  ]) {
    const html = render(source, POST_STORY_SNAPSHOT_AT, lang);
    assert.ok(html.includes(title));
    assert.ok(html.includes(source.rewardInfo!.budget.displayBudget));
    assert.doesNotMatch(html, /posts\.participationGuide|editor\.reward|내 생각/);
  }
});
