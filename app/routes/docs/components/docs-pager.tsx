import { Link } from 'react-router';

import { Icon } from '~/components/icons/icon';
import { buttonVariants } from '~/components/ui/primitives/button';
import { groupDocsForNavigation } from '~/lib/docs/navigation';
import { docsPath } from '~/lib/docs/paths';

import type { DocsOutletContext } from '../docs.types';

export function DocsPager({
  locale,
  copy,
  documents,
  currentId,
}: DocsOutletContext & { currentId: string }) {
  const ordered = groupDocsForNavigation(documents).flatMap((group) => group.documents);
  const currentIndex = ordered.findIndex((document) => document.id === currentId);
  if (currentIndex < 0 || ordered.length < 2) return null;

  const styles = buttonVariants({ appearance: 'outline', tone: 'neutral' });
  const links = [
    { document: ordered[currentIndex - 1], direction: 'prev', label: copy.previousPage },
    { document: ordered[currentIndex + 1], direction: 'next', label: copy.nextPage },
  ];

  return (
    <nav
      aria-label={copy.pageNavigation}
      className="mt-12 grid grid-cols-1 gap-3 border-t border-border pt-6 t:grid-cols-2"
    >
      {links.map(({ document, direction, label }) => {
        if (!document) return null;
        const next = direction === 'next';
        return (
          <Link
            key={direction}
            to={docsPath(locale, document.slug)}
            rel={direction}
            prefetch="none"
            className={styles.base({
              className: `h-auto min-h-24 w-full justify-start px-4 py-4 whitespace-normal ${next ? 'text-right t:col-start-2' : 'text-left'}`,
            })}
          >
            <span
              className={`flex w-full items-center gap-3 ${next ? 'flex-row-reverse' : ''}`}
            >
              <Icon className={`size-4 ${next ? 'rotate-180' : ''}`}>
                <path d="M19 12H5m7-7-7 7 7 7" />
              </Icon>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-muted-foreground">
                  {label}
                </span>
                <span className="mt-1 block text-sm leading-6 font-semibold break-words text-foreground">
                  {document.title}
                </span>
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
