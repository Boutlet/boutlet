import { Link, useLocation } from 'react-router';

import type { CompiledDoc } from '~/lib/docs/types';

export function DocsToc({
  toc,
  title,
  activeId = null,
}: {
  toc: CompiledDoc['toc'];
  title: string;
  activeId?: string | null;
}) {
  const { pathname, search } = useLocation();
  return (
    <nav aria-label={title} className="text-sm">
      <p className="mb-4 text-xs font-semibold tracking-wide text-foreground">{title}</p>
      <ul className="space-y-3 border-l border-border">
        {toc.map((heading) => (
          <li key={heading.id}>
            <Link
              to={{ pathname, search, hash: `#${heading.id}` }}
              prefetch="none"
              preventScrollReset
              aria-current={heading.id === activeId ? 'location' : undefined}
              className={`-ml-px block border-l border-transparent text-muted-foreground outline-none hover:border-brand hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=location]:border-brand aria-[current=location]:font-medium aria-[current=location]:text-brand-text ${heading.depth > 2 ? 'pl-6' : 'pl-4'}`}
            >
              {heading.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
