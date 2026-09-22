import { tv } from 'tailwind-variants';

export const collapsibleVariants = tv({
  slots: {
    root: [
      'w-full min-w-0 overflow-hidden rounded-[0.875rem] border border-border bg-surface text-foreground',
      'transition-[background-color,border-color,opacity] duration-200 ease-out',
      'data-open:border-border-strong',
      'data-disabled:opacity-60',
    ],
    trigger: [
      'group/collapsible-trigger relative flex w-full items-center justify-between gap-4',
      'px-4 py-3.5 text-left text-sm font-semibold tracking-[-0.01em] text-foreground',
      'transition-[color,background-color,box-shadow] duration-150 ease-out outline-none select-none',
      'hover:bg-neutral-soft/70 data-panel-open:bg-brand-soft/25 data-panel-open:text-brand-text',
      'focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-brand-ring focus-visible:ring-inset',
      'data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-panel-open:[&_[data-slot=collapsible-indicator]]:border-brand-border',
      'data-panel-open:[&_[data-slot=collapsible-indicator]]:bg-brand-soft',
      'data-panel-open:[&_[data-slot=collapsible-indicator]]:text-brand-text',
    ],
    indicator: [
      'flex size-7 shrink-0 items-center justify-center rounded-full border border-border',
      'bg-surface-raised text-muted-foreground',
      'transition-[color,background-color,border-color] duration-200 ease-out',
      'group-hover/collapsible-trigger:border-brand-border group-hover/collapsible-trigger:text-brand-text',
    ],
    icon: [
      'size-4 transition-transform duration-200 ease-out',
      'group-data-[panel-open]/collapsible-trigger:rotate-90 motion-reduce:transition-none',
    ],
    panel: [
      'h-(--collapsible-panel-height) overflow-hidden text-sm text-muted-foreground',
      'transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none',
      'data-ending-style:h-0 data-starting-style:h-0',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      "[&[hidden]:not([hidden='until-found'])]:hidden",
    ],
    content: 'border-t border-border px-4 py-3.5 leading-6',
  },
});
