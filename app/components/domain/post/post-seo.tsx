import type { SafePost } from '~/common/types/data.types';
import { PageSeo } from '~/components/page-seo';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { buildPostSeoData } from '~/lib/seo/post-seo';

export function PostSeo({
  post,
  filesById,
  paywallsByKey,
  language,
  urlLanguage,
  fallbackText,
}: {
  post: SafePost;
  filesById: HomePostsResources['filesById'];
  paywallsByKey: HomePostsResources['paywallsByPostId'][string] | undefined;
  language: string;
  urlLanguage?: string | null;
  fallbackText: string;
}) {
  const seo = buildPostSeoData({
    post,
    filesById,
    paywallsByKey,
    language,
    urlLanguage,
    fallbackText,
  });

  return (
    <>
      <PageSeo
        title={seo.title}
        description={seo.description}
        canonicalUrl={seo.canonicalUrl}
        pageUrl={seo.pageUrl}
        locale={seo.locale}
        ogLocale={seo.ogLocale}
        ogAlternateLocales={seo.ogAlternateLocales}
        alternateUrls={seo.alternateUrls}
        imageUrl={seo.image.url}
        imageAlt={seo.image.alt}
        imageType={seo.image.type}
        imageWidth={seo.image.width}
        imageHeight={seo.image.height}
        robots={seo.robots}
        type="article"
        article={seo.article}
      />
      {seo.jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
    </>
  );
}
