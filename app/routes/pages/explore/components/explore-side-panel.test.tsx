import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import ts from 'typescript';

const requirePackage = createRequire(import.meta.url);
const scope = { viewerId: null, language: 'ko' };
const authorsPage = { items: [{ id: 'author-one' }] };
const topics = [{ value: 'bitcoin', kind: 'category' }];
type AuthorsPage = typeof authorsPage;
type Topic = (typeof topics)[number];

type QueryResult = {
  isPending: boolean;
  data?: { topics: Topic[] };
};

function fixture(initialQuery: QueryResult) {
  let query = initialQuery;
  const mocks: Record<string, unknown> = {
    '~/hooks/use-media-query': { useDesktopQuery: () => true },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/lib/side-panel/use-side-panel-data': { useSidePanelData: () => query },
    '~/routes/layouts/components/side-panel/side-panel-context': {
      PageSidePanel: ({ children }: { children: ReactNode }) => <aside>{children}</aside>,
    },
    '~/components/domain/post/side-panel-discovery': {
      SidePanelAuthorsSection: ({ page }: { page: AuthorsPage | null }) =>
        page?.items.length ? <section>author-recommendations</section> : null,
      SidePanelTopicsSection: ({ topics }: { topics: Topic[] }) =>
        topics.length ? <section>topic-recommendations</section> : null,
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./explore-side-panel.tsx', import.meta.url), 'utf8'),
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
      if (['react', 'react/jsx-runtime', 'react-router'].includes(name))
        return requirePackage(name);
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  const { ExploreSidePanel } = module.exports;
  return {
    setQuery: (value: QueryResult) => {
      query = value;
    },
    render: (authors: Promise<AuthorsPage>) =>
      stream(<ExploreSidePanel scope={scope} authors={authors} />),
  };
}

function stream(element: ReactNode) {
  let html = '';
  let shellReady!: () => void;
  const shell = new Promise<void>((resolve) => {
    shellReady = resolve;
  });
  const output = new PassThrough();
  const done = new Promise<string>((resolve, reject) => {
    output.on('data', (chunk: Buffer) => {
      html += chunk.toString();
    });
    output.on('end', () => resolve(html));
    output.on('error', reject);
  });
  const rendering = renderToPipeableStream(element, {
    onShellReady() {
      rendering.pipe(output);
      shellReady();
    },
    onError(error) {
      output.destroy(error instanceof Error ? error : new Error(String(error)));
    },
  });
  return { shell, done, html: () => html };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

it('keeps ready authors hidden while topics load, then reveals both sections together', async () => {
  const f = fixture({ isPending: true });
  const authors = Promise.resolve(authorsPage);
  const before = await f.render(authors).done;
  assert.doesNotMatch(before, /author-recommendations|topic-recommendations/);

  f.setQuery({ isPending: false, data: { topics } });
  const after = await f.render(authors).done;
  assert.match(after, /author-recommendations/);
  assert.match(after, /topic-recommendations/);
});

it('keeps ready topics hidden while authors load and reveals them in the same completed boundary', async () => {
  const f = fixture({ isPending: false, data: { topics } });
  const authors = deferred<AuthorsPage>();
  const rendering = f.render(authors.promise);
  await rendering.shell;
  assert.doesNotMatch(rendering.html(), /author-recommendations|topic-recommendations/);

  authors.resolve(authorsPage);
  const html = await rendering.done;
  assert.match(html, /author-recommendations/);
  assert.match(html, /topic-recommendations/);
});

it('shows available topics after the author request fails', async () => {
  const f = fixture({ isPending: false, data: { topics } });
  const authors = deferred<AuthorsPage>();
  const rendering = f.render(authors.promise);
  await rendering.shell;
  authors.reject(new Error('author request failed'));
  const html = await rendering.done;
  assert.doesNotMatch(html, /author-recommendations/);
  assert.match(html, /topic-recommendations/);
});

it('shows available authors after the topics request fails', async () => {
  const f = fixture({ isPending: false });
  const html = await f.render(Promise.resolve(authorsPage)).done;
  assert.match(html, /author-recommendations/);
  assert.doesNotMatch(html, /topic-recommendations/);
});

it('omits empty sections without placeholders once both sources have settled', async () => {
  const f = fixture({ isPending: false, data: { topics } });
  const topicsOnly = await f.render(Promise.resolve({ items: [] })).done;
  assert.doesNotMatch(topicsOnly, /author-recommendations/);
  assert.match(topicsOnly, /topic-recommendations/);

  f.setQuery({ isPending: false, data: { topics: [] } });
  const empty = await f.render(Promise.resolve({ items: [] })).done;
  assert.doesNotMatch(empty, /author-recommendations|topic-recommendations|<section/);
});
