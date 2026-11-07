import type { DocsLocale } from '~/lib/docs/locales';
import type { DocSummary } from '~/lib/docs/types';

export type DocsCopy = {
  documentation: string;
  search: string;
  searchPlaceholder: string;
  searchHint: string;
  searchResults: string;
  resultsCount: string;
  noResults: string;
  noResultsHint: string;
  searchEnglish: string;
  navigation: string;
  closeNavigation: string;
  previewDocument: string;
  experimentalDocument: string;
  language: string;
  onThisPage: string;
  pageNavigation: string;
  previousPage: string;
  nextPage: string;
  skipToContent: string;
  readMarkdown: string;
  markdownHint: string;
  lastUpdated: string;
  notFound: string;
  notFoundDescription: string;
  unavailable: string;
  unavailableDescription: string;
  returnToOverview: string;
  themeLight: string;
  themeDark: string;
  sections: Record<string, string>;
};

export type DocsOutletContext = {
  locale: DocsLocale;
  copy: DocsCopy;
  documents: DocSummary[];
};
