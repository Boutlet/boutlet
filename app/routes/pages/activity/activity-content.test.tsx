import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type {
  ActivityEntry,
  ActivityPageData,
  ActivityReward,
} from '~/lib/activity/types';
import { UiLocaleProvider } from '~/lib/i18n';
import { uiMessages } from '~/lib/i18n/messages';

import {
  ActivityContent,
  ActivityEntryDetails,
  ActivityError,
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
      id: 'submission-1',
      bountyTitle: 'BTC evidence',
      seasonId: season.id,
      seasonTitle: season.title,
      version: 1,
      revisionVersion: 1,
      submittedAt: '2026-10-14T03:00:00Z',
      isLatest: false,
      decision: {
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
  assert.match(html, /data-slot="collapsible"/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /Not confirmed yet/);
  assert.doesNotMatch(html, /No reward<|80 points|45 points|9007199254740993e/);
  assert.match(html, /9,007,199,254,740,993\.000000000000000001/);
  assert.match(html, /1 of 2/);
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
  assert.match(html, /Provisional review result/);
  assert.match(html, /Please add comparable evidence/);
  assert.match(html, /href="\/posts\/my-signal"/);
  assert.doesNotMatch(html, /Final score|45 points/);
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
  assert.match(pending, /Not confirmed yet/);
  assert.doesNotMatch(pending, /No reward<|No reward was allocated/);
  const pendingDetails = render(<ActivityEntryDetails entry={completed} language="en" />);
  assert.match(pendingDetails, /Rewards are confirmed after review and settlement/);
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
