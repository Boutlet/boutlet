import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ComponentType, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const requirePackage = createRequire(import.meta.url);
const scope = { viewerId: null, language: 'ko' };
const postPage = { items: [{ id: 'post-one' }], resources: {} };
const loadedData = {
  scope,
  recruitments: postPage,
  stories: postPage,
  authors: postPage,
  channels: [{ id: 'channel-one' }],
  topics: [{ value: 'bitcoin' }],
};
type Data = typeof loadedData;
type Query = {
  isInitialPending: boolean;
  isFetching?: boolean;
  data?: Data;
};
type SkeletonSection = { kind: string; count?: number };
type PanelProps = { channelId?: string; symbol?: string };

function pageSection(label: string) {
  return function PageSection({ page }: { page?: typeof postPage }) {
    return page?.items.length ? <section>{label}</section> : null;
  };
}

function fixture(path: string, name: string) {
  let query: Query = { isInitialPending: true };
  let skeletonSections: readonly SkeletonSection[] = [];
  const mocks: Record<string, unknown> = {
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/lib/posts/post-side-panel': {
      SIDE_PANEL_RECRUITMENTS_LIMIT: 3,
      SIDE_PANEL_ISSUES_LIMIT: 5,
    },
    '~/lib/side-panel/use-side-panel-data': {
      useSidePanelData: () => ({ ...query, scope }),
    },
    './side-panel-context': {
      PageSidePanel: ({ children }: { children: ReactNode }) => <aside>{children}</aside>,
    },
    '~/routes/layouts/components/side-panel/side-panel-context': {
      PageSidePanel: ({ children }: { children: ReactNode }) => <aside>{children}</aside>,
    },
    '~/components/domain/post/side-panel-skeleton': {
      SidePanelSkeleton: ({ sections }: { sections: readonly SkeletonSection[] }) => {
        skeletonSections = sections;
        return (
          <div
            role="status"
            aria-busy="true"
            data-sections={sections
              .map(({ kind, count }) => `${kind}:${count}`)
              .join(',')}
          >
            sidebar-loading
          </div>
        );
      },
    },
    './side-panel-recruitments': {
      SidePanelRecruitments: pageSection('recruitments'),
    },
    './side-panel-issues': { SidePanelIssues: pageSection('stories') },
    '~/components/domain/post/side-panel-sections': {
      SidePanelPostSection: pageSection('recruitments'),
    },
    '~/components/domain/post/post-side-panel-list': {
      PostSidePanelList: ({ posts }: { posts: unknown[] }) =>
        posts.length ? <section>stories</section> : null,
    },
    '~/components/domain/post/side-panel-discovery': {
      SidePanelAuthorsSection: pageSection('authors'),
      SidePanelChannelsSection: ({ channels }: { channels?: unknown[] }) =>
        channels?.length ? <section>channels</section> : null,
      SidePanelTopicsSection: ({ topics }: { topics?: unknown[] }) =>
        topics?.length ? <section>topics</section> : null,
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const module = { exports: {} as Record<string, ComponentType<PanelProps>> };
  new Function('require', 'module', 'exports', source)(
    (dependency: string) => {
      if (Object.hasOwn(mocks, dependency)) return mocks[dependency];
      if (dependency === 'react/jsx-runtime') return requirePackage(dependency);
      throw new Error(`Unexpected live dependency: ${dependency}`);
    },
    module,
    module.exports,
  );
  const Panel = module.exports[name];
  return {
    setQuery(value: Query) {
      query = value;
    },
    skeletonSections: () => skeletonSections,
    render: (props: PanelProps = {}) => renderToStaticMarkup(<Panel {...props} />),
  };
}

for (const { name, path, label, props, expected } of [
  {
    name: 'SidePanelDefault',
    path: './side-panel-default.tsx',
    label: 'default sidebar',
    props: {},
    expected: [
      { kind: 'recruitments', count: 1 },
      { kind: 'posts', count: 2 },
    ],
  },
  {
    name: 'ChannelSidePanel',
    path: '../../../pages/channels/components/channel-side-panel.tsx',
    label: 'channel directory',
    props: {},
    expected: [
      { kind: 'recruitments', count: 1 },
      { kind: 'authors', count: 2 },
      { kind: 'channels', count: 1 },
    ],
  },
  {
    name: 'ChannelSidePanel',
    path: '../../../pages/channels/components/channel-side-panel.tsx',
    label: 'channel detail',
    props: { channelId: 'channel-one' },
    expected: [
      { kind: 'recruitments', count: 1 },
      { kind: 'authors', count: 2 },
    ],
  },
  {
    name: 'MarketSidePanel',
    path: '../../../pages/markets/components/market-side-panel.tsx',
    label: 'market directory',
    props: {},
    expected: [
      { kind: 'recruitments', count: 1 },
      { kind: 'posts', count: 2 },
      { kind: 'topics', count: 3 },
    ],
  },
  {
    name: 'MarketSidePanel',
    path: '../../../pages/markets/components/market-side-panel.tsx',
    label: 'market detail',
    props: { symbol: 'BTC' },
    expected: [
      { kind: 'recruitments', count: 1 },
      { kind: 'posts', count: 2 },
      { kind: 'topics', count: 3 },
    ],
  },
] as const) {
  it(`${label} uses a compact loading preview instead of the full content limit`, () => {
    const f = fixture(path, name);
    const pending = f.render(props);

    assert.deepEqual(f.skeletonSections(), expected);
    assert.ok(
      pending.includes(
        `data-sections="${expected.map(({ kind, count }) => `${kind}:${count}`).join(',')}"`,
      ),
    );
  });
}

for (const [name, path, expectedSections] of [
  ['SidePanelDefault', './side-panel-default.tsx', ['recruitments', 'stories']],
  [
    'ChannelSidePanel',
    '../../../pages/channels/components/channel-side-panel.tsx',
    ['recruitments', 'authors', 'channels'],
  ],
  [
    'MarketSidePanel',
    '../../../pages/markets/components/market-side-panel.tsx',
    ['recruitments', 'stories', 'topics'],
  ],
] as const) {
  it(`${name} replaces initial placeholders with all available sections together`, () => {
    const f = fixture(path, name);
    const pending = f.render();
    assert.match(pending, /role="status" aria-busy="true"/);
    assert.match(pending, /sidebar-loading/);
    assert.doesNotMatch(pending, /<section/);

    f.setQuery({ isInitialPending: false, data: loadedData });
    const ready = f.render();
    assert.doesNotMatch(ready, /sidebar-loading|aria-busy/);
    for (const section of expectedSections) {
      assert.ok(ready.includes(`<section>${section}</section>`));
    }

    f.setQuery({ isInitialPending: false, isFetching: true, data: loadedData });
    assert.equal(f.render(), ready, 'a background refresh keeps the visible sections');
  });

  it(`${name} removes placeholders after empty results, errors, or disabled queries`, () => {
    const f = fixture(path, name);
    f.setQuery({
      isInitialPending: false,
      data: {
        ...loadedData,
        recruitments: { ...postPage, items: [] },
        stories: { ...postPage, items: [] },
        authors: { ...postPage, items: [] },
        channels: [],
        topics: [],
      },
    });
    assert.doesNotMatch(f.render(), /sidebar-loading|aria-busy|<section/);

    f.setQuery({ isInitialPending: false });
    assert.doesNotMatch(f.render(), /sidebar-loading|aria-busy|<section/);
  });
}
