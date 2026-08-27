import { tv } from 'tailwind-variants';

export const accordionVariants = tv({
  slots: {
    root: [
      'w-full overflow-hidden rounded-[0.875rem] border border-border bg-surface',
      'shadow-[0_1px_2px_rgb(15_23_42/0.06),0_10px_28px_-20px_rgb(15_23_42/0.28)]',
      'data-disabled:opacity-60',
    ],
    item: [
      'relative border-b border-border last:border-b-0',
      'transition-colors duration-200 data-open:bg-brand-soft/35',
    ],
    header: 'm-0 flex',
    trigger: [
      'group/accordion-trigger relative flex w-full items-center justify-between gap-4',
      'px-4 py-3.5 text-left text-sm font-semibold tracking-[-0.01em] text-foreground',
      'transition-[color,background-color,box-shadow] duration-150 ease-out outline-none',
      'hover:bg-neutral-soft/70 data-panel-open:text-brand-text',
      'focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-brand-ring focus-visible:ring-inset',
      'data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-panel-open:[&_[data-slot=accordion-indicator]]:border-brand-border',
      'data-panel-open:[&_[data-slot=accordion-indicator]]:bg-brand-soft',
      'data-panel-open:[&_[data-slot=accordion-indicator]]:text-brand-text',
    ],
    indicator: [
      'flex size-7 shrink-0 items-center justify-center rounded-full border border-border',
      'bg-surface-raised text-muted-foreground',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
      'transition-[color,background-color,border-color] duration-200 ease-out',
      'group-hover/accordion-trigger:border-brand-border group-hover/accordion-trigger:text-brand-text',
    ],
    icon: [
      'size-4 transition-transform duration-200 ease-out',
      'group-data-[panel-open]/accordion-trigger:rotate-180 motion-reduce:transition-none',
    ],
    panel: [
      'overflow-hidden text-sm text-muted-foreground',
      'transition-[width,height,opacity] duration-200 ease-out motion-reduce:transition-none',
      'data-[orientation=vertical]:h-(--accordion-panel-height)',
      'data-[orientation=horizontal]:w-(--accordion-panel-width)',
      'data-[orientation=vertical]:data-starting-style:h-0',
      'data-[orientation=vertical]:data-ending-style:h-0',
      'data-[orientation=horizontal]:data-starting-style:w-0',
      'data-[orientation=horizontal]:data-ending-style:w-0',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      "[&[hidden]:not([hidden='until-found'])]:hidden",
    ],
    content: 'px-4 pb-4 leading-6',
  },
});
