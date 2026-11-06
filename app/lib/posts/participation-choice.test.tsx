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
  choiceDraft,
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

test('new matching-version preferences seed choices; resumed drafts and stale links cannot override them', () => {
  const choice = participationChoice();
  const search = '?choiceVersionId=choice-v1&choiceOptionId=option-b';
  assert.equal(initialChoiceSelection(choice, false, search), 'option-b');
  assert.equal(initialChoiceSelection(choice, true, search), null);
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
  assert.deepEqual(choiceDraft(choice, 'option-b'), {
    versionId: choice.versionId,
    configHash: choice.configHash,
    ownerKey: choice.ownerKey,
    selectedOptionId: 'option-b',
  });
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
  assert.equal(guide({ ...context, choice: null }), guide(context));
  assert.equal(render(<ParticipationChoiceBadge language="ko" />), '');
  const choice = participationChoice({
    targetId: context.topic.id,
    ownerKey: `BOUT:${context.topic.id}`,
  });
  const html = guide({ ...context, choice });
  assert.match(html, /data-slot="participation-choice"/);
  assert.match(html, /aria-disabled="true"/);
  assert.match(html, /선택만으로 참여가 완료되지는/);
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
