import type { DocSummary } from './types';

const SECTION_ORDER = ['start', 'participation', 'rewards'];

/** Keep the sidebar and previous/next links in the same reading order. */
export function groupDocsForNavigation(documents: readonly DocSummary[]) {
  const sections = [
    ...new Set([...SECTION_ORDER, ...documents.map((document) => document.section)]),
  ];
  return sections
    .map((section) => ({
      section,
      documents: documents
        .filter((document) => document.section === section)
        .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug)),
    }))
    .filter((group) => group.documents.length > 0);
}
