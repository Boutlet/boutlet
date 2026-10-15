import { tv } from 'tailwind-variants';

export const selectVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-50',
    label: [
      'mb-1.5 block text-xs font-semibold tracking-[-0.005em] text-foreground',
      'data-disabled:opacity-45',
    ],
    trigger: [
      'group/select-trigger inline-flex max-w-full min-w-40 items-center justify-between gap-2',
      'rounded-[0.6875rem] border border-border bg-surface-raised text-foreground',
      'font-medium tracking-[-0.008em] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
      'transition-[color,background-color,border-color,box-shadow] duration-150 ease-out outline-none select-none',
      'hover:border-border-strong hover:bg-neutral-soft/45',
      'focus-visible:border-brand-border focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-popup-open:border-brand-border data-popup-open:ring-[3px] data-popup-open:ring-brand-ring',
      'data-readonly:cursor-default data-readonly:bg-muted/45',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:border-danger-border data-invalid:ring-[3px] data-invalid:ring-danger-ring',
      'aria-invalid:border-danger-border aria-invalid:ring-[3px] aria-invalid:ring-danger-ring',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    ],
    value: [
      'min-w-0 flex-1 truncate text-left',
      'data-placeholder:text-muted-foreground',
    ],
    icon: [
      'flex shrink-0 items-center justify-center text-muted-foreground',
      'transition-transform duration-200 ease-out',
      'data-popup-open:rotate-180 motion-reduce:transition-none',
      '[&_svg]:size-4',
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
    list: [
      'max-h-(--available-height) scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5',
      'outline-none',
    ],
    item: [
      'relative flex min-h-9 w-full cursor-default items-center gap-2 rounded-[0.5625rem]',
      'py-2 pr-9 pl-2.5 text-sm text-foreground outline-none select-none',
      'transition-colors duration-100 ease-out',
      'data-highlighted:bg-brand-soft data-highlighted:text-brand-text',
      'data-selected:font-semibold',
      'data-disabled:pointer-events-none data-disabled:opacity-40',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    ],
    itemText: 'min-w-0 flex-1 truncate',
    itemIndicator: [
      'absolute right-2.5 flex size-5 items-center justify-center text-brand-text',
      'transition-[opacity,transform] duration-100 ease-out',
      'data-starting-style:scale-75 data-starting-style:opacity-0',
      'data-ending-style:scale-75 data-ending-style:opacity-0',
      '[&_svg]:size-4',
    ],
    arrow: [
      'flex text-surface-raised drop-shadow-[0_1px_0_var(--bui-border)]',
      'data-[side=left]:rotate-90 data-[side=right]:-rotate-90 data-[side=top]:rotate-180',
      'data-[side=none]:hidden',
    ],
    scrollArrow: [
      'pointer-events-none absolute right-px left-px z-10 flex h-7 cursor-default items-center justify-center',
      'bg-surface-raised/95 text-muted-foreground opacity-0 backdrop-blur-sm',
      'transition-opacity duration-100 ease-out',
      'data-visible:pointer-events-auto data-visible:opacity-100',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      '[&_svg]:size-4',
    ],
    scrollUpArrow: 'top-px rounded-t-[0.75rem]',
    scrollDownArrow: 'bottom-px rounded-b-[0.75rem]',
    group: 'py-1',
    groupLabel: [
      'px-2.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-muted-foreground',
    ],
  },
  variants: {
    size: {
      sm: {
        trigger: 'h-8 px-3 text-xs',
      },
      md: {
        trigger: 'h-9 px-3.5 text-sm',
      },
      lg: {
        trigger: 'h-11 px-4 text-sm',
      },
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export const selectSeparatorVariants = tv({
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
