import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

import { PageSeo } from '~/components/page-seo';
import { Markdown } from '~/components/ui/patterns/markdown';
import { scrollToInstantNoRaf } from '~/lib/scroll';
import { PostBackToolbar } from '~/routes/pages/post/components/post-back-toolbar';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export function LegalDocumentPage({
  title,
  description,
  language,
  content,
  backLabel,
  canonicalUrl,
  alternateUrls,
}: {
  title: string;
  description: string;
  language: string;
  content: string;
  backLabel: string;
  canonicalUrl: string;
  alternateUrls: Array<{ hrefLang: string; href: string }>;
}) {
  const { pathname } = useLocation();
  const scrollRoot = useRootScrollStore((state) => state.rootEl);

  useLayoutEffect(() => {
    if (scrollRoot) scrollToInstantNoRaf(scrollRoot, 0);
  }, [scrollRoot, pathname]);

  return (
    <section
      className="mx-auto w-full max-w-3xl pb-10"
      aria-label={title}
      lang={language}
    >
      <PageSeo
        title={title}
        description={description}
        locale={language}
        canonicalUrl={canonicalUrl}
        alternateUrls={alternateUrls}
      />
      <PostBackToolbar label={backLabel} />
      <article className="px-3">
        <Markdown content={content} />
      </article>
    </section>
  );
}
