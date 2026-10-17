import { NavLink } from 'react-router';

import { Icon } from '~/components/icons/icon';
import { groupDocsForNavigation } from '~/lib/docs/navigation';
import { docsPath } from '~/lib/docs/paths';

import type { DocsOutletContext } from '../docs.types';

export function DocsNavigation({
  locale,
  copy,
  documents,
  onNavigate,
}: DocsOutletContext & { onNavigate?: () => void }) {
  const sections = groupDocsForNavigation(documents);
  return (
    <nav aria-label={copy.navigation} className="space-y-7">
      {sections.map(({ section, documents: sectionDocuments }) => (
        <div key={section}>
          <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground">
            {copy.sections[section] ?? section}
          </p>
          <ul className="space-y-1">
            {sectionDocuments.map((document) => (
              <li key={document.id}>
                <NavLink
                  to={docsPath(locale, document.slug)}
                  prefetch="none"
                  title={document.status === 'preview' ? copy.previewDocument : undefined}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? 'bg-brand-soft text-brand-text' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`
                  }
                >
                  <span className="min-w-0 flex-1">{document.title}</span>
                  {document.status === 'preview' && (
                    <span className="inline-flex shrink-0 opacity-70">
                      <Icon className="size-3.5">
                        <circle cx="12" cy="12" r="8" />
                        <path d="M12 7.5V12l3 1.5" />
                      </Icon>
                      <span className="sr-only"> {copy.previewDocument}</span>
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
