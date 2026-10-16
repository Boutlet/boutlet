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
  return (
    <nav aria-label={title} className="text-sm">
      <p className="mb-4 text-xs font-semibold tracking-wide text-foreground">{title}</p>
      <ul className="space-y-3 border-l border-border">
        {toc.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              aria-current={heading.id === activeId ? 'location' : undefined}
              className={`-ml-px block border-l border-transparent text-muted-foreground outline-none hover:border-brand hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=location]:border-brand aria-[current=location]:font-medium aria-[current=location]:text-brand-text ${heading.depth > 2 ? 'pl-6' : 'pl-4'}`}
            >
              {heading.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
