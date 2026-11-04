import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type {
  ActivityEntry,
  ActivityPageData,
  ActivityReward,
  ActivitySubmission,
} from '~/lib/activity/types';
import { UiLocaleProvider } from '~/lib/i18n';
import { uiMessages } from '~/lib/i18n/messages';

import {
  ActivityContent,
  ActivityEntryDetails,
  ActivityError,
  ActivityReviewResult,
  ActivityRewardDetails,
  ActivitySkeleton,
} from './activity-content';

const season = {
  id: 'season-0',
  slug: 'season-0',
  title: 'Season 0',
  status: 'ACTIVE' as const,
  unitSymbol: 'BOUT',
  unitDecimals: 18,
  startsAt: '2026-10-01T00:00:00Z',
  submissionsEndAt: '2026-11-01T00:00:00Z',
};
const target = {
  kind: 'MISSION' as const,
  title: 'Compare BTC market evidence',
  href: '/posts/mission',
};
const reward: ActivityReward = {
  id: 'reward-1',
  seasonId: season.id,
  seasonTitle: season.title,
  unitSymbol: 'BOUT',
  unitDecimals: 18,
  amountUnits: '9007199254740993000000000000000001',
  baseAmountUnits: '9007199254740993000000000000000004',
  adjustmentUnits: '-3',
  finalizedAt: '2026-10-12T10:00:00Z',
  target,
  postTitle: 'Evidence from ETF flows',
  postHref: '/posts/my-signal',
  submissionVersion: 2,
  scoreBps: 8000,
  reason: 'Useful evidence',
  adjustments: [
    { id: 'adjustment-1', deltaUnits: '-3', appliedAt: '2026-10-13T11:00:00Z' },
  ],
};
const submissionFields = {
  submissionId: 'submission-group',
  reviewsCloseAt: '2026-10-15T00:00:00Z',
  projectedReward: null,
  canAppeal: false,
  appealUnavailableReason: 'notPublished' as const,
  appeal: null,
};
const entry: ActivityEntry = {
  id: 'signal-1',
  kind: 'signal',
  title: 'Evidence from ETF flows',
  excerpt: 'Comparing two periods',
  href: '/posts/my-signal',
  resumeHref: null,
  status: 'submitted',
  rewardState: 'pending',
  hasMoreSubmissions: false,
  updatedAt: '2026-10-15T03:00:00Z',
  target,
  revisionVersion: 2,
  submissions: [
    {
      ...submissionFields,
      id: 'submission-2',
      bountyTitle: 'BTC evidence',
      seasonId: season.id,
      seasonTitle: season.title,
      version: 2,
      revisionVersion: 2,
      submittedAt: '2026-10-15T03:00:00Z',
      isLatest: true,
      decision: null,
    },
    {
      ...submissionFields,
      id: 'submission-1',
      bountyTitle: 'BTC evidence',
      seasonId: season.id,
      seasonTitle: season.title,
      version: 1,
      revisionVersion: 1,
      submittedAt: '2026-10-14T03:00:00Z',
      isLatest: false,
      decision: {
        id: 'decision-old',
        appealDeadlineAt: '2026-10-17T00:00:00Z',
        stage: 'PROVISIONAL',
        verdict: 'INSUFFICIENT_EVIDENCE',
        scoreBps: 4500,
        rationale: 'Please add comparable evidence.',
        publishedAt: '2026-10-14T04:00:00Z',
      },
    },
  ],
  rewards: [],
};
const page = (changes: Partial<ActivityPageData> = {}): ActivityPageData => ({
  scope: { viewerId: 'viewer', language: 'en' },
  query: { season: 'season-0', tab: 'participation', status: 'all', page: 1 },
  season,
  seasons: [season],
  summary: {
    participationCount: 21,
    draftCount: 1,
    inProgressCount: 20,
    reviewingCount: 2,
    confirmedRewardCount: 1,
    rewardTotals: [reward],
    provisionalRewardTotals: [{ ...reward, amountUnits: '5000000000000000001' }],
    statusCounts: {
      all: 21,
      submitted: 15,
      reviewing: 2,
      results: 3,
      completed: 1,
      draft: 1,
      withdrawn: 0,
    },
  },
  entries: [entry],
  rewards: [reward],
  totalCount: 21,
  pageSize: 20,
  hasPreviousPage: false,
  hasNextPage: true,
  ...changes,
});
function render(node: ReactNode, language = 'en') {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/activity']}>
      <UiLocaleProvider language={language}>{node}</UiLocaleProvider>
    </MemoryRouter>,
  );
}
function content(data: ActivityPageData) {
  return render(
    <ActivityContent data={data} onQueryChange={() => {}} />,
    data.scope.language,
  );
}

test('participation view uses real parent and own post links with status filters, BUI tabs and exact confirmed totals', () => {
  const html = content(page());
  assert.match(html, /My activity/);
  assert.match(html, /aria-label="Select season"/);
  assert.match(html, /data-slot="select-value"[^>]*>Season 0<\/span>/);
  assert.match(html, /href="\/posts\/mission"/);
  assert.match(html, /Evidence from ETF flows/);
  assert.match(html, /data-slot="tabs"/);
  assert.match(html, /data-slot="accordion"/);
  assert.match(html, /data-slot="accordion-header"/);
  assert.match(
    html,
    /<button(?=[^>]*data-slot="accordion-trigger")(?=[^>]*aria-expanded="false")[^>]*>/,
  );
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /Your result and reward will appear after review/);
  assert.doesNotMatch(html, /No reward<|80 points|9007199254740993e/);
  assert.match(html, /9,007,199,254,740,993\.000000000000000001/);
  assert.match(html, /1 of 2/);
});

test('summary renders provisional and confirmed totals separately from current page entries with exact units', () => {
  const html = content(page({ entries: [] }));
  const summary = html.match(/<dl[^>]*>.*?<\/dl>/s)?.[0] ?? '';
  assert.match(summary, /grid-cols-2/);
  assert.match(summary, /@min-\[600px\]:grid-cols-4/);
  assert.match(summary, /Provisional reward/);
  assert.match(summary, /5\.000000000000000001/);
  assert.match(summary, /Confirmed rewards/);
  assert.match(summary, /9,007,199,254,740,993\.000000000000000001/);
  assert.equal((summary.match(/<dt /g) ?? []).length, 4);
});

test('participation status filters use server-wide positive counts, feed-style badges and All labels', () => {
  const data = page();
  data.summary.statusCounts.results = 1234;
  const html = content(data);
  const filters =
    html.match(/aria-label="Participation status"[^>]*>(.*?)<\/div>/s)?.[1] ?? '';
  const buttons = filters.match(/<button.*?<\/button>/gs) ?? [];
  assert.equal(buttons.length, 7);
  assert.match(buttons[0], />All<span/);
  assert.match(buttons[0], /rounded-full bg-brand-soft.*>21<\/span>/);
  assert.match(buttons[3], />1,234<\/span>/);
  assert.doesNotMatch(buttons[6], /bg-brand-soft/);
  assert.match(buttons[6], /Withdrawn/);
  assert.doesNotMatch(filters, /Submitted posts/);
});

test('summary groups each season and currency separately and displays selected-season zero totals', () => {
  const data = page();
  data.query.season = 'all';
  data.summary.provisionalRewardTotals = [
    { ...reward, amountUnits: '5000000000000000000' },
    {
      ...reward,
      seasonId: 'season-1',
      seasonTitle: 'Season 1',
      unitSymbol: 'POINT',
      unitDecimals: 2,
      amountUnits: '123',
    },
  ];
  const summary = content(data).match(/<dl[^>]*>.*?<\/dl>/s)?.[0] ?? '';
  assert.match(summary, /Season 0/);
  assert.match(summary, /Season 1/);
  assert.match(summary, /1\.23.*POINT/);
  const selected = page();
  selected.summary.provisionalRewardTotals = [];
  selected.summary.rewardTotals = [];
  const zeroSummary = content(selected).match(/<dl[^>]*>.*?<\/dl>/s)?.[0] ?? '';
  assert.equal((zeroSummary.match(/>0 <span/g) ?? []).length, 2);
});

test('activity additions use Korean and Japanese labels and remain compatible with older cached summaries', () => {
  for (const [language, all, provisional] of [
    ['ko', '전체', '잠정 보상'],
    ['ja', 'すべて', '暫定報酬'],
  ]) {
    const data = page();
    data.scope.language = language;
    const html = content(data);
    assert.match(html, new RegExp(`>${all}<span`));
    assert.match(html, new RegExp(provisional));
  }
  const stale = page();
  delete (stale.summary as Partial<typeof stale.summary>).provisionalRewardTotals;
  delete (stale.summary as Partial<typeof stale.summary>).statusCounts;
  assert.doesNotThrow(() => content(stale));
});

test('private draft rows have separate resume links and a draft filter, never a published post action', () => {
  const draft: ActivityEntry = {
    ...entry,
    id: 'draft-1',
    kind: 'draft',
    status: 'draft',
    rewardState: 'notApplicable',
    href: null,
    resumeHref: '/posts/compose?draft=draft-1',
    submissions: [],
  };
  const html = content(
    page({
      query: { season: 'season-0', tab: 'participation', status: 'draft', page: 1 },
      entries: [draft],
    }),
  );
  assert.match(html, /href="\/posts\/compose\?draft=draft-1"/);
  assert.match(html, /Continue writing/);
  assert.match(html, /My draft/);
  assert.doesNotMatch(html, /Not confirmed yet/);
  const details = render(<ActivityEntryDetails entry={draft} language="en" />);
  assert.match(details, /This draft is private/);
  assert.doesNotMatch(details, /View contribution|Submission history/);
});

test('submission details distinguish published provisional decisions from final outcomes and retain version history', () => {
  const html = render(<ActivityEntryDetails entry={entry} language="en" />);
  assert.match(html, /Version 2/);
  assert.match(html, /Latest/);
  assert.match(html, /Version 1/);
  assert.match(html, /Provisional result/);
  assert.match(html, /Please add comparable evidence/);
  assert.match(html, /href="\/posts\/my-signal"/);
  assert.doesNotMatch(html, /Final score/);
  assert.match(html, /Review score.*45 points/s);
  assert.match(html, /Rewards are confirmed after review and settlement/);
});

test('reward detail preserves precision in negative adjustments and separates confirmed rewards from payout', () => {
  const html = render(<ActivityRewardDetails reward={reward} language="en" />);
  assert.match(html, /9,007,199,254,740,993\.000000000000000004/);
  assert.match(html, /9,007,199,254,740,993\.000000000000000001/);
  assert.match(html, /−0\.000000000000000003/);
  assert.match(html, /Confirmed rewards may not have been paid out yet/);
  assert.match(html, /Useful evidence/);
  assert.match(html, /Version 2/);
});

const reviewedSubmission = (
  changes: Partial<ActivitySubmission> = {},
): ActivitySubmission => ({
  ...entry.submissions[0],
  canAppeal: true,
  appealUnavailableReason: null,
  projectedReward: { ...reward, amountUnits: '9007199254740993000000000000000001' },
  decision: {
    id: 'decision-provisional',
    stage: 'PROVISIONAL',
    verdict: 'ACCEPTED',
    scoreBps: 8250,
    rationale: 'Strong comparative evidence.',
    appealDeadlineAt: '2026-10-18T00:00:00Z',
    publishedAt: '2026-10-15T00:00:00Z',
  },
  ...changes,
});

test('reward-first cards expose the amount, appeal deadline and post link while review and history start collapsed', () => {
  const submission = reviewedSubmission({
    projectedReward: { ...reward, amountUnits: '5000000000000000001' },
  });
  const data = page({
    entries: [{ ...entry, status: 'results', submissions: [submission] }],
  });
  for (const loading of [false, true]) {
    const html = render(
      <ActivityContent data={data} loading={loading} onQueryChange={() => {}} />,
    );
    const card = html.match(/<article\b.*?<\/article>/s)?.[0] ?? '';
    assert.match(card, /Provisional reward/);
    assert.match(card, /5\.000000000000000001/);
    assert.match(card, /dateTime="2026-10-18T00:00:00Z"/);
    assert.match(card, />Appeal result</);
    assert.match(card, /href="\/posts\/my-signal"/);
    assert.match(
      card,
      /<button(?=[^>]*data-slot="accordion-trigger")(?=[^>]*aria-expanded="false")[^>]*>/,
    );
    assert.doesNotMatch(card, /Strong comparative evidence|Version 2|Not confirmed yet/);
    assert.doesNotMatch(html, /data-slot="skeleton"/);
  }
});

test('multiple latest recruitment results retain their own currencies, deadlines and appeal actions', () => {
  const first = reviewedSubmission({
    bountyTitle: 'First recruitment',
    projectedReward: { ...reward, amountUnits: '5000000000000000000' },
  });
  const second = reviewedSubmission({
    id: 'second-version',
    submissionId: 'second-submission',
    seasonId: 'season-1',
    seasonTitle: 'Season 1',
    bountyTitle: 'Second recruitment',
    projectedReward: {
      ...reward,
      seasonId: 'season-1',
      seasonTitle: 'Season 1',
      unitSymbol: 'POINT',
      unitDecimals: 2,
      amountUnits: '123',
    },
    decision: {
      ...first.decision!,
      id: 'second-decision',
      appealDeadlineAt: '2026-10-19T00:00:00Z',
    },
  });
  const old = reviewedSubmission({
    id: 'old-version',
    isLatest: false,
    projectedReward: { ...reward, amountUnits: '999000000000000000000' },
    canAppeal: false,
    appealUnavailableReason: 'notLatest',
  });
  const html = content(
    page({
      entries: [{ ...entry, status: 'results', submissions: [first, second, old] }],
    }),
  );
  const card = html.match(/<article\b.*?<\/article>/s)?.[0] ?? '';
  assert.match(card, /First recruitment/);
  assert.match(card, /Second recruitment/);
  assert.match(card, /Season 0/);
  assert.match(card, /Season 1/);
  assert.match(card, /5 .*BOUT/);
  assert.match(card, /1\.23 .*POINT/);
  assert.match(card, /dateTime="2026-10-18T00:00:00Z"/);
  assert.match(card, /dateTime="2026-10-19T00:00:00Z"/);
  assert.equal((card.match(/>Appeal result</g) ?? []).length, 2);
  assert.doesNotMatch(card, /999/);
});

test('uncomputed provisional rewards and final decisions awaiting settlement never display a fabricated zero', () => {
  const pending = reviewedSubmission({ projectedReward: null });
  const pendingHtml = render(
    <ActivityReviewResult submission={pending} language="en" targetTitle="Topic" />,
  );
  assert.match(pendingHtml, /Provisional reward calculation pending/);
  assert.doesNotMatch(pendingHtml, /tabular-nums">0 /);
  const final = {
    ...pending,
    canAppeal: false,
    appealUnavailableReason: 'final' as const,
    decision: { ...pending.decision!, stage: 'FINAL' as const },
  };
  const html = content(
    page({
      entries: [
        { ...entry, status: 'completed', rewardState: 'pending', submissions: [final] },
      ],
    }),
  );
  const card = html.match(/<article\b.*?<\/article>/s)?.[0] ?? '';
  assert.match(card, /Reward settlement pending/);
  assert.doesNotMatch(card, /Provisional reward|>Appeal result<|tabular-nums">0 /);
});

test('collapsed participation history retains capped history and appeal details when expanded', () => {
  const submission = reviewedSubmission({
    canAppeal: false,
    appealUnavailableReason: 'alreadyAppealed',
    appeal: {
      id: 'appeal-record',
      decisionId: 'decision-provisional',
      status: 'UPHELD',
      reason: 'Please reconsider the comparison.',
      createdAt: '2026-10-16T10:00:00Z',
      resolvedAt: '2026-10-17T10:00:00Z',
      resolution: 'The original decision stands.',
    },
  });
  const record = {
    ...entry,
    status: 'results' as const,
    hasMoreSubmissions: true,
    submissions: [submission],
  };
  const card =
    content(page({ entries: [record] })).match(/<article\b.*?<\/article>/s)?.[0] ?? '';
  assert.doesNotMatch(
    card,
    /Please reconsider the comparison|The original decision stands|Strong comparative evidence/,
  );
  const details = render(<ActivityEntryDetails entry={record} language="en" />);
  assert.match(details, /Please reconsider the comparison/);
  assert.match(details, /The original decision stands/);
  assert.match(details, /Strong comparative evidence/);
  assert.match(details, /Latest 1 submissions/);
});

test('review results filter follows reviewing, with exact provisional amount and a separate appeal deadline', () => {
  const html = content(
    page({
      query: { season: 'season-0', tab: 'participation', status: 'results', page: 1 },
      summary: { ...page().summary, rewardTotals: [] },
      entries: [
        { ...entry, status: 'results', submissions: [reviewedSubmission()], rewards: [] },
      ],
    }),
  );
  assert.match(html, />In review<.*>Review results<.*>Finalized</s);
  assert.match(html, /aria-pressed="true"[^>]*><span[^>]*>Review results/);
  assert.match(html, /Provisional result.*Accepted/s);
  assert.match(html, /Provisional reward/);
  assert.match(html, /9,007,199,254,740,993\.000000000000000001/);
  assert.match(html, /Appeal deadline.*dateTime="2026-10-18T00:00:00Z"/s);
  assert.match(html, /Appeal result/);
  assert.match(html, /Not final yet\. The amount may change after an appeal review/);
  assert.doesNotMatch(html, /data-slot="skeleton"|Reward confirmed/);
});

test('rejected provisional results remain appealable and show a zero provisional reward', () => {
  const submission = reviewedSubmission({
    projectedReward: { ...reward, amountUnits: '0' },
    decision: { ...reviewedSubmission().decision!, verdict: 'REJECTED', scoreBps: 0 },
  });
  const html = render(
    <ActivityReviewResult submission={submission} language="en" targetTitle="Topic" />,
  );
  assert.match(html, /Not accepted/);
  assert.match(html, /Provisional reward/);
  assert.match(html, /tabular-nums">0 /);
  assert.match(html, /Appeal result/);
});

test('expired provisional results await finalization while an active appeal retains its own status', () => {
  const expired = reviewedSubmission({
    canAppeal: false,
    appealUnavailableReason: 'deadlinePassed',
  });
  const html = render(
    <ActivityReviewResult submission={expired} language="en" targetTitle="Topic" />,
  );
  assert.match(html, /Appeals closed · Awaiting final result/);
  assert.doesNotMatch(html, />Appeal result</);
  const pending = render(
    <ActivityReviewResult
      submission={{
        ...expired,
        appealUnavailableReason: 'alreadyAppealed',
        appeal: {
          id: 'appeal-1',
          decisionId: 'decision-provisional',
          status: 'REVIEWING',
          reason: 'Please compare the cited period.',
          createdAt: '2026-10-16T10:00:00Z',
          resolvedAt: null,
          resolution: null,
        },
      }}
      language="en"
      targetTitle="Topic"
    />,
  );
  assert.match(pending, /Appeal under review/);
  assert.doesNotMatch(pending, /Please compare the cited period/);
  assert.doesNotMatch(pending, /Awaiting final result|>Appeal result</);
});

test('final decisions without a reward use the finalized filter and never offer an appeal', () => {
  const final = reviewedSubmission({
    canAppeal: false,
    appealUnavailableReason: 'final',
    projectedReward: null,
    decision: { ...reviewedSubmission().decision!, stage: 'FINAL', verdict: 'REJECTED' },
  });
  const html = content(
    page({
      query: { season: 'season-0', tab: 'participation', status: 'completed', page: 1 },
      entries: [
        { ...entry, status: 'completed', submissions: [final], rewardState: 'none' },
      ],
    }),
  );
  assert.match(html, /Final result.*Not accepted/s);
  assert.match(html, /No reward/);
  assert.doesNotMatch(
    html.match(/<article.*?<\/article>/s)?.[0] ?? '',
    /Provisional reward|>Appeal result</,
  );
});

test('all supported locales label provisional results and the appeal action', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const html = render(
      <ActivityReviewResult
        submission={reviewedSubmission()}
        language={language}
        targetTitle="Topic"
      />,
      language,
    );
    assert.doesNotMatch(html, /activity\.(?:appeal|provisional|verdict)/);
    assert.match(html, /dateTime="2026-10-18T00:00:00Z"/);
  }
});

test('all-season totals retain distinct currencies and season labels', () => {
  const html = content(
    page({
      query: { season: 'all', tab: 'rewards', status: 'all', page: 1 },
      season: null,
      summary: {
        ...page().summary,
        rewardTotals: [
          reward,
          {
            seasonId: 'season-1',
            seasonTitle: 'Season 1',
            unitSymbol: 'POINT',
            unitDecimals: 0,
            amountUnits: '70',
          },
        ],
      },
    }),
  );
  assert.match(html, /Season 0/);
  assert.match(html, /Season 1/);
  assert.match(html, /data-slot="select-value"[^>]*>All seasons[^<]*<\/span>/);
  assert.match(html, /POINT/);
  assert.match(html, /BOUT/);
  assert.match(html, /Reward details/);
});

test('guest data stays private while ordinary navigation retains the server-rendered participation list', () => {
  const guest = content(page({ scope: { viewerId: null, language: 'en' } }));
  assert.match(guest, /Log in/);
  assert.doesNotMatch(guest, /Evidence from ETF flows|9,007,199|Continue writing/);
  const loading = render(
    <ActivityContent data={page()} loading onQueryChange={() => {}} />,
  );
  assert.doesNotMatch(loading, /data-slot="skeleton"/);
  assert.match(loading, /Evidence from ETF flows/);
  assert.match(loading, /aria-busy="true"/);
  const skeleton = render(<ActivitySkeleton />);
  assert.match(skeleton, /role="status"/);
  assert.match(skeleton, /Loading your activity/);
});

test('empty participation, filtered records, drafts, rewards and failures remain distinct', () => {
  for (const [tab, status, expected] of [
    ['participation', 'all', 'Make your first contribution'],
    ['participation', 'draft', 'No drafts in progress'],
    ['participation', 'reviewing', 'No matching participation'],
    ['rewards', 'all', 'No confirmed rewards yet'],
  ] as const) {
    const html = content(
      page({
        entries: [],
        rewards: [],
        query: { season: 'season-0', tab, status, page: 1 },
        hasNextPage: false,
      }),
    );
    assert.match(html, new RegExp(expected));
    assert.match(html, /href="\/explore"/);
  }
  const error = render(<ActivityError retry={() => {}} />);
  assert.match(error, /role="alert"/);
  assert.match(error, /Could not load your activity/);
  assert.doesNotMatch(error, /first contribution/);
  const unavailable = render(<ActivityError retry={() => {}} unavailable />);
  assert.match(unavailable, /href="\/activity"/);
});

test('activity dictionaries share keys and interpolation across all three locales', () => {
  const keys = Object.keys(uiMessages.en.activity).sort();
  for (const language of ['ko', 'en', 'ja'] as const) {
    const dictionary = uiMessages[language].activity;
    assert.deepEqual(Object.keys(dictionary).sort(), keys);
    for (const key of keys)
      assert.deepEqual(
        dictionary[key].match(/\{\{\w+\}\}/g)?.sort(),
        uiMessages.en.activity[key].match(/\{\{\w+\}\}/g)?.sort(),
      );
    const html = content(page({ scope: { viewerId: 'viewer', language } }));
    assert.match(html, new RegExp(dictionary.title));
    assert.doesNotMatch(html, /activity\.|\{\{/);
  }
});

test('a final review does not imply zero reward before settlement; finalized zero and free participation have distinct labels', () => {
  const completed = { ...entry, status: 'completed' as const };
  const pending = content(page({ entries: [completed] }));
  assert.match(pending, /Result finalized · Reward settlement pending/);
  assert.doesNotMatch(pending, /No reward<|No reward was allocated/);
  const pendingDetails = render(<ActivityEntryDetails entry={completed} language="en" />);
  assert.match(pendingDetails, /review result is final.*settlement is complete/s);
  assert.doesNotMatch(pendingDetails, /No reward was allocated/);
  const none = { ...completed, rewardState: 'none' as const };
  assert.match(content(page({ entries: [none] })), /No reward/);
  assert.match(
    render(<ActivityEntryDetails entry={none} language="en" />),
    /No reward was allocated/,
  );
  const free = { ...entry, submissions: [], rewardState: 'notApplicable' as const };
  const freeHtml = content(page({ entries: [free] }));
  assert.match(freeHtml, /Participation without a bounty/);
  assert.doesNotMatch(freeHtml, /Not confirmed yet/);
});

test('bounded submission history is labeled as recent rather than complete', () => {
  const html = render(
    <ActivityEntryDetails entry={{ ...entry, hasMoreSubmissions: true }} language="en" />,
  );
  assert.match(html, /Latest 2 submissions/);
});

test('redacted published content is unavailable, while an empty draft stays untitled', () => {
  const redacted = {
    ...entry,
    title: null,
    excerpt: null,
    href: null,
    target: { ...target, title: null, href: null },
  };
  const html = content(page({ entries: [redacted] }));
  assert.match(html, /Post unavailable/);
  assert.doesNotMatch(html, /Untitled contribution/);
  const draft = {
    ...redacted,
    kind: 'draft' as const,
    status: 'draft' as const,
    rewardState: 'notApplicable' as const,
  };
  assert.match(content(page({ entries: [draft] })), /Untitled contribution/);
});

test('a directly selected rewards tab is rendered on the server and remains visible during tab navigation', () => {
  const data = page({
    query: { season: 'season-0', tab: 'rewards', status: 'all', page: 1 },
  });
  for (const loading of [false, true]) {
    const html = render(
      <ActivityContent data={data} loading={loading} onQueryChange={() => {}} />,
    );
    assert.match(html, /Reward details/);
    assert.match(html, /Evidence from ETF flows/);
    assert.doesNotMatch(html, /data-slot="skeleton"|Make your first contribution/);
  }
});

test('notification targets are keyboard focusable without opening review details', () => {
  const submissionHtml = content(
    page({ focus: { entryId: entry.id, submissionId: 'submission-group' } }),
  );
  assert.match(submissionHtml, /id="activity-entry-signal-1"/);
  assert.match(submissionHtml, /tabindex="-1"/);
  assert.match(submissionHtml, /data-activity-focused="true"/);
  assert.doesNotMatch(submissionHtml, /Please add comparable evidence/);
  const rewardHtml = content(
    page({
      query: { season: season.id, tab: 'rewards', status: 'all', page: 1 },
      focus: { rewardId: reward.id },
    }),
  );
  assert.match(rewardHtml, /id="activity-reward-reward-1"/);
  assert.match(rewardHtml, /data-activity-focused="true"/);
});
