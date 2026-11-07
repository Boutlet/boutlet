import type { DocsLocale } from '~/lib/docs/locales';

import { compileDocsSources, searchIndexedDocs, summarizeDoc } from './docs-core';

// This file is reachable only from route loaders. Vite embeds the Markdown in the
// server build, so source files need not be copied alongside the deployed bundle.
const sources = import.meta.glob<string>('../../../docs/content/**/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});
let corpus: ReturnType<typeof compileDocsSources> | undefined;

function getCorpus() {
  return (corpus ??= compileDocsSources(sources));
}

export function getDoc(locale: DocsLocale, slug: string) {
  return (
    getCorpus().find(
      ({ document }) => document.locale === locale && document.slug === slug,
    )?.document ?? null
  );
}

export function listDocs(locale: DocsLocale) {
  return getCorpus()
    .filter(({ document }) => document.locale === locale)
    .map(({ document }) => summarizeDoc(document));
}

/** Only public document metadata enters the sitemap; bodies/search stay server-only. */
export function listAllDocs() {
  return getCorpus().map(({ document }) => summarizeDoc(document));
}

export function searchDocs(locale: DocsLocale, query: string) {
  return searchIndexedDocs(getCorpus(), locale, query);
}
