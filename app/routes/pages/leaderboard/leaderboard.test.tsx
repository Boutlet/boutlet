import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { ComponentProps } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import ts from 'typescript';

import { UiLocaleProvider, useUiTranslation } from '~/lib/i18n';
import { uiMessages } from '~/lib/i18n/messages';
import type {
  LeaderboardEntry,
  LeaderboardPageData,
  LeaderboardSeason,
} from '~/lib/leaderboard/types';

import { LeaderboardContent, LeaderboardError } from './leaderboard-content';

const season: LeaderboardSeason = {
  id: 'season-0',
  slug: 'season-0',
  title: 'Season 0',
  status: 'ACTIVE',
  unitSymbol: 'BOUT',
  unitDecimals: 18,
  startsAt: '2026-10-01T00:00:00Z',
  submissionsEndAt: '2026-11-01T00:00:00Z',
};
const entry: LeaderboardEntry = {
  rank: 2,
  position: 3,
  tied: true,
  user: {
    id: 'viewer',
    handle: 'jin',
    displayName: 'Jin',
    avatarUrl: null,
    avatarBlurhash: null,
  },
  amountUnits: '9007199254740993000000000000000001',
  contributionCount: 3,
  boutCount: 2,
};
const page = (changes: Partial<LeaderboardPageData> = {}): LeaderboardPageData => ({
  scope: { viewerId: 'viewer', language: 'en' },
  query: { season: 'season-0', view: 'all', page: 2 },
  season,
  seasons: [season],
  entries: [entry],
  myEntry: entry,
  totalParticipants: 65,
  pageSize: 20,
  hasPreviousPage: true,
  hasNextPage: true,
  asOf: '2026-10-15T06:40:00Z',
  ...changes,
});
function render(data: LeaderboardPageData) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/leaderboard']}>
      <UiLocaleProvider language={data.scope.language}>
        <LeaderboardContent data={data} onSeasonChange={() => {}} />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
}

test('SSR preserves every reward digit and ties, links profiles and keeps season in page links without auxiliary controls', () => {
  const html = render(page());
  assert.match(html, /9,007,199,254,740,993\.000000000000000001/);
  assert.match(html, /Tied #2/);
  assert.match(html, /href="\/@jin"/);
  assert.doesNotMatch(html, /view=nearby|Near me|All rankings/);
  assert.match(html, /href="\/leaderboard\?season=season-0&amp;page=3"/);
  assert.match(html, /2 of 4/);
  assert.doesNotMatch(html, /<details|How rankings work|2026-10-15 06:40 UTC/);
  assert.doesNotMatch(html, /Only rewards with completed admin review and settlement/);
});

test('SSR distinguishes no published season, first reviewed award, login and no personal rank', () => {
  const empty = {
    entries: [],
    myEntry: null,
    totalParticipants: 0,
    hasPreviousPage: false,
    hasNextPage: false,
  };
  const noSeason = render(page({ ...empty, season: null, seasons: [] }));
  assert.match(noSeason, /The next season is on its way/);
  assert.doesNotMatch(noSeason, /My season rank|<table/);
  const first = render(page(empty));
  assert.match(first, /Waiting for our first contributors/);
  assert.match(
    first,
    /Season rankings will appear once contribution awards are approved and review closes/,
  );
  assert.doesNotMatch(first, /reviewed and settled/);
  assert.match(first, /href="\/explore"/);
  const guest = render(
    page({
      ...empty,
      scope: { viewerId: null, language: 'en' },
      query: { season: 'season-0', view: 'all', page: 1 },
    }),
  );
  assert.match(guest, /Waiting for our first contributors/);
  assert.match(guest, /Log in/);
  assert.match(guest, /season rank and cumulative rewards/);
  const noRank = render(
    page({
      ...empty,
      entries: [entry],
      totalParticipants: 10,
      query: { season: 'season-0', view: 'all', page: 1 },
    }),
  );
  assert.match(
    noRank,
    /Your rank will appear once your award is approved and review closes/,
  );
  assert.match(noRank, /<table/);
});

test('multiple seasons expose a selector alongside overall ranking pagination', () => {
  const html = render(
    page({
      query: { season: 'season-0', view: 'all', page: 1 },
      seasons: [
        season,
        {
          ...season,
          id: 'old',
          slug: 'old',
          title: 'Previous season',
          status: 'ARCHIVED',
        },
      ],
    }),
  );
  assert.match(html, /aria-label="Select season"/);
  assert.match(html, /Previous season/);
  assert.match(html, /Leaderboard pages/);
  assert.doesNotMatch(html, /view=nearby/);
});

test('all three locales render translated rankings with matching message keys and placeholders', () => {
  const keys = Object.keys(uiMessages.en.leaderboard).sort();
  for (const language of ['en', 'ja', 'ko'] as const) {
    const dictionary = uiMessages[language].leaderboard;
    assert.deepEqual(Object.keys(dictionary).sort(), keys);
    for (const key of keys)
      assert.deepEqual(
        dictionary[key].match(/\{\{\w+\}\}/g)?.sort(),
        uiMessages.en.leaderboard[key].match(/\{\{\w+\}\}/g)?.sort(),
      );
    const html = render(page({ scope: { viewerId: 'viewer', language } }));
    assert.match(html, new RegExp(dictionary.title));
    assert.ok(html.includes(dictionary.reward));
    assert.ok(html.includes(dictionary.subtitle));
    assert.ok(html.includes(dictionary.shortContributions.replace('{{count}}', '3')));
    assert.doesNotMatch(html, /leaderboard\.|\{\{/);
  }
});

test('SSR describes provisional awards without presenting the total as finalized or restoring removed controls', () => {
  const html = render(page());
  assert.match(html, /Cumulative rewards/);
  assert.match(html, /3 included contributions/);
  assert.match(html, /Includes approved provisional awards after review closes/);
  assert.match(html, /Ranks and amounts may change following appeals/);
  assert.doesNotMatch(html, /Confirmed rewards|confirmed contributions/);
  assert.doesNotMatch(html, /How rankings work|<details|Updated |Near me|All rankings/);
});

test('server errors show a retry state and unavailable views link back to the leaderboard', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <LeaderboardError retry={() => {}} />
    </UiLocaleProvider>,
  );
  assert.match(html, /role="alert"/);
  assert.match(html, /Could not load the leaderboard/);
  assert.doesNotMatch(html, /first contributors|next season/);
  const unavailable = renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language="en">
        <LeaderboardError retry={() => {}} unavailable />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
  assert.match(unavailable, /This leaderboard view is unavailable/);
  assert.match(unavailable, /href="\/leaderboard"/);
  assert.doesNotMatch(unavailable, /Try again/);
});

const { outputText } = ts.transpileModule(
  readFileSync(new URL('./leaderboard.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

test('account and language transitions suppress stale personal rows until revalidation', () => {
  for (const current of [
    { user: { id: 'other' }, lang: 'en' },
    { user: null, lang: 'en' },
    { user: { id: 'viewer' }, lang: 'ko' },
  ]) {
    const effects: (() => void)[] = [];
    let revalidations = 0;
    const mocks: Record<string, unknown> = {
      'react/jsx-runtime': jsxRuntime,
      react: { useEffect: (effect: () => void) => effects.push(effect) },
      'react-router': {
        useNavigation: () => ({ state: 'idle' }),
        useRevalidator: () => ({
          state: 'idle',
          revalidate: () => {
            revalidations++;
          },
        }),
        useSearchParams: () => [new URLSearchParams(), () => {}],
      },
      '~/.server/controllers/leaderboard/leaderboard.controller': {
        leaderboardLoader: () => {},
      },
      '~/components/page-seo': {
        PageSeo: () => null,
        pageSeoRouteHandle: { pageSeo: true },
      },
      '~/hooks/use-root-loader-data': { default: () => current },
      '~/lib/i18n': { useUiTranslation },
      './leaderboard-content': { LeaderboardContent, LeaderboardError },
    };
    const module = { exports: {} as typeof import('./leaderboard') };
    new Function('require', 'module', 'exports', outputText)(
      (name: string) => {
        assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
        return mocks[name];
      },
      module,
      module.exports,
    );
    const Page = module.exports.default;
    const props = {
      loaderData: page(),
      params: {},
      matches: [],
    } as unknown as ComponentProps<typeof Page>;
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="en">
        <Page {...props} />
      </UiLocaleProvider>,
    );
    assert.match(html, /Loading rankings/);
    assert.doesNotMatch(html, /Jin|9,007,199|My season rank/);
    effects.forEach((effect) => effect());
    assert.equal(revalidations, 1);
  }
});
