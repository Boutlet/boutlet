import { NavLink } from 'react-router';

import { docsPath } from '~/lib/docs/paths';

import type { DocsOutletContext } from '../docs.types';

const SECTION_ORDER = ['start', 'participation', 'rewards'];

export function DocsNavigation({
  locale,
  copy,
  documents,
  onNavigate,
}: DocsOutletContext & { onNavigate?: () => void }) {
  const sections = [
    ...new Set([...SECTION_ORDER, ...documents.map((document) => document.section)]),
  ].filter((section) => documents.some((document) => document.section === section));
  return (
    <nav aria-label={copy.navigation} className="space-y-7">
      {sections.map((section) => (
        <div key={section}>
          <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground">
            {copy.sections[section] ?? section}
          </p>
          <ul className="space-y-1">
            {documents
              .filter((document) => document.section === section)
              .map((document) => (
                <li key={document.id}>
                  <NavLink
                    to={docsPath(locale, document.slug)}
                    prefetch="none"
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? 'bg-brand-soft text-brand-text' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`
                    }
                  >
                    {document.title}
                  </NavLink>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
