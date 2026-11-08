import { PaywallReaderExample } from '~/components/domain/post/paywall/paywall-reader-example';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type { DocsLocale } from '~/lib/docs/locales';
import type { DocPostExample } from '~/lib/docs/types';
import { UiLocaleProvider } from '~/lib/i18n';

/** Approved example data. Paywall actions stay in a local demo, never a purchase session. */
export default function DocsPostExample({
  example,
  locale,
}: {
  example: DocPostExample;
  locale: DocsLocale;
}) {
  return (
    <UiLocaleProvider language={locale}>
      <figure className="docs-post-example" data-docs-post-example={example.id}>
        <figcaption className="mb-4 text-xs font-semibold text-muted-foreground">
          {example.label}
        </figcaption>
        {example.paywallPreview ? (
          <PaywallReaderExample
            key={`${locale}:${example.id}`}
            fixture={example.paywallPreview}
            presentation="article"
          />
        ) : (
          <PostDocumentRenderer
            document={example.document}
            assets={example.assets}
            presentation={{
              variant: 'article',
              mentionMode: 'none',
              headingMode: 'visual',
            }}
            clamp={false}
          />
        )}
      </figure>
    </UiLocaleProvider>
  );
}
