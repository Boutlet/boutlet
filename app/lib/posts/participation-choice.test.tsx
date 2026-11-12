import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import {
  ParticipationChoiceBadge,
  ParticipationChoiceResult,
  ParticipationChoiceSelector,
} from '~/components/domain/post/participation-choice';
import { PostParticipationGuide } from '~/components/domain/post/post-item/components/post-participation-guide';
import { UiLocaleProvider } from '~/lib/i18n';
import { signalComposePath } from '~/lib/posts/compose/signal-compose';
import {
  createPostCardFixture,
  POST_STORY_SNAPSHOT_AT,
  withPostDetailReward,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { participationChoice } from '../../../tests/fixtures/participation-choice';
import {
  choiceContextIdentity,
  choiceDraft,
  consumeChoicePreference,
  initialChoiceSelection,
  isChoiceContext,
  localizedChoiceText,
} from './participation-choice';

const render = (element: React.ReactNode, language = 'ko') =>
  renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>{element}</MemoryRouter>
    </UiLocaleProvider>,
  );

test('public choices validate exact owner, version, membership, count and resolution shape', () => {
  const choice = participationChoice();
  assert.equal(isChoiceContext(choice), true);
  assert.equal(isChoiceContext({ ...choice, ownerKey: 'MISSION:bout' }), false);
  assert.equal(isChoiceContext({ ...choice, selectedOptionId: 'foreign' }), false);
  assert.equal(isChoiceContext({ ...choice, options: [choice.options[0]] }), false);
  assert.equal(
    isChoiceContext({ ...choice, options: [...choice.options, choice.options[0]] }),
    false,
  );
  assert.equal(
    isChoiceContext({ ...choice, rewardPolicy: { version: 1, mode: 'UNKNOWN' } }),
    false,
  );
  assert.equal(
    isChoiceContext({
      ...choice,
      resolution: {
        id: 'resolution',
        status: 'FINAL',
        outcome: 'RESOLVED',
        optionId: 'option-a',
        optionKey: 'MOBILE',
        rationale: null,
        publishedAt: '2026-11-24T00:00:00Z',
      },
    }),
    false,
  );
});

test('matching-version preferences fill empty drafts while saved choices and stale links remain protected', () => {
  const choice = participationChoice();
  const search = '?choiceVersionId=choice-v1&choiceOptionId=option-b';
  assert.equal(initialChoiceSelection(choice, false, search), 'option-b');
  assert.equal(initialChoiceSelection(choice, true, search), 'option-b');
  assert.equal(
    initialChoiceSelection({ ...choice, selectedOptionId: 'option-a' }, true, search),
    'option-a',
  );
  assert.equal(
    initialChoiceSelection(choice, false, search.replace('choice-v1', 'old-version')),
    null,
  );
  assert.equal(
    initialChoiceSelection(choice, false, search.replace('option-b', 'foreign')),
    null,
  );
  assert.equal(initialChoiceSelection(choice, false, ''), null);
  assert.equal(initialChoiceSelection(choice, true, ''), null);
  assert.deepEqual(choiceDraft(choice, 'option-b'), {
    versionId: choice.versionId,
    configHash: choice.configHash,
    ownerKey: choice.ownerKey,
    selectedOptionId: 'option-b',
  });
});

test('choice identity survives loader cloning but changes with version, config hash, owner or removal', () => {
  const choice = participationChoice();
  assert.equal(
    choiceContextIdentity(choice),
    choiceContextIdentity(structuredClone(choice)),
  );
  assert.notEqual(
    choiceContextIdentity(choice),
    choiceContextIdentity({ ...choice, versionId: 'new-version' }),
  );
  assert.notEqual(
    choiceContextIdentity(choice),
    choiceContextIdentity({ ...choice, configHash: 'b'.repeat(64) }),
  );
  assert.notEqual(
    choiceContextIdentity(choice),
    choiceContextIdentity({ ...choice, ownerKey: 'MISSION:mission' }),
  );
  assert.equal(choiceContextIdentity(null), '');
});

test('explicit overrides consume only their old hint and preserve navigation state across clear or discard', () => {
  const choice = participationChoice();
  const search = '?choiceVersionId=choice-v1&choiceOptionId=option-b';
  const state = { returnTo: '/posts/topic', scrollPosition: 200 };
  const consumed = consumeChoicePreference(choice, search, state);
  assert.equal(initialChoiceSelection(choice, true, search, state), 'option-b');
  assert.equal(initialChoiceSelection(choice, true, search, consumed), null);
  assert.equal((consumed as typeof state).returnTo, state.returnTo);
  assert.equal((consumed as typeof state).scrollPosition, 200);
  assert.equal(consumeChoicePreference(choice, search, consumed), consumed);
  assert.equal(consumeChoicePreference(null, search, state), state);
  assert.equal(
    initialChoiceSelection(
      { ...choice, selectedOptionId: 'option-a' },
      true,
      search,
      consumed,
    ),
    'option-a',
  );
  assert.equal(
    initialChoiceSelection(
      choice,
      true,
      search.replace('option-b', 'option-a'),
      consumed,
    ),
    'option-a',
  );
});

test('single selection uses BUI radios without preselecting and localizes only labels', () => {
  const choice = participationChoice();
  const html = render(
    <ParticipationChoiceSelector choice={choice} value={null} onChange={() => {}} />,
  );
  assert.equal((html.match(/role="radio"/g) ?? []).length, 2);
  assert.equal((html.match(/aria-checked="false"/g) ?? []).length, 2);
  assert.match(html, /무엇을 먼저 개선할까요/);
  assert.match(html, /모바일 작성/);
  assert.equal(localizedChoiceText(choice.options[0], 'label', 'Search', 'en'), 'Search');
  assert.equal(choice.options[0].key, 'SEARCH');
  assert.match(
    render(
      <ParticipationChoiceSelector
        choice={choice}
        value="option-a"
        onChange={() => {}}
        composing
      />,
    ),
    /aria-checked="true"/,
  );
});

test('no-choice guide and badges retain the original UI, while required choice guides guard the action', () => {
  const context = withPostDetailReward(
    createPostCardFixture('bout', 'NOTE'),
  ).boutContext!;
  const target = { boutId: context.topic.id, missionId: null };
  const guide = (value: typeof context) =>
    render(
      <PostParticipationGuide
        context={value}
        target={target}
        snapshotAt={POST_STORY_SNAPSHOT_AT}
      />,
    );
  const plain = guide(context);
  assert.equal(guide({ ...context, choice: null }), plain);
  assert.match(plain, /aria-label="참여부터 보상까지"/);
  assert.match(
    plain,
    /이 주제에 대한 의견을 남겨주세요[.] 참여글은 이 주제에 연결되는 하나의 포스트예요[.]/,
  );
  assert.equal(render(<ParticipationChoiceBadge language="ko" />), '');
  const choice = participationChoice({
    targetId: context.topic.id,
    ownerKey: `BOUT:${context.topic.id}`,
  });
  const html = guide({ ...context, choice });
  assert.match(html, /data-slot="participation-choice"/);
  assert.doesNotMatch(html, /aria-label="참여부터 보상까지"/);
  assert.ok(html.includes(context.rewardInfo!.budget.displayMaxAward));
  assert.ok(html.includes(context.rewardInfo!.budget.displayBudget));
  assert.match(html, /aria-disabled="true"/);
  assert.match(
    html,
    /아래 선택지 중 하나를 고르고, 이 주제에 대한 의견을 참여글로 남겨주세요[.]/,
  );
  assert.match(
    html,
    /선택과 함께 참여글을 게시하면, 검토 결과에 따라 보상을 받을 수 있어요[.]/,
  );
  for (const inactive of [
    { ...context, round: { ...context.round!, status: 'REVIEWING' as const } },
    { ...context, round: null, bountyBudget: null, rewardInfo: null },
  ]) {
    const inactiveHtml = guide({ ...inactive, choice });
    assert.match(inactiveHtml, /선택한 내용은 참여글과 함께 기록돼요[.]/);
    assert.doesNotMatch(inactiveHtml, /검토 결과에 따라 보상을 받을 수 있어요/);
  }
  const chosen = guide({
    ...context,
    choice: { ...choice, selectedOptionId: 'option-b' },
  });
  assert.match(chosen, /choiceVersionId=choice-v1/);
  assert.match(chosen, /choiceOptionId=option-b/);
  assert.match(signalComposePath(target), /^\/compose\/signal\?boutId=/);
  assert.doesNotMatch(signalComposePath(target), /choice/);
});

test('Signal choice badge uses frozen labels and choice conclusion remains separate from writing quality', () => {
  const choice = participationChoice({
    selectedOptionId: 'option-b',
    rewardPolicy: { version: 1, mode: 'WINNER_ONLY', unresolved: 'QUALITY' },
    resolution: {
      id: 'resolution',
      status: 'PROVISIONAL',
      outcome: 'RESOLVED',
      optionId: 'option-a',
      optionKey: 'SEARCH',
      rationale: null,
      publishedAt: '2026-11-24T00:00:00.000Z',
    },
  });
  const html = render(<ParticipationChoiceResult choice={choice} language="ko" />);
  assert.match(html, /선택: 모바일 작성/);
  assert.match(html, /선택지 결론/);
  assert.match(html, /잠정 결론/);
  assert.match(html, /심사 기준을 통과/);
  assert.doesNotMatch(html, /오답|거절됨/);
  assert.match(
    render(
      <ParticipationChoiceResult
        choice={{ ...choice, resolution: null, resolutionMode: 'NONE' }}
        language="ko"
      />,
    ),
    /결론을 정하지 않고 의견을/,
  );
});
