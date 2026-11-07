import { createHash } from 'node:crypto';

import { buildDocsSeo } from '~/lib/docs/seo';
import type { DocSummary } from '~/lib/docs/types';

type DocsSitemap = { xml: string; etag: string };

const escapeXml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;',
    }[character]!;
  });

/** Canonical URLs and per-translation dates use the same metadata as HTML/JSON-LD. */
export function buildDocsSitemap(documents: readonly DocSummary[]): DocsSitemap {
  const entries = documents
    .map((document) => {
      const modified = new Date(document.updatedAt);
      if (!Number.isFinite(modified.getTime()))
        throw new Error(`Invalid document modification date: ${document.id}`);
      return {
        url: buildDocsSeo(document).canonicalUrl,
        lastmod: modified.toISOString(),
      };
    })
    .sort((left, right) => left.url.localeCompare(right.url));
  if (new Set(entries.map(({ url }) => url)).size !== entries.length)
    throw new Error('Duplicate canonical document URL');
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      ({ url, lastmod }) =>
        `  <url><loc>${escapeXml(url)}</loc><lastmod>${lastmod}</lastmod></url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');
  return {
    xml,
    etag: `"${createHash('sha256').update(xml).digest('hex')}"`,
  };
}

export function docsSitemapResponse(request: Request, sitemap: DocsSitemap) {
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const headers = new Headers({
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600',
    'X-Content-Type-Options': 'nosniff',
    ETag: sitemap.etag,
  });
  // max(document.updatedAt) cannot date an added/removed translation. Validate
  // the complete representation with ETag, never an aggregate If-Modified-Since.
  const ifNoneMatch = request.headers.get('If-None-Match');
  const unchanged = ifNoneMatch?.split(',').some((value) => {
    const tag = value.trim().replace(/^W\//, '');
    return tag === sitemap.etag || tag === '*';
  });
  return new Response(unchanged || request.method === 'HEAD' ? null : sitemap.xml, {
    status: unchanged ? 304 : 200,
    headers,
  });
}
