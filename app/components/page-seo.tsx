import { OG_LOCALES } from '~/common/config';
import { uiLanguage } from '~/lib/i18n/translate';

const DEFAULT_IMAGE_URL = 'https://cdn.boutlet.io/images/medium/logo-thumbnail.png';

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
  imageUrl?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  pageUrl?: string;
  robots?: string;
  type?: 'article' | 'profile' | 'website';
}

export function PageSeo({
  title,
  description,
  canonicalUrl,
  locale,
  imageUrl = DEFAULT_IMAGE_URL,
  imageAlt = 'Boutlet',
  imageWidth,
  imageHeight,
  pageUrl,
  robots = 'index,follow',
  type = 'website',
}: PageSeoProps) {
  const resolvedPageUrl = pageUrl ?? canonicalUrl;

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

      {resolvedPageUrl && <meta property="og:url" content={resolvedPageUrl} />}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:alt" content={imageAlt} />
      {imageWidth && <meta property="og:image:width" content={String(imageWidth)} />}
      {imageHeight && <meta property="og:image:height" content={String(imageHeight)} />}
      <meta property="og:locale" content={OG_LOCALES[uiLanguage(locale)]} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="Boutlet" />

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
