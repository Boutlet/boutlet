import { OG_LOCALES } from '~/common/config';
import { uiLanguage } from '~/lib/i18n/translate';
import { DEFAULT_SEO_IMAGE_URL } from '~/lib/seo/constants';
import { BOUTLET_APPLICATION, createMobileAppMeta } from '~/lib/seo/mobile-app';
import { resolveSitePageSeo } from '~/lib/seo/site-seo';

export type PageSeoRouteHandle = { pageSeo: true };
export const pageSeoRouteHandle = { pageSeo: true } satisfies PageSeoRouteHandle;

export function isPageSeoRouteHandle(handle: unknown): handle is PageSeoRouteHandle {
  return (
    typeof handle === 'object' &&
    handle !== null &&
    'pageSeo' in handle &&
    handle.pageSeo === true
  );
}

export interface PageSeoProps {
  title: string;
  description: string;
  canonicalUrl?: string;
  locale: string;
  /** null explicitly omits an unknown/neutral content locale; undefined uses the UI fallback. */
  ogLocale?: string | null;
  ogAlternateLocales?: string[];
  alternateUrls?: Array<{ hrefLang: string; href: string }>;
  imageUrl?: string;
  imageAlt?: string;
  imageType?: string;
  imageWidth?: number;
  imageHeight?: number;
  pageUrl?: string;
  robots?: string;
  type?: 'article' | 'profile' | 'website';
  article?: {
    author?: string;
    publishedTime?: string;
    modifiedTime?: string;
    section?: string;
    tags?: string[];
  };
}

export function PageSeo({
  title,
  description,
  canonicalUrl,
  locale,
  ogLocale,
  ogAlternateLocales = [],
  alternateUrls = [],
  imageUrl = DEFAULT_SEO_IMAGE_URL,
  imageAlt = 'Boutlet',
  imageType,
  imageWidth,
  imageHeight,
  pageUrl,
  robots = 'index,follow',
  type = 'website',
  article,
}: PageSeoProps) {
  const indexable = !/\bnoindex\b/i.test(robots);
  const siteSeo = canonicalUrl
    ? resolveSitePageSeo(canonicalUrl, locale, indexable)
    : null;
  const resolvedCanonicalUrl = siteSeo?.canonicalUrl ?? canonicalUrl;
  const resolvedLocale = siteSeo?.locale ?? locale;
  const resolvedAlternateUrls = indexable
    ? alternateUrls.length
      ? alternateUrls
      : (siteSeo?.alternateUrls ?? [])
    : [];
  const resolvedOgAlternateLocales = indexable
    ? ogAlternateLocales.length
      ? ogAlternateLocales
      : (siteSeo?.ogAlternateLocales ?? [])
    : [];
  const resolvedPageUrl = siteSeo?.canonicalUrl ?? pageUrl ?? resolvedCanonicalUrl;
  const applicationMeta = createMobileAppMeta({
    url: resolvedPageUrl,
    indexable,
  });

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {applicationMeta.map((descriptor) => (
        <meta
          key={'name' in descriptor ? descriptor.name : descriptor.property}
          {...descriptor}
        />
      ))}
      {applicationMeta.length > 0 && (
        <link
          rel="apple-touch-icon"
          href={BOUTLET_APPLICATION.touchIconPath}
          sizes="180x180"
          type="image/png"
        />
      )}
      {resolvedCanonicalUrl && <link rel="canonical" href={resolvedCanonicalUrl} />}
      {resolvedAlternateUrls.map(({ hrefLang, href }) => (
        <link
          key={`${hrefLang}:${href}`}
          rel="alternate"
          hrefLang={hrefLang}
          href={href}
        />
      ))}

      {resolvedPageUrl && <meta property="og:url" content={resolvedPageUrl} />}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:alt" content={imageAlt} />
      {imageType && <meta property="og:image:type" content={imageType} />}
      {imageWidth && <meta property="og:image:width" content={String(imageWidth)} />}
      {imageHeight && <meta property="og:image:height" content={String(imageHeight)} />}
      {ogLocale !== null && (
        <meta
          property="og:locale"
          content={ogLocale ?? OG_LOCALES[uiLanguage(resolvedLocale)]}
        />
      )}
      {resolvedOgAlternateLocales.map((alternateLocale) => (
        <meta
          key={alternateLocale}
          property="og:locale:alternate"
          content={alternateLocale}
        />
      ))}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="Boutlet" />
      {type === 'article' && article?.author && (
        <meta property="article:author" content={article.author} />
      )}
      {type === 'article' && article?.publishedTime && (
        <meta property="article:published_time" content={article.publishedTime} />
      )}
      {type === 'article' && article?.modifiedTime && (
        <meta property="article:modified_time" content={article.modifiedTime} />
      )}
      {type === 'article' && article?.section && (
        <meta property="article:section" content={article.section} />
      )}
      {type === 'article' &&
        article?.tags?.map((tag) => (
          <meta key={tag} property="article:tag" content={tag} />
        ))}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@boutlet" />
      {resolvedPageUrl && <meta name="twitter:url" content={resolvedPageUrl} />}
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />
      <meta name="twitter:image:alt" content={imageAlt} />

      <meta name="robots" content={robots} />
    </>
  );
}
