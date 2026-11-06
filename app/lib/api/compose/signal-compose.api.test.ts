import assert from 'node:assert/strict';
import { it } from 'node:test';

import { ComposeDraftController } from '~/lib/posts/compose/compose-draft-controller';
import { choiceDraft } from '~/lib/posts/participation-choice';

import { participationChoice } from '../../../../tests/fixtures/participation-choice';
import {
  createSignalComposePersistence,
  isSignalComposeReward,
  SignalComposeRequestError,
} from './signal-compose.api';
const bundle = {
  filesById: {},
  linkPreviewsById: {},
  paywallsByKey: {},
  attachments: [],
};

for (const missionId of [null, 'mission'])
  it(`a full loader context cannot overwrite the current ${missionId ? 'Mission' : 'Bout'} selection or enter mutation payloads`, async (t) => {
    const choice = participationChoice({
      selectedOptionId: 'option-a',
      ...(missionId
        ? { scope: 'MISSION', targetId: missionId, ownerKey: `MISSION:${missionId}` }
        : {}),
    });
    const context = {
      boutId: 'bout',
      missionId,
      choice,
      quote: { id: 'source' },
      reward: { status: 'NONE', bounty: null },
      bundle: { ...bundle, draft: null },
      initialChannel: null,
      slot: { postId: 'draft', revision: 2 },
    };
    const requests: Array<{ path: string; body: Record<string, unknown> }> = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
      const body = JSON.parse(String(init?.body));
      requests.push({ path: String(url), body });
      if (String(url).endsWith('/publish'))
        return Response.json({
          post: { id: 'draft' },
          signalId: 'signal',
          filesById: {},
        });
      return Response.json({
        ...saved(3),
        choice: { ...choice, selectedOptionId: 'option-b' },
      });
    });
    const adapter = createSignalComposePersistence(context, 2);
    await adapter.save({
      postId: 'draft',
      editorDocument: [],
      choice: choiceDraft(choice, 'option-b'),
    });
    const body = requests[0].body;
    assert.deepEqual(body.choice, choiceDraft(choice, 'option-b'));
    assert.deepEqual(body.editorDocument, []);
    assert.deepEqual(
      Object.keys(body).sort(),
      [
        'boutId',
        'missionId',
        'postId',
        'editorDocument',
        'choice',
        'channelId',
        'expectedRevision',
      ].sort(),
    );
    await adapter.publish('draft', null);
    assert.deepEqual(
      Object.keys(requests[1].body).sort(),
      [
        'boutId',
        'missionId',
        'postId',
        'channelId',
        'expectedRevision',
        'idempotencyKey',
      ].sort(),
    );
    assert.equal(requests[1].body.expectedRevision, 3);
  });

it('a full no-choice loader context does not add a choice or server-only metadata to autosaves', async (t) => {
  const context = {
    boutId: 'bout',
    missionId: null,
    choice: null,
    slot: { postId: null, revision: 0 },
    bundle: { ...bundle, draft: null },
    reward: { status: 'NONE', bounty: null },
  };
  let body: Record<string, unknown> = {};
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    body = JSON.parse(String(init?.body));
    return Response.json(saved(1));
  });
  await createSignalComposePersistence(context, 0).save({ editorDocument: [] });
  for (const key of ['choice', 'slot', 'bundle', 'reward'])
    assert.equal(Object.hasOwn(body, key), false);
});

it('choice-only changes share ordered autosave snapshots and an old completion cannot overwrite the latest choice', async (t) => {
  const bodies: any[] = [];
  const choice = participationChoice();
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    bodies.push(body);
    if (bodies.length === 1) await waiting;
    return Response.json({
      ...saved(body.expectedRevision + 1),
      choice: { ...choice, selectedOptionId: body.choice.selectedOptionId },
    });
  });
  const observed: unknown[] = [];
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: null },
    1,
    undefined,
    (value) => observed.push(value),
  );
  const initial = {
    editorDocument: [{ type: 'paragraph', content: 'same text' }],
    choice: choiceDraft(choice, null),
  };
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: initial,
    dependencies: adapter,
  });
  t.after(controller.deactivate);
  controller.update({ ...initial, choice: choiceDraft(choice, 'option-a') });
  const saving = controller.flush();
  controller.update({ ...initial, choice: choiceDraft(choice, 'option-b') });
  release();
  await saving;
  assert.deepEqual(
    bodies.map((body) => [body.expectedRevision, body.choice.selectedOptionId]),
    [
      [1, 'option-a'],
      [2, 'option-b'],
    ],
  );
  assert.equal(controller.getSnapshot().dirty, false);
  // Save responses update only persistence revision/reward; they cannot rewind
  // a more recent local choice. Explicit context recovery owns replacement.
  assert.deepEqual(observed, []);
});

it('choice drift recovers metadata before retrying an unsavable snapshot, retaining the authored text', async (t) => {
  const choice = participationChoice();
  const replacement = {
    ...choice,
    versionId: 'choice-v2',
    configHash: 'b'.repeat(64),
    selectedOptionId: null,
  };
  const events: string[] = [];
  const bodies: any[] = [];
  let refreshed = false;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(String(init?.body));
    if (String(url).endsWith('/refresh-context')) {
      events.push('refresh');
      refreshed = true;
      return Response.json({ ...saved(3), choice: replacement });
    }
    bodies.push(body);
    events.push('save');
    if (!refreshed)
      return Response.json(
        { error: { message: 'signal-choice-context-changed' } },
        { status: 409 },
      );
    return Response.json({ ...saved(body.expectedRevision + 1), choice: replacement });
  });
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: { editorDocument: [] },
    dependencies: createSignalComposePersistence({ boutId: 'bout', missionId: null }, 2),
  });
  t.after(controller.deactivate);
  controller.update({
    editorDocument: [{ type: 'paragraph', content: 'Never discard my text' }],
    choice: choiceDraft(choice, 'option-a'),
  });
  await assert.rejects(controller.flush(), SignalComposeRequestError);
  assert.equal(controller.canRecover(), true);
  await controller.recover();
  assert.deepEqual(events, ['save', 'refresh', 'save']);
  assert.equal(bodies[1].choice.versionId, 'choice-v2');
  assert.equal(bodies[1].choice.selectedOptionId, null);
  assert.equal(bodies[1].editorDocument[0].content, 'Never discard my text');
  assert.equal(controller.getSnapshot().dirty, false);
});

it('a brand-new unsaved choice draft can recover changed options without losing text or adopting another draft', async (t) => {
  const choice = participationChoice();
  const replacement = { ...choice, versionId: 'choice-v2', configHash: 'b'.repeat(64) };
  const events: string[] = [];
  let refreshed = false;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).includes('/context?')) {
      events.push('context');
      refreshed = true;
      return Response.json({
        boutId: 'bout',
        missionId: null,
        choice: replacement,
        reward: { status: 'NONE', bounty: null },
        initialChannel: null,
        slot: { revision: 0, postId: null },
        bundle: { ...bundle, draft: null },
        quote: {
          kind: 'BOUT',
          id: 'source',
          title: null,
          previewText: null,
          lang: 'EN',
          publishedAt: null,
          publicationOrigin: 'PLATFORM_PREPARED',
          authorPresentation: 'NONE',
          author: null,
          thumbnail: null,
        },
      });
    }
    const body = JSON.parse(String(init?.body));
    events.push('save');
    if (!refreshed)
      return Response.json(
        { error: { message: 'signal-choice-context-changed' } },
        { status: 409 },
      );
    assert.equal(body.editorDocument[0].content, 'Unsaved local writing');
    assert.equal(body.choice.versionId, 'choice-v2');
    return Response.json({ ...saved(1), choice: replacement });
  });
  const controller = new ComposeDraftController({
    initialValue: { editorDocument: [] },
    dependencies: createSignalComposePersistence({ boutId: 'bout', missionId: null }, 0),
  });
  t.after(controller.deactivate);
  controller.update({
    editorDocument: [{ type: 'paragraph', content: 'Unsaved local writing' }],
    choice: choiceDraft(choice, 'option-a'),
  });
  await assert.rejects(controller.flush());
  await controller.recover();
  assert.deepEqual(events, ['save', 'context', 'save']);
  assert.equal(controller.getSnapshot().postId, 'draft');
  assert.equal(controller.getSnapshot().dirty, false);
});
function saved(revision: number, postId = 'draft') {
  return {
    ...bundle,
    reward: { status: 'NONE', bounty: null },
    post: { id: postId, type: 'NOTE' },
    draft: { id: postId, type: 'NOTE', updatedAt: '2026-10-13' },
    slot: { revision, postId },
  };
}
it('scopes autosaves to target, advances server revision and keeps profile destination explicit', async (t) => {
  const bodies: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    bodies.push(body);
    return Response.json(saved(body.expectedRevision + 1));
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    5,
  );
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: { editorDocument: [] },
    dependencies: adapter,
  });
  t.after(controller.deactivate);
  controller.update({
    channelId: 'other-public',
    editorDocument: [{ type: 'paragraph', content: 'one' }],
  });
  await controller.flush();
  controller.update({ editorDocument: [{ type: 'paragraph', content: 'two' }] });
  await controller.flush();
  assert.deepEqual(
    bodies.map((x) => [x.boutId, x.missionId, x.postId, x.expectedRevision, x.channelId]),
    [
      ['bout', 'mission', 'draft', 5, 'other-public'],
      ['bout', 'mission', 'draft', 6, null],
    ],
  );
  assert.equal(controller.getSnapshot().postId, 'draft');
  assert.equal(Object.hasOwn(bodies[0], 'accessMode'), false);
});
it('retries an uncertain publication with the same command key and preserves draft on server rejection', async (t) => {
  const requests: any[] = [];
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return ++attempts === 1
      ? Response.json({ error: { message: 'signal-compose-conflict' } }, { status: 409 })
      : Response.json({ ...bundle, post: { id: 'draft' }, signalId: 'signal' });
  });
  const adapter = createSignalComposePersistence({ boutId: 'bout', missionId: null }, 2);
  await assert.rejects(adapter.publish('draft', undefined), /draft|초안|下書き/i);
  await adapter.publish('draft', undefined);
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.equal(requests[1].expectedRevision, 2);
});
it('rejects foreign draft identities and nonadvancing revision responses', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(saved(4, 'foreign')),
  );
  const adapter = createSignalComposePersistence({ boutId: 'bout', missionId: null }, 4);
  await assert.rejects(adapter.save({ postId: 'draft', editorDocument: [] }), TypeError);
  mock.mock.mockImplementation(async () => Response.json(saved(4)));
  await assert.rejects(adapter.save({ postId: 'draft', editorDocument: [] }), TypeError);
});
it('discards only the matching context slot and seeds the next draft with the returned revision', async (t) => {
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body);
    return Response.json(
      String(url).endsWith('/discard')
        ? { slot: { revision: 8, postId: null } }
        : saved(9, 'next'),
    );
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    7,
  );
  await adapter.remove('draft');
  await adapter.save({ editorDocument: [] });
  assert.equal(requests[0].postId, 'draft');
  assert.equal(requests[0].missionId, 'mission');
  assert.equal(requests[1].expectedRevision, 8);
  assert.equal(requests[1].postId, undefined);
});

it('refreshes changed reward context only on an explicit action after pending body is saved, then rotates the publication key', async (t) => {
  const calls: Array<{ path: string; body: any }> = [];
  let publishes = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = String(url).split('/').pop()!;
    const body = JSON.parse(String(init?.body));
    calls.push({ path, body });
    if (path === 'draft') return Response.json(saved(body.expectedRevision + 1));
    if (path === 'refresh-context')
      return Response.json({
        slot: { postId: 'draft', revision: body.expectedRevision + 1 },
        reward: { status: 'NONE', bounty: null },
      });
    return ++publishes === 1
      ? Response.json(
          { error: { message: 'signal-reward-context-changed' } },
          { status: 409 },
        )
      : Response.json({ ...bundle, post: { id: 'draft' }, signalId: 'signal' });
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    2,
  );
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: { editorDocument: [] },
    dependencies: adapter,
  });
  t.after(controller.deactivate);
  await assert.rejects(controller.publish());
  assert.equal(controller.canRecover(), true);
  assert.equal(calls.length, 1);
  const key = calls[0].body.idempotencyKey;
  await controller.recover();
  assert.deepEqual(
    calls.map((call) => call.path),
    ['publish', 'refresh-context'],
  );
  assert.equal(calls[1].body.expectedRevision, 2);
  assert.equal(controller.getSnapshot().postId, 'draft');
  assert.equal(controller.getSnapshot().status, 'saved');
  assert.equal(controller.canRecover(), false);
  controller.update({
    editorDocument: [{ type: 'paragraph', content: 'my retained body' }],
  });
  await controller.publish();
  assert.equal(calls[2].path, 'draft');
  assert.equal(calls[2].body.expectedRevision, 3);
  assert.equal(calls[3].body.expectedRevision, 4);
  assert.notEqual(calls[3].body.idempotencyKey, key);
  assert.equal(controller.getSnapshot().status, 'published');
});

const rewardInfo = {
  status: 'AVAILABLE',
  bounty: {
    id: 'reward',
    title: 'First-use observations',
    description: 'Share evidence.',
    seasonTitle: 'Season 0',
    target: { kind: 'MISSION', id: 'mission', title: 'Compare the first use' },
    budget: {
      budgetUnits: '1000000000',
      maxAwardUnits: '1250000',
      unitSymbol: 'BOUT',
      unitDecimals: 6,
      displayBudget: '1,000 BOUT',
      displayMaxAward: '1.25 BOUT',
      displaySeasonParticipantCap: '5 BOUT',
    },
    opensAt: '2026-10-12T00:00:00.000Z',
    submissionsCloseAt: '2026-10-14T00:00:00.000Z',
    reviewsCloseAt: '2026-10-15T00:00:00.000Z',
    awardEnvironment: 'TESTNET',
    policy: {
      rubric: ['Evidence quality (60%)'],
      eligibility: ['Approval is required'],
      deliverables: ['Sources'],
      termsText: 'Testnet reward after review.',
      minimumScoreBps: 6000,
      requireEvidence: true,
      minimumEvidenceCount: 1,
      appealWindowSeconds: 259200,
      acceptedEvidenceKinds: ['LINK'],
      responsibleActorKind: 'HUMAN',
      allowedAuthorKinds: ['HUMAN'],
      excludedAffiliations: ['PLATFORM'],
    },
  },
};
it('validates public reward denomination, exact target, conditions and explicit drift shapes', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  assert.equal(isSignalComposeReward(rewardInfo, target), true);
  assert.equal(isSignalComposeReward({ status: 'NONE', bounty: null }, target), true);
  assert.equal(isSignalComposeReward({ status: 'CHANGED', bounty: null }, target), true);
  for (const invalid of [
    { ...rewardInfo, status: 'CHANGED' },
    {
      ...rewardInfo,
      bounty: {
        ...rewardInfo.bounty,
        target: { kind: 'MISSION', id: 'other', title: 'Other' },
      },
    },
    {
      ...rewardInfo,
      bounty: {
        ...rewardInfo.bounty,
        budget: { ...rewardInfo.bounty.budget, displayBudget: '1 BOUT' },
      },
    },
    {
      ...rewardInfo,
      bounty: {
        ...rewardInfo.bounty,
        budget: { ...rewardInfo.bounty.budget, unitDecimals: 19 },
      },
    },
    { ...rewardInfo, bounty: { ...rewardInfo.bounty, opensAt: 'not-a-date' } },
    {
      ...rewardInfo,
      bounty: {
        ...rewardInfo.bounty,
        policy: { ...rewardInfo.bounty.policy, minimumScoreBps: 10001 },
      },
    },
  ])
    assert.equal(isSignalComposeReward(invalid, target), false);
  assert.equal(
    isSignalComposeReward(
      {
        ...rewardInfo,
        bounty: {
          ...rewardInfo.bounty,
          target: { kind: 'BOUT', id: 'bout', title: 'Parent Bout' },
        },
      },
      target,
    ),
    true,
  );
});

const seasonInfo = {
  description: 'Explore community topics during Season 0.',
  status: 'ACTIVE',
  startsAt: '2026-10-01T00:00:00.000Z',
  submissionsEndAt: '2026-11-01T00:00:00.000Z',
  reviewsEndAt: '2026-11-15T00:00:00.000Z',
};
it('accepts optional supported-language season terms and legacy responses without translations', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  assert.equal(isSignalComposeReward(rewardInfo, target), true);
  for (const termsTextI18n of [
    {},
    { en: 'English **terms**' },
    { ja: '日本語の規約', ko: '한국어 약관' },
    { en: '', ja: '  \n', ko: 'x'.repeat(50_000) },
  ]) {
    assert.equal(
      isSignalComposeReward(
        {
          ...rewardInfo,
          bounty: {
            ...rewardInfo.bounty,
            policy: { ...rewardInfo.bounty.policy, termsText: null, termsTextI18n },
          },
        },
        target,
      ),
      true,
    );
  }
});
it('rejects malformed, unsupported-language and unbounded translated season terms', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  for (const termsTextI18n of [
    null,
    undefined,
    [],
    'English terms',
    { fr: 'Conditions' },
    { 'en-US': 'English terms' },
    { en: null },
    { en: 42 },
    { en: ['terms'] },
    { en: { toString: () => 'terms' } },
    { en: 'x'.repeat(50_001) },
    { ko: '유효한 약관', unexpected: 'not public terms' },
  ]) {
    assert.equal(
      isSignalComposeReward(
        {
          ...rewardInfo,
          bounty: {
            ...rewardInfo.bounty,
            policy: { ...rewardInfo.bounty.policy, termsTextI18n },
          },
        },
        target,
      ),
      false,
    );
  }
});
it('accepts public season details while preserving compatibility with rewards without them', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  assert.equal(isSignalComposeReward(rewardInfo, target), true);
  for (const status of [
    'DRAFT',
    'SCHEDULED',
    'ACTIVE',
    'REVIEWING',
    'FINALIZED',
    'ARCHIVED',
    'CANCELED',
  ]) {
    assert.equal(
      isSignalComposeReward(
        {
          ...rewardInfo,
          bounty: { ...rewardInfo.bounty, season: { ...seasonInfo, status } },
        },
        target,
      ),
      true,
    );
  }
  for (const description of [null, '', 'x'.repeat(50_000)]) {
    assert.equal(
      isSignalComposeReward(
        {
          ...rewardInfo,
          bounty: {
            ...rewardInfo.bounty,
            season: {
              ...seasonInfo,
              description,
              reviewsEndAt: seasonInfo.submissionsEndAt,
            },
          },
        },
        target,
      ),
      true,
    );
  }
});
it('rejects malformed, unbounded and chronologically invalid season details', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  for (const season of [
    null,
    undefined,
    [],
    {},
    { ...seasonInfo, description: 42 },
    { ...seasonInfo, description: 'x'.repeat(50_001) },
    { ...seasonInfo, status: 'PAUSED' },
    { ...seasonInfo, status: { toString: () => 'ACTIVE' } },
    { ...seasonInfo, startsAt: '2026-10-01' },
    { ...seasonInfo, submissionsEndAt: '2026-11-01T00:00:00+00:00' },
    { ...seasonInfo, reviewsEndAt: 'not-a-date' },
    { ...seasonInfo, startsAt: seasonInfo.submissionsEndAt },
    { ...seasonInfo, startsAt: seasonInfo.reviewsEndAt },
    { ...seasonInfo, reviewsEndAt: seasonInfo.startsAt },
  ]) {
    assert.equal(
      isSignalComposeReward(
        { ...rewardInfo, bounty: { ...rewardInfo.bounty, season } },
        target,
      ),
      false,
    );
  }
});
it('does not replace displayed reward or advance draft revision for invalid season metadata', async (t) => {
  const events: any[] = [];
  const revisions: number[] = [];
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    revisions.push(body.expectedRevision);
    return Response.json({
      ...saved(body.expectedRevision + 1),
      reward: {
        ...rewardInfo,
        bounty: {
          ...rewardInfo.bounty,
          season: ++attempts === 1 ? { ...seasonInfo, status: 'UNSAFE' } : seasonInfo,
        },
      },
    });
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    0,
    (reward) => events.push(reward),
  );
  await assert.rejects(adapter.save({ editorDocument: [] }), TypeError);
  assert.deepEqual(events, []);
  await adapter.save({ editorDocument: [] });
  assert.deepEqual(revisions, [0, 0]);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].bounty.season, seasonInfo);
});

it('updates the displayed frozen reward after autosave and explicit refresh, then clears it on discard', async (t) => {
  const events: any[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(String(init?.body));
    const path = String(url).split('/').pop();
    return Response.json(
      path === 'draft'
        ? { ...saved(body.expectedRevision + 1), reward: rewardInfo }
        : path === 'refresh-context'
          ? {
              slot: { postId: 'draft', revision: body.expectedRevision + 1 },
              reward: { status: 'NONE', bounty: null },
            }
          : { slot: { postId: null, revision: body.expectedRevision + 1 } },
    );
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    0,
    (reward) => events.push(reward),
  );
  await adapter.save({ editorDocument: [] });
  await adapter.recover!('draft');
  await adapter.remove('draft');
  assert.deepEqual(events, [
    rewardInfo,
    { status: 'NONE', bounty: null },
    { status: 'NONE', bounty: null },
  ]);
});

it('rejects mismatched reward context without updating the reference conditions', async (t) => {
  const events: any[] = [];
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...saved(1), reward: rewardInfo }),
  );
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: null },
    0,
    (reward) => events.push(reward),
  );
  await assert.rejects(adapter.save({ editorDocument: [] }), TypeError);
  assert.deepEqual(events, []);
});

it('validates past public conditions separately from reward eligibility and rejects active or foreign closed metadata', () => {
  const target = { boutId: 'bout', missionId: 'mission' };
  const closedBounty = { ...rewardInfo.bounty, status: 'CLOSED' };
  for (const status of ['NONE', 'CHANGED']) {
    assert.equal(
      isSignalComposeReward({ status, bounty: null, closedBounty }, target),
      true,
    );
    assert.equal(isSignalComposeReward({ status, bounty: null }, target), true);
    for (const invalid of [
      null,
      undefined,
      {},
      rewardInfo.bounty,
      { ...closedBounty, status: 'OPEN' },
      { ...closedBounty, status: { toString: () => 'CLOSED' } },
      { ...closedBounty, target: { kind: 'MISSION', id: 'foreign', title: 'Foreign' } },
      { ...closedBounty, budget: { ...closedBounty.budget, displayBudget: '999 BOUT' } },
      { ...closedBounty, policy: { ...closedBounty.policy, minimumScoreBps: -1 } },
    ])
      assert.equal(
        isSignalComposeReward({ status, bounty: null, closedBounty: invalid }, target),
        false,
      );
  }
  assert.equal(isSignalComposeReward({ ...rewardInfo, closedBounty }, target), false);
  for (const status of ['REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'])
    assert.equal(
      isSignalComposeReward(
        { status: 'NONE', bounty: null, closedBounty: { ...closedBounty, status } },
        target,
      ),
      true,
    );
});

it('preserves closed conditions through autosave and explicit refresh without restoring reward eligibility', async (t) => {
  const closedBounty = { ...rewardInfo.bounty, status: 'CLOSED' };
  const events: any[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(String(init?.body));
    return Response.json(
      String(url).endsWith('/draft')
        ? {
            ...saved(body.expectedRevision + 1),
            reward: { status: 'CHANGED', bounty: null, closedBounty },
          }
        : {
            slot: { postId: 'draft', revision: body.expectedRevision + 1 },
            reward: { status: 'NONE', bounty: null, closedBounty },
          },
    );
  });
  const adapter = createSignalComposePersistence(
    { boutId: 'bout', missionId: 'mission' },
    0,
    (reward) => events.push(reward),
  );
  await adapter.save({ editorDocument: [] });
  await adapter.recover!('draft');
  assert.deepEqual(events, [
    { status: 'CHANGED', bounty: null, closedBounty },
    { status: 'NONE', bounty: null, closedBounty },
  ]);
});
