import { createHash } from 'node:crypto';

import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { getDoc, listDocs, searchDocs } from '~/.server/services/docs/docs.service';
import { DOCS_LOCALES, isDocsLocale, resolveDocsLocale } from '~/lib/docs/locales';
import { docsPath, docsRawPath } from '~/lib/docs/paths';
import { buildDocsSeo } from '~/lib/docs/seo';

import { getDocsCopy } from './docs-copy';

// The parent root still contains request-specific UI settings and account data.
export const docsPageHeaders = () => ({ 'Cache-Control': 'private, no-store' });

function requireLocale(language: string | undefined) {
  if (!isDocsLocale(language)) throw new Response('Not Found', { status: 404 });
  return language;
}

export function docsEntryLoader({ context }: LoaderFunctionArgs) {
  const locale = resolveDocsLocale(getRequestContext(context).getLanguage());
  return redirect(docsPath(locale), {
    status: 302,
    headers: { ...docsPageHeaders(), Vary: 'Cookie, Accept-Language' },
  });
}

export function docsIndexLoader({ params, url }: LoaderFunctionArgs) {
  return redirect(`${docsPath(requireLocale(params.lang))}${url.search}`, 308);
}

export function docsLayoutLoader({ params }: LoaderFunctionArgs) {
  const locale = requireLocale(params.lang);
  return data(
    {
      locale,
      copy: getDocsCopy(locale),
      documents: listDocs(locale),
      languages: DOCS_LOCALES,
    },
    { headers: docsPageHeaders() },
  );
}

export function docsDocumentLoader({ params, url }: LoaderFunctionArgs) {
  const locale = requireLocale(params.lang);
  const slug = params['*']?.replace(/\/+$/, '') || 'overview';
  const document = getDoc(locale, slug);
  if (!document) {
    // Keep the URL truthful when a document exists only in the fallback language.
    const english = locale !== 'en' ? getDoc('en', slug) : null;
    if (english) {
      const search = new URLSearchParams(url.search);
      search.set('from', locale);
      return redirect(`${docsPath('en', english.slug)}?${search}`, 302);
    }
    throw new Response('Not Found', { status: 404, headers: docsPageHeaders() });
  }
  const canonicalPath = docsPath(locale, document.slug);
  // Framework data requests retain .data in request.url; url is normalized.
  if (url.pathname !== canonicalPath) {
    return redirect(`${canonicalPath}${url.search}`, 308);
  }
  // Never serialize the Markdown corpus, search index, or other translations.
  const { markdown: _markdown, ...pageDocument } = document;
  return data(
    {
      document: pageDocument,
      ...buildDocsSeo(document),
    },
    { headers: docsPageHeaders() },
  );
}

export function docsSearchLoader({ params, url }: LoaderFunctionArgs) {
  const locale = requireLocale(params.lang);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 160);
  return data(
    { locale, query, results: query ? searchDocs(locale, query) : [] },
    { headers: docsPageHeaders() },
  );
}

export function docsMarkdownLoader({ params, request, url }: LoaderFunctionArgs) {
  const locale = requireLocale(params.lang);
  const path = params['*']?.replace(/\/+$/, '') || '';
  if (!path.endsWith('.md')) throw new Response('Not Found', { status: 404 });
  const document = getDoc(locale, path.slice(0, -3));
  if (!document) throw new Response('Not Found', { status: 404 });
  const canonicalPath = docsRawPath(locale, document.slug);
  if (url.pathname !== canonicalPath)
    return redirect(`${canonicalPath}${url.search}`, 308);
  const etag = `"${createHash('sha256').update(document.markdown).digest('hex')}"`;
  const headers = {
    'Content-Type': 'text/markdown; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Content-Language': locale,
    ETag: etag,
    Link: `<${buildDocsSeo(document).canonicalUrl}>; rel="canonical"`,
    'Last-Modified': new Date(document.updatedAt).toUTCString(),
  };
  const matches = request.headers
    .get('If-None-Match')
    ?.split(',')
    .some((value) => value.trim().replace(/^W\//, '') === etag || value.trim() === '*');
  return new Response(matches || request.method === 'HEAD' ? null : document.markdown, {
    status: matches ? 304 : 200,
    headers,
  });
}
