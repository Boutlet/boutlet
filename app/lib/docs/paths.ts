import type { DocsLocale } from './locales';

export function docsPath(locale: DocsLocale, slug = 'overview') {
  return `/docs/${locale}/${slug.split('/').map(encodeURIComponent).join('/')}`;
}

export function docsRawPath(locale: DocsLocale, slug = 'overview') {
  return `/docs/${locale}/raw/${slug.split('/').map(encodeURIComponent).join('/')}.md`;
}

export function docsSearchPath(locale: DocsLocale, query?: string) {
  const path = `/docs/${locale}/search`;
  return query ? `${path}?${new URLSearchParams({ q: query })}` : path;
}
