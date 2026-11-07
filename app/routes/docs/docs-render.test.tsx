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
import { DocsPager } from './components/docs-pager';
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
    updatedAt: '2026-10-15T00:00:00.000Z',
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

test('preview clocks and experimental flasks retain localized accessible labels and selected navigation state', () => {
  for (const { code } of DOCS_LOCALES) {
    const copy = getDocsCopy(code);
    for (const current of ['overview', 'extensions', 'paid-sections']) {
      const html = renderRoute(
        <DocsNavigation
          locale={code}
          copy={copy}
          documents={[
            summary(code, 'overview', 'start'),
            { ...summary(code, 'extensions', 'start'), status: 'preview' },
            { ...summary(code, 'paid-sections', 'guides'), status: 'experimental' },
          ]}
        />,
        `/docs/${code}/${current}`,
      );
      const links = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(
        (match) => match[0],
      );
      const linkFor = (slug: string) => {
        const link = links.find((value) =>
          value.includes(`href="/docs/${code}/${slug}"`),
        );
        assert.ok(link);
        return link;
      };
      const preview = linkFor('extensions');
      const experimental = linkFor('paid-sections');
      assert.ok(preview.includes(`title="${copy.previewDocument}"`));
      assert.ok(preview.includes(` ${copy.previewDocument}</span>`));
      assert.match(preview, /<path d="M12 7\.5V12l3 1\.5"/);
      assert.ok(experimental.includes(`title="${copy.experimentalDocument}"`));
      assert.ok(experimental.includes(` ${copy.experimentalDocument}</span>`));
      assert.match(experimental, /<path d="M9 3\.5h6M10 3\.5v5\.75/);
      for (const marked of [preview, experimental]) {
        assert.match(marked, /<svg[^>]*viewBox="0 0 24 24"[^>]*stroke-width="1\.75"/);
        assert.match(marked, /<svg[^>]*aria-hidden="true"/);
        assert.match(marked, /<span class="sr-only">/);
        assert.ok(marked.indexOf('flex-1') < marked.indexOf('<svg'));
      }
      assert.equal((html.match(/<svg\b/g) ?? []).length, 2);
      assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
      assert.match(linkFor(current), /aria-current="page"/);
      assert.doesNotMatch(linkFor('overview'), /<svg|title=/);
    }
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

test('document pagers follow the sidebar order with localized SSR links across sections', () => {
  for (const { code } of DOCS_LOCALES) {
    const copy = getDocsCopy(code);
    const documents = [
      { ...summary(code, 'signals', 'participation'), order: 20, title: 'Signals' },
      { ...summary(code, 'season-0', 'rewards'), order: 1, title: 'Season 0' },
      {
        ...summary(code, 'bouts-and-missions', 'participation'),
        order: 10,
        title: 'Bouts & missions',
      },
      { ...summary(code, 'overview', 'start'), order: 10 },
    ];
    const html = renderRoute(
      <DocsPager
        locale={code}
        copy={copy}
        documents={documents}
        currentId="bouts-and-missions"
      />,
      `/docs/${code}/bouts-and-missions`,
    );
    assert.ok(html.includes(`aria-label="${copy.pageNavigation}"`));
    assert.match(
      html,
      new RegExp(`<a(?=[^>]*href="/docs/${code}/overview")(?=[^>]*rel="prev")[^>]*>`),
    );
    assert.match(
      html,
      new RegExp(`<a(?=[^>]*href="/docs/${code}/signals")(?=[^>]*rel="next")[^>]*>`),
    );
    assert.ok(html.includes(`>${copy.previousPage}</span>`));
    assert.ok(html.includes(`>${copy.nextPage}</span>`));
    assert.ok(html.includes(`${code} Overview`));
    assert.ok(html.includes('Signals'));
    assert.doesNotMatch(html, /<button|role="button"|rel="(?:prefetch|modulepreload)"/);
    const sidebar = renderRoute(
      <DocsNavigation locale={code} copy={copy} documents={documents} />,
      `/docs/${code}/bouts-and-missions`,
    );
    assert.deepEqual(
      [...sidebar.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
      ['overview', 'bouts-and-missions', 'signals', 'season-0'].map(
        (slug) => `/docs/${code}/${slug}`,
      ),
    );
    const acrossSection = renderRoute(
      <DocsPager locale={code} copy={copy} documents={documents} currentId="signals" />,
      `/docs/${code}/signals`,
    );
    assert.ok(acrossSection.includes(`href="/docs/${code}/bouts-and-missions"`));
    assert.ok(acrossSection.includes(`href="/docs/${code}/season-0"`));
    assert.ok(acrossSection.includes('Bouts &amp; missions'));
  }
});

test('document pagers omit unavailable directions and do not invent missing documents', () => {
  const copy = getDocsCopy('en');
  const documents = [
    summary('en', 'overview', 'start'),
    summary('en', 'signals', 'participation'),
  ];
  const pager = (currentId: string, pages = documents) =>
    renderRoute(
      <DocsPager locale="en" copy={copy} documents={pages} currentId={currentId} />,
      `/docs/en/${currentId}`,
    );
  assert.doesNotMatch(pager('overview'), /rel="prev"/);
  assert.match(pager('overview'), /rel="next"/);
  assert.match(pager('signals'), /rel="prev"/);
  assert.doesNotMatch(pager('signals'), /rel="next"/);
  assert.equal(pager('missing'), '');
  assert.equal(pager('overview', documents.slice(0, 1)), '');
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
