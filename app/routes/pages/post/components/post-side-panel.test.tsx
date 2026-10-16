import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import type { SafePost } from '~/common/types/data.types';
import { discoveryPostListFilter } from '~/lib/posts/discovery-posts';
import {
  authorOtherPostsFilter,
  relatedPostsFilter,
  selectOtherPosts,
} from '~/lib/posts/post-side-panel';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import {
  getSidePanelAuthorId,
  getSidePanelParent,
  selectSidePanelConnections,
  sidePanelConnectionsFilter,
} from './post-side-panel-context';

const requirePackage = createRequire(import.meta.url);
const scope = { viewerId: null, language: 'ko' };
type QueryState = {
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  isFetching?: boolean;
  data?: { pages: { items: SafePost[] }[] };
};
type Filter = {
  connectedToPostId?: string;
  connectedPostType?: string;
  channelId?: string;
  authorId?: string;
};
const pending: QueryState = { isPending: true, isSuccess: false, isError: false };
const failed: QueryState = { isPending: false, isSuccess: false, isError: true };
const success = (items: SafePost[] = []): QueryState => ({
  isPending: false,
  isSuccess: true,
  isError: false,
  data: { pages: [{ items }] },
});
const key = (filter: Filter) =>
  filter.connectedToPostId
    ? `${filter.connectedToPostId}:${filter.connectedPostType}`
    : filter.channelId
      ? `channel:${filter.channelId}`
      : `author:${filter.authorId}`;

function fixture(post: SafePost) {
  let desktop = true;
  const states = new Map<string, QueryState>();
  const requests: string[] = [];
  const mocks: Record<string, unknown> = {
    '@tanstack/react-query': {
      useQueryClient: () => ({}),
      useInfiniteQuery: ({ filter }: { filter: Filter }) => {
        requests.push(key(filter));
        return states.get(key(filter)) ?? pending;
      },
    },
    '~/hooks/use-media-query': { useDesktopQuery: () => desktop },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/lib/posts/home-posts-cache': {
      postListOptions: (
        _client: unknown,
        _scope: unknown,
        filter: Filter & { discovery?: Filter },
      ) => ({
        filter: filter.discovery ?? filter,
      }),
    },
    '~/lib/posts/discovery-posts': { discoveryPostListFilter },
    '~/lib/posts/post-connections': {
      connectedPostsPath: (id: string) => `/posts/${id}/connections`,
    },
    '~/lib/posts/post-side-panel': {
      authorOtherPostsFilter,
      relatedPostsFilter,
      selectOtherPosts,
    },
    './post-side-panel-context': {
      getSidePanelAuthorId,
      getSidePanelParent,
      selectSidePanelConnections,
      sidePanelConnectionsFilter,
    },
    './post-side-panel-recruitment': {
      PostSidePanelRecruitment: () => <div>ready-recruitment</div>,
    },
    './post-table-of-contents': { PostTableOfContents: () => <nav>ready-toc</nav> },
    '~/routes/layouts/components/side-panel/side-panel-context': {
      PageSidePanel: ({ children }: { children: ReactNode }) => <aside>{children}</aside>,
    },
    '~/components/domain/post/side-panel-sections': {
      SidePanelPostSection: ({
        title,
        page,
      }: {
        title: string;
        page: { items: SafePost[] };
      }) => (
        <section data-loaded={title}>
          {page.items.map((item) => (
            <div key={item.id}>{item.id}</div>
          ))}
        </section>
      ),
    },
    '~/components/domain/post/side-panel-skeleton': {
      SidePanelSectionSkeleton: ({ title, count }: { title: string; count: number }) => (
        <section data-loading={title} data-count={count} />
      ),
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./post-side-panel.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (['react', 'react/jsx-runtime'].includes(name)) return requirePackage(name);
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  const { PostSidePanel } = module.exports;
  return {
    states,
    requests,
    setDesktop: (value: boolean) => {
      desktop = value;
    },
    render: () =>
      renderToStaticMarkup(
        <PostSidePanel
          post={post}
          scope={scope}
          resources={{ paywallsByPostId: {} }}
          contentRef={{ current: null }}
        />,
      ),
  };
}

it('shows pending Bout connection sections while retaining its ready TOC and recruitment details', () => {
  const post = createPostCardFixture('bout', 'NOTE');
  const f = fixture(post);
  const html = f.render();
  assert.match(html, /ready-toc/);
  assert.match(html, /ready-recruitment/);
  assert.match(html, /data-loading="posts.sidePanelNewSignals" data-count="3"/);
  assert.match(html, /data-loading="posts.sidePanelTopicMissions" data-count="2"/);
  assert.equal((html.match(/data-loading=/g) ?? []).length, 2);
  assert.doesNotMatch(html, /posts.sidePanelContinuedStories/);

  f.setDesktop(false);
  assert.doesNotMatch(f.render(), /data-loading=/);
});

it('shows independent Mission signals and channel recommendation placeholders, then drops settled empty sections', () => {
  const post = { ...createPostCardFixture('mission', 'NOTE'), channelId: 'channel-one' };
  const f = fixture(post);
  assert.match(f.render(), /data-loading="posts.sidePanelMissionSignals"/);
  assert.match(f.render(), /data-loading="posts.sidePanelReferencePosts"/);
  f.states.set(`${post.id}:signal`, success());
  f.states.set('channel:channel-one', failed);
  assert.doesNotMatch(f.render(), /data-loading=|data-loaded=/);
});

it('shows Signal sibling and quote placeholders without disabled Bout or Mission placeholders', () => {
  const post = createPostCardFixture('signal', 'NOTE');
  const f = fixture(post);
  const html = f.render();
  assert.match(html, /data-loading="posts.sidePanelOtherSignals"/);
  assert.match(html, /data-loading="posts.sidePanelContinuedStories"/);
  assert.equal((html.match(/data-loading=/g) ?? []).length, 2);
});

it('retains cached connection content during refresh and omits failed cached excerpts', () => {
  const post = createPostCardFixture('bout', 'NOTE');
  const f = fixture(post);
  const signal = { ...createPostCardFixture('signal', 'NOTE'), id: 'cached-signal' };
  f.states.set(`${post.id}:signal`, { ...success([signal]), isFetching: true });
  f.states.set(`${post.id}:mission`, failed);
  const html = f.render();
  assert.match(html, /cached-signal/);
  assert.doesNotMatch(html, /data-loading=/);
  f.states.set(`${post.id}:signal`, {
    ...failed,
    data: { pages: [{ items: [signal] }] },
  });
  assert.doesNotMatch(f.render(), /cached-signal|data-loading=/);
});

it('keeps a placeholder through the empty channel to pending author fallback, then shows author results', () => {
  const post = { ...createPostCardFixture('standard', 'NOTE'), channelId: 'channel-one' };
  const f = fixture(post);
  f.states.set(`${post.id}:quote`, success());
  assert.match(f.render(), /data-loading="posts.readNext_ed582"/);
  f.states.set('channel:channel-one', success());
  assert.match(f.render(), /data-loading="posts.moreFromThisAuthor_b51e5"/);
  const other = { ...post, id: 'author-story' };
  f.states.set(`author:${post.authorId}`, { ...success([other]), isFetching: true });
  const loaded = f.render();
  assert.match(loaded, /author-story/);
  assert.doesNotMatch(loaded, /data-loading=/);

  f.states.set(`author:${post.authorId}`, failed);
  assert.doesNotMatch(f.render(), /data-loading=|author-story/);
  f.states.set(`author:${post.authorId}`, success());
  assert.doesNotMatch(f.render(), /data-loading=|data-loaded=/);
});

it('never requests fallback author content when the channel query fails', () => {
  const post = { ...createPostCardFixture('standard', 'NOTE'), channelId: 'channel-one' };
  const f = fixture(post);
  f.states.set(`${post.id}:quote`, success());
  f.states.set('channel:channel-one', failed);
  assert.doesNotMatch(f.render(), /data-loading=|data-loaded=/);
  assert.ok(f.requests.every((request) => !request.startsWith('author:')));
});
