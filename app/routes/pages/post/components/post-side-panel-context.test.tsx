import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import {
  createPostCardFixture,
  POST_STORY_SNAPSHOT_AT,
  withPostDetailReward,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import {
  getSidePanelAuthorId,
  getSidePanelMaxAward,
  getSidePanelParent,
  selectSidePanelConnections,
  sidePanelConnectionsFilter,
} from './post-side-panel-context';
import { PostSidePanelRecruitment } from './post-side-panel-recruitment';

it('uses the direct public Mission parent for Signals and the Bout parent for Missions', () => {
  const signal = createPostCardFixture('signal', 'NOTE');
  assert.deepEqual(getSidePanelParent(signal), {
    id: signal.boutContext!.mission!.post!.id,
    title: signal.boutContext!.mission!.post!.title,
    role: 'MISSION',
    lang: 'ko',
    path: `/posts/${signal.boutContext!.mission!.post!.id}`,
  });
  const mission = createPostCardFixture('mission', 'NOTE');
  assert.equal(getSidePanelParent(mission)?.id, mission.boutContext!.topic.post!.id);
  const directSignal = {
    ...signal,
    boutContext: { ...signal.boutContext!, mission: null },
  };
  assert.equal(getSidePanelParent(directSignal)?.role, 'BOUT');
  assert.equal(getSidePanelParent(createPostCardFixture('bout', 'NOTE')), null);
  assert.equal(getSidePanelParent(createPostCardFixture('standard', 'NOTE')), null);
});

it('never substitutes an ancestor for an unavailable direct parent or links a Post to itself', () => {
  const signal = createPostCardFixture('signal', 'NOTE');
  const mission = signal.boutContext!.mission!;
  assert.equal(
    getSidePanelParent({
      ...signal,
      boutContext: { ...signal.boutContext!, mission: { ...mission, post: null } },
    }),
    null,
  );
  assert.equal(
    getSidePanelParent({
      ...signal,
      boutContext: {
        ...signal.boutContext!,
        mission: { ...mission, post: { ...mission.post!, id: signal.id } },
      },
    }),
    null,
  );
  assert.equal(
    getSidePanelParent({
      ...signal,
      quote: { ...signal.boutContext!.quote!, accessStatus: 'UNAVAILABLE' },
    }),
    null,
  );
});

it('bounds connection requests and selects only matching, distinct noncurrent contributions', () => {
  const signal = createPostCardFixture('signal', 'NOTE');
  const other = { ...signal, id: 'other-signal' };
  const third = { ...signal, id: 'third-signal' };
  const mission = createPostCardFixture('mission', 'NOTE');
  const ordinary = createPostCardFixture('standard', 'NOTE');
  const bout = createPostCardFixture('bout', 'NOTE');
  const items = [signal, other, mission, other, third, ordinary, bout];
  assert.deepEqual(selectSidePanelConnections(items, signal.id, 'signal', 2), [
    other,
    third,
  ]);
  assert.deepEqual(selectSidePanelConnections(items, signal.id, 'mission', 2), [mission]);
  assert.deepEqual(selectSidePanelConnections(items, signal.id, 'quote', 2), [
    ordinary,
    bout,
  ]);
  assert.deepEqual(selectSidePanelConnections([], signal.id, 'signal', 2), []);
  assert.deepEqual(sidePanelConnectionsFilter('parent', 'signal'), {
    connectedToPostId: 'parent',
    connectedPostType: 'signal',
    orderBy: 'desc',
    excludeBlockedUsers: true,
    limit: 6,
  });
});

it('omits the current author from the other-participants list', () => {
  const signal = createPostCardFixture('signal', 'NOTE');
  const own = { ...signal, id: 'same-author' };
  const other = { ...signal, id: 'other-author', authorId: 'another-person' };
  assert.deepEqual(
    selectSidePanelConnections(
      [signal, own, other],
      signal.id,
      'signal',
      2,
      signal.authorId,
    ),
    [other],
  );
});

it('formats the personal cap separately without treating the total pool as an individual award', () => {
  const context = createPostCardFixture('bout', 'NOTE').boutContext!;
  assert.equal(getSidePanelMaxAward(context), '120 R');
  assert.equal(
    getSidePanelMaxAward({
      ...context,
      round: { ...context.round!, maxAwardUnits: null },
    }),
    null,
  );
  assert.equal(
    getSidePanelMaxAward({
      ...context,
      round: { ...context.round!, maxAwardUnits: '0' },
    }),
    null,
  );
  assert.equal(getSidePanelMaxAward({ ...context, role: 'SIGNAL' }), null);
});

function render(
  post: ReturnType<typeof createPostCardFixture>,
  language: 'en' | 'ja' | 'ko' = 'ko',
) {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostSidePanelRecruitment post={post} snapshotAt={POST_STORY_SNAPSHOT_AT} />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('renders public Bout budget, separate personal cap and its exact shared reward guide', () => {
  const post = withPostDetailReward(createPostCardFixture('bout', 'NOTE'));
  const html = render(post);
  assert.match(html, /1,000 R/);
  assert.match(html, /120 R/);
  assert.match(html, /data-slot="dialog-trigger"/);
  assert.match(html, /Season 0/);
  assert.doesNotMatch(html, /제출 마감/);
  const mismatched = {
    ...post,
    boutContext: {
      ...post.boutContext!,
      rewardInfo: { ...post.boutContext!.rewardInfo!, id: 'wrong-round' },
    },
  };
  assert.doesNotMatch(render(mismatched), /data-slot="dialog-trigger"/);
});

it('distinguishes a closed reward round from continuing participation, including review states', () => {
  for (const role of ['bout', 'mission'] as const) {
    const post = withPostDetailReward(createPostCardFixture(role, 'NOTE'));
    for (const status of ['CLOSED', 'REVIEWING', 'FINALIZING', 'FINALIZED'] as const) {
      post.boutContext!.round!.status = status;
      const html = render(post);
      assert.match(html, /보상 제출 마감/);
      assert.match(html, /참여글은 계속 작성할 수 있어요/);
      assert.match(
        html,
        /지금 새로 제출하는 참여글은 이번 모집의 보상 대상에 포함되지 않아요/,
      );
      assert.match(html, /이번 모집 보상예산/);
      assert.match(html, /data-slot="dialog-trigger"/);
    }
  }
});

it('omits a missing recruitment section and never represents a Signal as receiving the parent budget', () => {
  const bout = createPostCardFixture('bout', 'NOTE');
  assert.equal(
    render({
      ...bout,
      boutContext: { ...bout.boutContext!, round: null, bountyBudget: null },
    }),
    '',
  );
  const fixture = createPostCardFixture('signal', 'NOTE');
  const signal = {
    ...fixture,
    boutContext: {
      ...fixture.boutContext!,
      round: createPostCardFixture('mission', 'NOTE').boutContext!.round,
    },
  };
  const html = render(signal);
  assert.match(html, /href="\/posts\/bui-note-mission"/);
  assert.match(html, /href="\/posts\/bui-note-mission\/connections"/);
  assert.doesNotMatch(html, /600 R|120 R|data-slot="dialog-trigger"/);
  const noParent = {
    ...signal,
    boutContext: {
      ...signal.boutContext!,
      mission: { ...signal.boutContext!.mission!, post: null },
    },
  };
  assert.equal(render(noParent), '');
});

it('does not recommend the private operator profile behind official recruitment posts', () => {
  for (const role of ['bout', 'mission'] as const) {
    const official = createPostCardFixture(role, 'NOTE', 'OPEN', 'PLATFORM_PREPARED');
    assert.equal(getSidePanelAuthorId(official), null);
    const authored = createPostCardFixture(role, 'NOTE', 'OPEN', 'USER_CREATED');
    assert.equal(getSidePanelAuthorId(authored), authored.authorId);
  }
});

it('localizes the direct Mission or Bout parent from its own representative Post in every UI language', () => {
  for (const role of ['signal', 'mission'] as const) {
    const post = createPostCardFixture(role, 'NOTE');
    const context = post.boutContext!;
    const parent = role === 'signal' ? context.mission! : context.topic;
    parent.post = {
      ...parent.post!,
      lang: 'fr',
      title: 'Original parent title',
      i18n: {
        title: { en: 'English parent', ja: '日本語の親ポスト', ko: '한국어 상위 포스트' },
      },
    };
    for (const [language, title] of [
      ['en', 'English parent'],
      ['ja', '日本語の親ポスト'],
      ['ko', '한국어 상위 포스트'],
    ] as const) {
      assert.deepEqual(getSidePanelParent(post, language), {
        id: parent.post.id,
        title,
        role: role === 'signal' ? 'MISSION' : 'BOUT',
        lang: language,
        path: `/posts/${parent.post.id}/${language}`,
      });
      const html = render(post, language);
      assert.ok(html.includes(title));
      assert.ok(html.includes(`lang="${language}"`));
      assert.ok(html.includes(`href="/posts/${parent.post.id}/${language}"`));
      assert.doesNotMatch(html, /Original parent title/);
    }
  }
});

it('keeps source parent text for unavailable translations and ignores stale same-language values', () => {
  const post = createPostCardFixture('signal', 'NOTE');
  const parent = post.boutContext!.mission!;
  parent.title = 'Entity fallback';
  parent.post = {
    ...parent.post!,
    lang: 'ko',
    title: '원문 제목',
    i18n: { title: { ko: '오래된 원문', ja: '  ' } },
  };
  for (const language of ['ko', 'ja', 'en']) {
    assert.equal(getSidePanelParent(post, language)?.title, '원문 제목');
    assert.equal(getSidePanelParent(post, language)?.lang, 'ko');
  }
  parent.post = {
    ...parent.post,
    title: null,
    i18n: { title: { en: 'Removed parent title' } },
  };
  assert.equal(getSidePanelParent(post, 'en')?.title, 'Entity fallback');
  post.quote = {
    ...post.boutContext!.quote!,
    accessStatus: 'UNAVAILABLE',
    i18n: { title: { en: 'Private title' } },
  };
  assert.equal(getSidePanelParent(post, 'en'), null);
  assert.doesNotMatch(
    render(post, 'en'),
    /Private title|Removed parent title|Entity fallback/,
  );
});
