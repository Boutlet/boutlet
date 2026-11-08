import type { PaywallReaderExampleFixture } from '~/common/fixtures/paywall-reader-examples';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { PostRenderAssets } from '~/components/domain/post/renderer/types/post-renderer.types';

import type { DocsLocale } from './locales';

export interface DocSummary {
  id: string;
  locale: DocsLocale;
  slug: string;
  title: string;
  description: string;
  /** Persisted content revision timestamp, never a build or request time. */
  updatedAt: string;
  /** Present only when the public release time is supported by evidence. */
  publishedAt?: string;
  section: string;
  order: number;
  status?: 'preview' | 'experimental';
  aliases: string[];
  availableLanguages: DocsLocale[];
}

export interface DocTocEntry {
  id: string;
  title: string;
  depth: number;
}

export interface CompiledDoc extends DocSummary {
  html: string;
  markdown: string;
  toc: DocTocEntry[];
  /** Present only for guides that embed approved, localized post examples. */
  content?: DocContentSegment[];
}

export interface DocPostExample {
  id: string;
  label: string;
  document: PostDocumentV1;
  assets: PostRenderAssets;
  /** Approved sample data for the local reader demo; never a live payment session. */
  paywallPreview?: PaywallReaderExampleFixture;
}

export type DocContentSegment =
  | { kind: 'html'; html: string }
  | { kind: 'post-example'; example: DocPostExample };

export interface DocSearchResult {
  document: DocSummary;
  title: string;
  href: string;
  excerpt: string;
  sectionTitle: string | null;
  sectionId: string | null;
  score: number;
}
