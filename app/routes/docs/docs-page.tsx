import { ArrowUpRight } from 'lucide-react';
import { lazy, memo, Suspense, useRef } from 'react';
import {
  isRouteErrorResponse,
  Link,
  useOutletContext,
  useSearchParams,
} from 'react-router';

import {
  docsDocumentLoader,
  docsPageHeaders,
} from '~/.server/controllers/docs/docs.controller';
import { MarkdownIcon } from '~/components/icons/markdown-icon';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { isDocsLocale } from '~/lib/docs/locales';
import { docsPath, docsRawPath } from '~/lib/docs/paths';
import { formatDocsUpdatedAt } from '~/lib/docs/seo';
import { jsonLdMeta } from '~/lib/seo/json-ld';

import type { Route } from './+types/docs-page';
import { DocsPager } from './components/docs-pager';
import { DocsToc } from './components/docs-toc';
import { useDocsActiveHeading } from './components/use-docs-active-heading';
import type { DocsOutletContext } from './docs.types';

export const handle = pageSeoRouteHandle;
const DocsPostExample = lazy(() => import('./components/docs-post-example'));
export const loader = docsDocumentLoader;
export const headers = docsPageHeaders;
export const meta: Route.MetaFunction = ({ loaderData, error }) => {
  if (error || !loaderData) return [];
  return jsonLdMeta(loaderData.jsonLd);
};

// Keep the heading nodes intact when the TOC changes or a fragment link is followed.
const DocsProse = memo(function DocsProse({ html }: { html: string }) {
  return <div className="docs-prose" dangerouslySetInnerHTML={{ __html: html }} />;
});

export default function DocsPage({ loaderData }: Route.ComponentProps) {
  const { document, canonicalUrl, alternateUrls, ogLocale, ogAlternateLocales } =
    loaderData;
  const { locale, copy, documents } = useOutletContext<DocsOutletContext>();
  const contentRef = useRef<HTMLElement | null>(null);
  const activeId = useDocsActiveHeading(document.toc, contentRef);
  const [params] = useSearchParams();
  const from = params.get('from');
  return (
    <div className="mx-auto grid max-w-3xl min-w-0 gap-12 d:max-w-[72rem] d:grid-cols-[minmax(0,48rem)_12rem]">
      <PageSeo
        title={`${document.title} · Boutlet Docs`}
        description={document.description}
        locale={document.locale}
        ogLocale={ogLocale}
        ogAlternateLocales={ogAlternateLocales}
        canonicalUrl={canonicalUrl}
        alternateUrls={alternateUrls}
        type="article"
        article={{
          modifiedTime: document.updatedAt,
          ...(document.publishedAt ? { publishedTime: document.publishedAt } : {}),
        }}
      />
      <link
        rel="alternate"
        type="text/markdown"
        href={docsRawPath(locale, document.slug)}
      />
      <div className="min-w-0">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold tracking-wide text-brand-text">
            {copy.sections[document.section] ?? document.section}
          </p>
          <Button
            render={
              <a
                href={docsRawPath(locale, document.slug)}
                aria-label={copy.readMarkdown}
              />
            }
            nativeButton={false}
            appearance="ghost"
            tone="neutral"
            size="sm"
            title={copy.markdownHint}
          >
            <MarkdownIcon className="size-4" />
            {copy.readMarkdown}
            <ArrowUpRight aria-hidden="true" />
          </Button>
        </div>
        {isDocsLocale(from) && from !== locale && (
          <p
            role="status"
            className="mb-7 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground"
          >
            {from === 'ko'
              ? '한국어 번역이 없어 영어 원문을 표시합니다.'
              : from === 'ja'
                ? '日本語訳がないため、英語の原文を表示しています。'
                : 'This translation is not available. Showing the original document.'}
          </p>
        )}
        <details className="mb-8 rounded-xl border border-border p-4 d:hidden">
          <summary className="cursor-pointer text-sm font-medium">
            {copy.onThisPage}
          </summary>
          <div className="mt-4">
            <DocsToc toc={document.toc} title={copy.onThisPage} activeId={activeId} />
          </div>
        </details>
        <article ref={contentRef} className="docs-content">
          {document.content ? (
            document.content.map((part, index) =>
              part.kind === 'html' ? (
                <DocsProse key={index} html={part.html} />
              ) : (
                <Suspense
                  key={part.example.id}
                  fallback={
                    <div className="docs-post-example" role="status">
                      {part.example.label}
                    </div>
                  }
                >
                  <DocsPostExample example={part.example} locale={locale} />
                </Suspense>
              ),
            )
          ) : (
            <DocsProse html={document.html} />
          )}
        </article>
        <p className="mt-8 text-xs text-muted-foreground">
          {copy.lastUpdated}{' '}
          <time dateTime={document.updatedAt}>
            {formatDocsUpdatedAt(document.updatedAt, document.locale)}
          </time>
        </p>
        <DocsPager
          locale={locale}
          copy={copy}
          documents={documents}
          currentId={document.id}
        />
      </div>
      <aside className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] self-start overflow-y-auto py-2 d:block">
        <DocsToc toc={document.toc} title={copy.onThisPage} activeId={activeId} />
      </aside>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const { copy, locale } = useOutletContext<DocsOutletContext>();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const title = notFound ? copy.notFound : copy.unavailable;
  const description = notFound ? copy.notFoundDescription : copy.unavailableDescription;
  return (
    <div className="mx-auto max-w-3xl py-8">
      <PageSeo
        title={`${title} · Boutlet Docs`}
        description={description}
        locale={locale}
        robots="noindex,follow"
      />
      <p className="text-xs font-semibold text-muted-foreground">
        {notFound ? '404' : '500'}
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-5 leading-7 text-muted-foreground">{description}</p>
      <Link
        to={docsPath(locale)}
        prefetch="none"
        className="docs-text-link mt-7 inline-block"
      >
        {copy.returnToOverview}
      </Link>
    </div>
  );
}
