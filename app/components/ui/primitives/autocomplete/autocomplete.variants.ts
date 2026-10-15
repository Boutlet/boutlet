import { tv } from 'tailwind-variants';

export const autocompleteVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-50',
    inputGroup: ['relative w-full min-w-0', '[&>[data-slot=autocomplete-input]]:pr-17'],
    trigger: [
      'group/autocomplete-trigger absolute top-1/2 right-1 z-1 flex size-7 -translate-y-1/2 items-center justify-center',
      'rounded-[0.5rem] text-muted-foreground outline-none select-none',
      'transition-[color,background-color,box-shadow] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground',
      'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    ],
    icon: [
      'flex items-center justify-center transition-transform duration-200 ease-out',
      'group-data-[popup-open]/autocomplete-trigger:rotate-180',
      'motion-reduce:transition-none [&_svg]:size-4',
    ],
    clear: [
      'absolute top-1/2 right-8 z-1 flex size-7 -translate-y-1/2 items-center justify-center',
      'rounded-[0.5rem] text-muted-foreground outline-none select-none',
      'transition-[color,background-color,box-shadow,opacity,transform] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground',
      'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      'data-ending-style:scale-75 data-ending-style:opacity-0',
      'data-starting-style:scale-75 data-starting-style:opacity-0',
      '[&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
    ],
    backdrop: [
      'fixed inset-0 z-0 bg-neutral/10 backdrop-blur-[1px]',
      'transition-opacity duration-150 ease-out',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
    ],
    positioner: [
      'z-10 max-w-(--available-width) outline-none',
      'data-anchor-hidden:hidden',
    ],
    popup: [
      'relative w-max max-w-(--available-width) min-w-(--anchor-width)',
      'max-h-(--available-height) overflow-hidden rounded-[0.8125rem]',
      'border border-border bg-surface-raised text-foreground',
      'origin-(--transform-origin) shadow-[0_16px_42px_-14px_rgb(15_23_42/0.28),0_4px_12px_-6px_rgb(15_23_42/0.16)]',
      'transition-[transform,scale,opacity] duration-150 ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'motion-reduce:transition-none',
    ],
    arrow: [
      'flex text-surface-raised drop-shadow-[0_1px_0_var(--bui-border)]',
      'data-[side=left]:rotate-90 data-[side=right]:-rotate-90 data-[side=top]:rotate-180',
      'data-[side=none]:hidden',
    ],
    status: [
      'text-xs leading-5 text-muted-foreground',
      '[&:not(:empty)]:border-b [&:not(:empty)]:border-border',
      '[&:not(:empty)]:px-3 [&:not(:empty)]:py-2',
    ],
    empty: [
      'text-center text-sm leading-6 text-muted-foreground',
      '[&:not(:empty)]:px-4 [&:not(:empty)]:py-8',
    ],
    list: [
      'max-h-(--available-height) scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5',
      'outline-none data-empty:p-0',
    ],
    row: 'grid auto-cols-fr grid-flow-col gap-1',
    item: [
      'relative flex min-h-9 w-full cursor-default items-center gap-2 rounded-[0.5625rem]',
      'px-2.5 py-2 text-sm text-foreground outline-none select-none',
      'transition-colors duration-100 ease-out',
      'data-highlighted:bg-brand-soft data-highlighted:text-brand-text',
      'data-disabled:pointer-events-none data-disabled:opacity-40',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    ],
    group: 'py-1',
    groupLabel:
      'px-2.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-muted-foreground',
  },
});

export const autocompleteSeparatorVariants = tv({
  base: 'pointer-events-none shrink-0 bg-border',
  variants: {
    orientation: {
      horizontal: '-mx-1 my-1 h-px',
      vertical: 'mx-1 w-px self-stretch',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
});
