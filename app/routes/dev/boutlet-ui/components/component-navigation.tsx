import { NavLink } from 'react-router';
import { cn } from 'tailwind-variants';

import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components-v2/ui/primitives/accordion';

import { componentCatalog, getComponentPath } from '../component-catalog';

export function ComponentNavigation() {
  return (
    <nav aria-label="Boutlet UI components">
      <p className="mb-2 px-2 text-[11px] font-bold tracking-[0.1em] text-subtle-foreground uppercase">
        Components
      </p>

      <Accordion
        multiple
        defaultValue={componentCatalog.map((group) => group.id)}
        className="overflow-visible border-0 bg-transparent shadow-none"
      >
        {componentCatalog.map((group) => (
          <AccordionItem
            key={group.id}
            value={group.id}
            className="border-0 bg-transparent data-open:bg-transparent"
          >
            <AccordionHeader>
              <AccordionTrigger className="rounded-[0.625rem] px-2.5 py-2.5 text-[13px] hover:bg-neutral-soft/70 data-panel-open:text-foreground">
                <span className="flex min-w-0 items-center gap-2">
                  <span>{group.label}</span>
                  <span className="rounded-full bg-neutral-soft px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {group.stories.length}
                  </span>
                </span>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel>
              <AccordionContent className="px-0 pt-1 pb-2">
                <div className="grid gap-0.5 border-l border-border pl-2">
                  {group.stories.map((story) => (
                    <NavLink
                      key={story.id}
                      to={getComponentPath(group.id, story.id)}
                      end
                      className={({ isActive }) =>
                        cn(
                          'relative rounded-[0.5625rem] px-3 py-2 text-[13px] font-medium text-muted-foreground outline-none',
                          'transition-[color,background-color,box-shadow] duration-150',
                          'hover:bg-neutral-soft/70 hover:text-foreground',
                          'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
                          isActive &&
                            'bg-brand-soft text-brand-text before:absolute before:top-2 before:bottom-2 before:-left-[0.5625rem] before:w-0.5 before:rounded-full before:bg-brand',
                        )
                      }
                    >
                      {story.label}
                    </NavLink>
                  ))}
                </div>
              </AccordionContent>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </nav>
  );
}
