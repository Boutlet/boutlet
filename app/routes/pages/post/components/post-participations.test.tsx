import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import { it } from 'node:test';

import * as reactQuery from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';
import ts from 'typescript';

import type { SafePost } from '~/common/types/data.types';
import * as boundary from '~/components/data/streamed-infinite-list-boundary';
import * as choiceUi from '~/components/domain/post/participation-choice';
import * as postHeader from '~/components/domain/post/post-item/components/post-item-header';
import * as preview from '~/components/domain/post/post-item/utils/post-article-preview';
import * as icons from '~/components/icons';
import * as button from '~/components/ui/primitives/button';
import * as skeleton from '~/components/ui/primitives/skeleton';
import * as date from '~/lib/date';
import * as i18n from '~/lib/i18n';
import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import { getListSession, resetListSession } from '~/lib/lists/list-session';
import * as count from '~/lib/numbers/format-count';
import * as compose from '~/lib/posts/compose/signal-compose';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import * as authorPresentation from '~/lib/posts/post-bout-presentation';
import * as connections from '~/lib/posts/post-connections';
import * as postList from '~/lib/posts/post-list';
import * as localizedPath from '~/lib/posts/post-localized-path';
import * as participations from '~/lib/posts/post-participations';
import {
  createPostCardFixture,
  postStoryResources,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

const requirePackage = createRequire(import.meta.url);
const defaultScope: HomePostsScope = { viewerId: null, language: 'ko' };
const source = createPostCardFixture('bout', 'ARTICLE');
const signal = (id: string): SafePost => ({
  ...createPostCardFixture('signal', 'ARTICLE'),
  id,
  title: `참여 제목 ${id}`,
  previewText: `참여 내용 ${id}`,
  commentCount: 5,
  reactionCount: 7,
  reactionSummary: undefined,
});
const page = (items: SafePost[], totalCount?: number): HomePostsPage => ({
  items,
  resources: postStoryResources,
  nextCursor: 'more-signals',
  fetchedAt: Date.now(),
  ...(totalCount !== undefined && { totalCount }),
});
class ListScopeChangedError extends Error {}

/** Inject only the list API edge, so rendering never imports the server or DB. */
function fixture({
  post = source,
  scope = defaultScope,
  initialPage,
  error,
  language = scope.language,
}: {
  post?: SafePost;
  scope?: HomePostsScope;
  initialPage?: HomePostsPage;
  error?: Error;
  language?: string;
} = {}) {
  const client = new reactQuery.QueryClient();
  const key = postList.postListKey(
    scope,
    participations.postParticipationsFilter(post.id),
  );
  if (initialPage) {
    client.setQueryData(key, { pages: [initialPage], pageParams: [null] });
    if (error)
      client
        .getQueryCache()
        .find({ queryKey: key })!
        .setState({ error, status: 'error' });
  }
  let optionsCalls = 0;
  let restCalls = 0;
  const queryOptions: Array<Parameters<typeof reactQuery.useInfiniteQuery>[0]> = [];
  const mocks: Record<string, unknown> = {
    '@tanstack/react-query': {
      ...reactQuery,
      useInfiniteQuery: (options: Parameters<typeof reactQuery.useInfiniteQuery>[0]) => {
        queryOptions.push(options);
        return reactQuery.useInfiniteQuery(options);
      },
    },
    'react-router': router,
    '~/components/data/streamed-infinite-list-boundary': boundary,
    '~/components/domain/post/participation-choice': choiceUi,
    '~/components/domain/post/post-item/components/post-item-header': postHeader,
    '~/components/domain/post/post-item/utils/post-article-preview': preview,
    '~/components/icons': icons,
    '~/components/ui/primitives/button': button,
    '~/components/ui/primitives/skeleton': skeleton,
    '~/lib/date': date,
    '~/lib/i18n': i18n,
    '~/lib/numbers/format-count': count,
    '~/lib/posts/compose/signal-compose': compose,
    '~/lib/posts/home-posts.api': { ListScopeChangedError },
    '~/lib/posts/home-posts-cache': {
      postListOptions: (
        _client: unknown,
        requestedScope: HomePostsScope,
        filters: postList.PostListFilters,
      ) => {
        optionsCalls += 1;
        return createInfiniteListOptions({
          queryKey: postList.postListKey(requestedScope, filters),
          fetchPage: async () => {
            restCalls += 1;
            return page([signal('rest-signal')]);
          },
        });
      },
    },
    '~/lib/posts/post-bout-presentation': authorPresentation,
    '~/lib/posts/post-connections': connections,
    '~/lib/posts/post-list': postList,
    '~/lib/posts/post-localized-path': localizedPath,
    '~/lib/posts/post-participations': participations,
  };
  const compiled = ts.transpileModule(
    readFileSync(new URL('./post-participations.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', compiled)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (['react', 'react/jsx-runtime'].includes(name)) return requirePackage(name);
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  const { PostParticipations } = module.exports;
  const node = (streamedPage?: Promise<HomePostsPage>, generation?: number) => (
    <reactQuery.QueryClientProvider client={client}>
      <i18n.UiLocaleProvider language={language}>
        <router.MemoryRouter initialEntries={[`/posts/${post.id}/ja`]}>
          <PostParticipations
            post={post}
            scope={scope}
            page={streamedPage}
            generation={generation}
          />
        </router.MemoryRouter>
      </i18n.UiLocaleProvider>
    </reactQuery.QueryClientProvider>
  );
  return {
    client,
    key,
    node,
    queryOptions,
    optionsCalls: () => optionsCalls,
    restCalls: () => restCalls,
    render: () => renderToStaticMarkup(node()),
  };
}

function streamedMarkup(node: ReactNode) {
  return new Promise<string>((resolve, reject) => {
    const output = new PassThrough();
    let html = '';
    output.on('data', (chunk) => {
      html += chunk.toString();
    });
    output.on('end', () => {
      clearTimeout(deadline);
      resolve(html);
    });
    output.on('error', reject);
    const renderer = renderToPipeableStream(node, {
      onAllReady: () => renderer.pipe(output),
      onShellError: reject,
      onError: () => {
        /* Await uses the component's REST fallback. */
      },
    });
    const deadline = setTimeout(() => renderer.abort(), 2000);
  });
}

it('server-renders three actual Signal cards and both filtered full-list links', async () => {
  const f = fixture();
  const initial = page([signal('one'), signal('two'), signal('three')], 4);
  const html = await streamedMarkup(f.node(Promise.resolve(initial)));
  assert.equal((html.match(/data-slot="participation-card"/g) ?? []).length, 3);
  assert.equal(
    (html.match(/href="\/posts\/bui-article-bout\/connections\?type=signal"/g) ?? [])
      .length,
    2,
  );
  assert.match(html, /data-list-item-id="participation:one"/);
  assert.match(html, /참여 제목 one|참여 내용 one/);
  assert.match(html, /Minji/);
  assert.match(html, /<time /);
  assert.match(html, /data-slot="avatar"/);
  assert.match(html, /aria-label="댓글 5개"/);
  assert.match(html, /aria-label="반응 7개"/);
  assert.doesNotMatch(html, /data-slot="post-quote|href="\/@|<button/);
  assert.equal((html.match(/<a /g) ?? []).length, 5);
  assert.equal(f.restCalls(), 0);
  assert.deepEqual(f.client.getQueryData(f.key), {
    pages: [initial],
    pageParams: [null],
  });
  assert.ok(f.queryOptions.every((options) => options.refetchOnMount === true));
});

it('shows the full-list button only when four or more participations exist', () => {
  const viewAll = /href="\/posts\/bui-article-bout\/connections\?type=signal"/g;
  const items = [signal('one'), signal('two'), signal('three')];
  for (const totalCount of [undefined, 0, 3] as const) {
    const html = fixture({ initialPage: page(items, totalCount) }).render();
    assert.equal((html.match(viewAll) ?? []).length, 1, String(totalCount));
    assert.equal((html.match(/data-slot="button"/g) ?? []).length, 0, String(totalCount));
  }
  const html = fixture({ initialPage: page(items, 4) }).render();
  assert.equal((html.match(viewAll) ?? []).length, 2);
  assert.equal((html.match(/data-slot="button"/g) ?? []).length, 1);
});

it('guards ordinary posts and Signals before initializing any list query', () => {
  for (const variant of ['standard', 'signal'] as const) {
    const f = fixture({ post: createPostCardFixture(variant, 'NOTE') });
    assert.equal(f.render(), '');
    assert.equal(f.optionsCalls(), 0);
  }
});

it('defensively deduplicates, excludes other roles, and caps cached data at three', () => {
  const f = fixture({
    initialPage: page([
      source,
      signal('one'),
      signal('one'),
      createPostCardFixture('mission', 'NOTE'),
      signal('two'),
      signal('three'),
      signal('four'),
    ]),
  });
  const html = f.render();
  assert.equal((html.match(/data-slot="participation-card"/g) ?? []).length, 3);
  assert.equal((html.match(/data-list-item-id="participation:one"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /참여 제목 four|참여 요청에서/);
});

it('uses the list scope language for previews and complete localized detail links independently of the source URL', () => {
  const translated = {
    ...signal('translated/id'),
    title: '원문 제목',
    previewText: '원문 미리보기',
    i18n: {
      localizationVersion: 2,
      title: { ko: '원문 제목', en: 'English title' },
      previewText: { ko: '원문 미리보기', en: 'English preview' },
    },
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'body',
            type: 'paragraph',
            content: [{ type: 'text', text: '원문 본문' }],
          },
        ],
      },
      i18nByBlockId: { body: { content: { ko: '원문 본문', en: 'English body' } } },
    },
  } as SafePost;
  const f = fixture({
    scope: { viewerId: 'reader', language: 'en' },
    initialPage: page([translated]),
  });
  const html = f.render();
  assert.match(html, /English title/);
  assert.match(html, /English preview/);
  assert.match(html, /href="\/posts\/translated%2Fid\/en"/);
  assert.doesNotMatch(html, /原文|원문 제목|\/translated%2Fid\/ja/);
});

it('renders a titleless contribution as an excerpt and preserves Signal attribution under an unattributed parent', () => {
  const parent = createPostCardFixture('bout', 'ARTICLE', 'OPEN', 'PLATFORM_PREPARED');
  const item = {
    ...signal('titleless'),
    title: null,
    previewText: 'A titleless contribution',
  };
  const html = fixture({ post: parent, initialPage: page([item]) }).render();
  assert.match(html, /A titleless contribution/);
  assert.match(html, /data-author-presentation="PROFILE"/);
  assert.match(html, /Minji/);
  assert.doesNotMatch(html, /Boutlet|GIWA|인용한 포스트/);
  const missingAuthor = fixture({
    initialPage: page([{ ...item, author: null }]),
  }).render();
  assert.match(missingAuthor, /사용자/);
  assert.doesNotMatch(missingAuthor, /Minji/);
});

it('shows a localized empty prompt and existing Bout or Mission compose destination even with a stale positive count', () => {
  for (const variant of ['bout', 'mission'] as const) {
    const post = createPostCardFixture(variant, 'ARTICLE');
    const html = fixture({ post, initialPage: page([]) }).render();
    assert.match(html, /첫 참여글로 이야기를 이어가 보세요/);
    assert.match(html, /href="\/compose\/signal\?boutId=bui-topic/);
    if (variant === 'mission') assert.match(html, /&amp;missionId=bui-mission/);
    else assert.doesNotMatch(html, /missionId=/);
    assert.match(html, /tabular-nums">0<\/span>/);
    assert.doesNotMatch(html, /data-slot="participation-card"/);
  }
});

it('does not gate existing contributions on absent or zero parent counts', () => {
  for (const connectedSignalCount of [undefined, 0]) {
    const post = {
      ...source,
      boutContext: { ...source.boutContext!, connectedSignalCount },
    };
    assert.match(
      fixture({ post, initialPage: page([signal('actual')]) }).render(),
      /참여 제목 actual/,
    );
  }
});

it('renders three BUI skeleton cards for both stream and REST pending states', () => {
  const f = fixture();
  for (const html of [f.render(), renderToStaticMarkup(f.node(new Promise(() => {})))]) {
    assert.equal((html.match(/data-slot="participation-skeleton"/g) ?? []).length, 3);
    assert.match(html, /data-slot="skeleton"/);
    assert.match(html, /aria-label="참여글을 불러오는 중" aria-busy="true"/);
    assert.doesNotMatch(html, /data-slot="participation-card"|첫 참여글/);
  }
});

it('shows retry on general errors and hides stale cards, including cached refetch failures', () => {
  const f = fixture({
    initialPage: page([signal('stale-private-signal')]),
    error: new Error('network'),
  });
  const html = f.render();
  assert.match(html, /role="alert"/);
  assert.match(html, /참여글을 불러오지 못했어요/);
  assert.match(html, /다시 시도/);
  assert.doesNotMatch(html, /stale-private-signal|data-slot="participation-card"/);
});

it('hides the entire section after scope or source access errors', () => {
  for (const error of [
    new ListScopeChangedError(),
    new connections.PostConnectionsUnavailableError(),
  ]) {
    assert.equal(fixture({ initialPage: page([signal('private')]), error }).render(), '');
  }
});

it('uses the REST query child when an SSR stream fails, and refuses stale generation data', async () => {
  const f = fixture();
  const html = await streamedMarkup(f.node(Promise.reject(new Error('stream failed'))));
  assert.match(html, /participation-skeleton/);
  assert.equal(f.optionsCalls(), 1);
  const generation = getListSession(f.client).generation;
  resetListSession(f.client);
  const stalePage = page([signal('outdated-signal')]);
  const stale = await streamedMarkup(f.node(Promise.resolve(stalePage), generation));
  assert.equal(stale, '');
  assert.equal(f.client.getQueryData(f.key), undefined);
});

it('has complete English, Japanese, and Korean section state messages', () => {
  for (const language of ['en', 'ja', 'ko']) {
    const translate = i18n.createUiTranslator(language);
    for (const name of [
      'participationsViewAll',
      'participationsEmpty',
      'participationsLoading',
      'participationsError',
    ]) {
      const key = `posts.${name}`;
      assert.notEqual(translate(key), key);
    }
    const html = fixture({
      language,
      scope: { viewerId: null, language },
      initialPage: page([]),
    }).render();
    assert.ok(html.includes(translate('posts.participationsEmpty')));
    assert.ok(html.includes(translate('posts.participationsViewAll')));
  }
});
