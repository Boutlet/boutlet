import type { DocsLocale } from './locales';

export interface DocSummary {
  id: string;
  locale: DocsLocale;
  slug: string;
  title: string;
  description: string;
  section: string;
  order: number;
  status?: 'preview';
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
}

export interface DocSearchResult {
  document: DocSummary;
  title: string;
  href: string;
  excerpt: string;
  sectionTitle: string | null;
  sectionId: string | null;
  score: number;
}
