import { tv } from 'tailwind-variants';

export const comboboxVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-50',
    label: [
      'mb-1.5 block text-xs font-semibold tracking-[-0.005em] text-foreground',
      'data-disabled:opacity-45 data-invalid:text-danger-text',
    ],
    inputGroup: [
      'group/combobox-input-group relative w-full min-w-0',
      '[&>[data-slot=combobox-input]]:pr-17',
    ],
    icon: [
      'flex shrink-0 items-center justify-center text-muted-foreground',
      'transition-transform duration-200 ease-out',
      'group-data-[popup-open]/combobox-trigger:rotate-180 motion-reduce:transition-none',
      '[&_svg]:size-4',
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
      'py-2 pr-9 pl-2.5 text-sm text-foreground outline-none select-none',
      'transition-colors duration-100 ease-out',
      'data-highlighted:bg-brand-soft data-highlighted:text-brand-text',
      'data-selected:font-semibold',
      'data-disabled:pointer-events-none data-disabled:opacity-40',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    ],
    itemIndicator: [
      'absolute right-2.5 flex size-5 items-center justify-center text-brand-text',
      'transition-[opacity,transform] duration-100 ease-out',
      'data-starting-style:scale-75 data-starting-style:opacity-0',
      'data-ending-style:scale-75 data-ending-style:opacity-0',
      '[&_svg]:size-4',
    ],
    group: 'py-1',
    groupLabel:
      'px-2.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-muted-foreground',
    chip: [
      'group/combobox-chip inline-flex min-h-6 max-w-full cursor-default items-center gap-1',
      'rounded-[0.4375rem] bg-brand-soft py-0.5 pr-1 pl-2 text-xs font-semibold text-brand-text outline-none',
      'transition-[color,background-color,box-shadow] duration-100 ease-out',
      'focus-within:bg-brand-soft-hover data-highlighted:bg-brand-soft-hover',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
    ],
    chipRemove: [
      'flex size-5 shrink-0 items-center justify-center rounded-[0.3125rem] text-brand-text/70 outline-none',
      'transition-[color,background-color,box-shadow] duration-100 ease-out',
      'hover:bg-brand-soft-hover hover:text-brand-text',
      'focus-visible:ring-2 focus-visible:ring-brand-ring',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0',
    ],
  },
});

export const comboboxTriggerVariants = tv({
  base: [
    'group/combobox-trigger text-foreground outline-none select-none',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-out',
    'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
    'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  variants: {
    appearance: {
      icon: [
        'absolute top-1/2 right-1 z-1 flex size-7 -translate-y-1/2 items-center justify-center',
        'rounded-[0.5rem] text-muted-foreground',
        'hover:bg-neutral-soft hover:text-foreground',
      ],
      control: [
        'inline-flex w-full max-w-full min-w-40 items-center justify-between gap-2',
        'rounded-[0.6875rem] border border-border bg-surface-raised',
        'font-medium tracking-[-0.008em] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
        'hover:border-border-strong hover:bg-neutral-soft/45',
        'data-popup-open:border-brand-border data-popup-open:ring-[3px] data-popup-open:ring-brand-ring',
        'data-readonly:cursor-default data-readonly:bg-muted/45',
        'data-invalid:border-danger-border data-invalid:ring-[3px] data-invalid:ring-danger-ring',
        'aria-invalid:border-danger-border aria-invalid:ring-[3px] aria-invalid:ring-danger-ring',
      ],
    },
    size: {
      sm: '',
      md: '',
      lg: '',
    },
  },
  compoundVariants: [
    { appearance: 'control', size: 'sm', class: 'h-8 px-3 text-xs' },
    { appearance: 'control', size: 'md', class: 'h-9 px-3.5 text-sm' },
    { appearance: 'control', size: 'lg', class: 'h-11 px-4 text-sm' },
  ],
  defaultVariants: {
    appearance: 'icon',
    size: 'md',
  },
});

export const comboboxInputVariants = tv({
  variants: {
    appearance: {
      control: '',
      embedded: [
        'h-6 min-w-16 flex-1 appearance-none border-0 bg-transparent p-0 text-sm font-medium text-foreground',
        'outline-none placeholder:font-normal placeholder:text-muted-foreground',
        'selection:bg-brand selection:text-brand-fg',
        'disabled:pointer-events-none disabled:cursor-not-allowed',
      ],
    },
  },
  defaultVariants: {
    appearance: 'control',
  },
});

export const comboboxChipsVariants = tv({
  base: [
    'flex w-full min-w-0 cursor-text flex-wrap items-center gap-1',
    'rounded-[0.6875rem] border border-border bg-surface-raised text-foreground',
    'shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-out',
    'focus-within:border-brand-border focus-within:ring-[3px] focus-within:ring-brand-ring hover:border-border-strong',
    'group-data-[invalid]/combobox-input-group:border-danger-border group-data-[invalid]/combobox-input-group:ring-[3px] group-data-[invalid]/combobox-input-group:ring-danger-ring',
    'group-data-[readonly]/combobox-input-group:cursor-default group-data-[readonly]/combobox-input-group:bg-muted/45',
    'group-data-[disabled]/combobox-input-group:pointer-events-none group-data-[disabled]/combobox-input-group:cursor-not-allowed group-data-[disabled]/combobox-input-group:opacity-45',
  ],
  variants: {
    controlSize: {
      sm: 'min-h-8 px-2 py-1',
      md: 'min-h-9 px-2.5 py-1.5',
      lg: 'min-h-11 px-3 py-2',
    },
  },
  defaultVariants: {
    controlSize: 'md',
  },
});

export const comboboxSeparatorVariants = tv({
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
