/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { getDocsCopy } from '~/.server/controllers/docs/docs-copy';
import { DOCS_LOCALES, type DocsLocale } from '~/lib/docs/locales';
import type { DocSummary } from '~/lib/docs/types';

import { DocsNavigation } from './components/docs-navigation';
import { DocsSearchForm } from './components/docs-search-form';
import { DocsToc } from './components/docs-toc';

function renderRoute(element: ReactNode, pathname: string) {
  const router = createMemoryRouter([{ path: '*', element }], {
    initialEntries: [pathname],
  });
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

function summary(locale: DocsLocale, slug: string, section: string): DocSummary {
  return {
    id: slug,
    locale,
    slug,
    title: slug === 'overview' ? `${locale} Overview` : `${locale} Posts`,
    description: 'Documentation',
    section,
    order: 0,
    aliases: [],
    availableLanguages: [locale],
  };
}

test('document search is a labeled native GET form in every locale before hydration', () => {
  const query = 'Signal "><script>alert(1)</script>';
  for (const { code } of DOCS_LOCALES) {
    const copy = getDocsCopy(code);
    const html = renderRoute(
      <DocsSearchForm locale={code} copy={copy} query={query} />,
      `/docs/${code}/search`,
    );
    const form = /<form\b[^>]*>/.exec(html)?.[0] ?? '';
    assert.ok(form.includes('method="get"'));
    assert.ok(form.includes(`action="/docs/${code}/search"`));
    assert.match(html, /role="search"/);
    assert.match(html, /<input[^>]*type="search"[^>]*name="q"/);
    assert.match(html, /maxLength="160"/);
    assert.match(html, /<button[^>]*type="submit"/);
    const labelId = /<label[^>]*for="([^"]+)"/.exec(html)?.[1];
    assert.ok(labelId, 'The search input needs a visible or screen-reader label.');
    assert.ok(html.includes(`id="${labelId}"`));
    assert.ok(html.includes(`>${copy.search}</label>`));
    assert.ok(html.includes('Signal &quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.doesNotMatch(html, /<script>|javascript:/);
  }
});

test('document navigation renders localized ordinary links and current-page state in initial HTML', () => {
  for (const { code } of DOCS_LOCALES) {
    const copy = getDocsCopy(code);
    const html = renderRoute(
      <DocsNavigation
        locale={code}
        copy={copy}
        documents={[
          summary(code, 'overview', 'start'),
          summary(code, 'guides/posts', 'guides'),
        ]}
      />,
      `/docs/${code}/overview`,
    );
    assert.ok(html.includes(`aria-label="${copy.navigation}"`));
    assert.ok(html.includes(`>${copy.sections.start}</p>`));
    assert.ok(html.includes(`>${copy.sections.guides}</p>`));
    assert.match(
      html,
      new RegExp(`<a[^>]*aria-current="page"[^>]*href="/docs/${code}/overview"`),
    );
    assert.ok(html.includes(`href="/docs/${code}/guides/posts"`));
    assert.doesNotMatch(html, /rel="(?:prefetch|modulepreload)"/);
  }
});

test('document navigation keeps the planned section order and omits empty sections', () => {
  for (const { code } of DOCS_LOCALES) {
    const copy = getDocsCopy(code);
    const documents = [
      summary(code, 'seasons/season-0', 'rewards'),
      summary(code, 'bouts-and-missions', 'participation'),
      summary(code, 'overview', 'start'),
    ];
    const html = renderRoute(
      <DocsNavigation locale={code} copy={copy} documents={documents} />,
      `/docs/${code}/bouts-and-missions`,
    );
    assert.deepEqual(
      [...html.matchAll(/<p\b[^>]*>([^<]+)<\/p>/g)].map((match) => match[1]),
      [copy.sections.start, copy.sections.participation, copy.sections.rewards].map(
        (label) => label.replaceAll('&', '&amp;'),
      ),
    );
    const withoutRewards = renderRoute(
      <DocsNavigation locale={code} copy={copy} documents={documents.slice(1)} />,
      `/docs/${code}/bouts-and-missions`,
    );
    assert.deepEqual(
      [...withoutRewards.matchAll(/<p\b[^>]*>([^<]+)<\/p>/g)].map((match) => match[1]),
      [copy.sections.start, copy.sections.participation],
    );
  }
});

test('the initial table of contents uses normal fragment links with escaped text', () => {
  const html = renderRoute(
    <DocsToc
      title="On this page"
      toc={[
        { id: 'participation-and-rewards', title: 'Participation & rewards', depth: 2 },
        { id: 'シグナル', title: 'シグナル', depth: 3 },
        { id: 'signal', title: '<script>Signal</script>', depth: 3 },
      ]}
    />,
    '/docs/en/overview?from=ko',
  );
  assert.match(html, /href="\/docs\/en\/overview\?from=ko#participation-and-rewards"/);
  assert.match(decodeURI(html), /href="\/docs\/en\/overview\?from=ko#シグナル"/);
  assert.ok(html.includes('Participation &amp; rewards'));
  assert.ok(html.includes('&lt;script&gt;Signal&lt;/script&gt;'));
  assert.doesNotMatch(html, /<script>/);
});
