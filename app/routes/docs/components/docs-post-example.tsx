import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type { DocsLocale } from '~/lib/docs/locales';
import type { DocPostExample } from '~/lib/docs/types';
import { UiLocaleProvider } from '~/lib/i18n';

/** Read-only Post data; no editor, account mutations, or synthetic published posts. */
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
      </figure>
    </UiLocaleProvider>
  );
}
