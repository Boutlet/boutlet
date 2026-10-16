import { ArrowRight, Search } from 'lucide-react';
import { Link, useOutletContext } from 'react-router';

import {
  docsPageHeaders,
  docsSearchLoader,
} from '~/.server/controllers/docs/docs.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { docsSearchPath } from '~/lib/docs/paths';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';

import type { Route } from './+types/docs-search';
import { DocsSearchForm } from './components/docs-search-form';
import type { DocsOutletContext } from './docs.types';

export const handle = pageSeoRouteHandle;
export const loader = docsSearchLoader;
export const headers = docsPageHeaders;

export default function DocsSearch({ loaderData }: Route.ComponentProps) {
  const { query, results } = loaderData;
  const { locale, copy } = useOutletContext<DocsOutletContext>();
  return (
    <div className="mx-auto max-w-3xl">
      <PageSeo
        title={`${copy.searchResults} · Boutlet Docs`}
        description={copy.searchHint}
        locale={locale}
        canonicalUrl={`${BOUTLET_SITE_ORIGIN}${docsSearchPath(locale)}`}
        robots="noindex,follow"
      />
      <p className="text-xs font-semibold tracking-wide text-brand-text">
        {copy.documentation}
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight t:text-4xl">
        {copy.searchResults}
      </h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">{copy.searchHint}</p>
      <div className="mt-6">
        <DocsSearchForm locale={locale} copy={copy} query={query} />
      </div>
      {query && (
        <p
          role="status"
          className="mt-8 border-b border-border pb-5 text-sm text-muted-foreground"
        >
          {copy.resultsCount
            .replace('{count}', String(results.length))
            .replace('{query}', query)}
        </p>
      )}
      {query && results.length === 0 && (
        <div className="rounded-2xl border border-border bg-surface px-6 py-10 text-center">
          <Search
            aria-hidden="true"
            className="mx-auto mb-4 size-6 text-muted-foreground"
          />
          <h2 className="font-semibold">{copy.noResults}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">
            {copy.noResultsHint}
          </p>
          {locale !== 'en' && (
            <Link
              to={docsSearchPath('en', query)}
              prefetch="none"
              className="docs-text-link mt-5 inline-block text-sm"
            >
              {copy.searchEnglish}
            </Link>
          )}
        </div>
      )}
      <ul className="divide-y divide-border">
        {results.map((result) => (
          <li key={`${result.document.id}:${result.sectionId ?? ''}`}>
            <Link
              to={result.href}
              prefetch="none"
              className="group block rounded-xl py-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <p className="text-xs font-medium text-muted-foreground">
                {result.document.title}
              </p>
              <h2 className="mt-2 flex items-center justify-between gap-4 text-lg font-semibold group-hover:text-brand-text">
                {result.sectionTitle ?? result.title}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground group-hover:text-brand-text"
                />
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                {result.excerpt}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
