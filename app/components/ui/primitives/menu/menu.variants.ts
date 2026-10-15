import { tv } from 'tailwind-variants';

export const menuVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-50',
    backdrop: [
      'fixed inset-0 z-0 bg-neutral/10 backdrop-blur-[1px]',
      'transition-opacity duration-150 ease-out',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      'motion-reduce:transition-none',
    ],
    positioner: [
      'z-10 max-w-(--available-width) outline-none',
      'transition-[top,left,right,bottom,transform] duration-200 ease-out',
      'data-anchor-hidden:hidden data-instant:transition-none',
      'motion-reduce:transition-none',
    ],
    popup: [
      'relative max-w-(--available-width) min-w-48 p-1.5 outline-none',
      'max-h-(--available-height) scroll-py-1.5 overflow-y-auto overscroll-contain',
      'rounded-[0.8125rem] border border-border bg-surface-raised text-foreground',
      'origin-(--transform-origin) shadow-[0_16px_42px_-14px_rgb(15_23_42/0.28),0_4px_12px_-6px_rgb(15_23_42/0.16)]',
      'transition-[width,height,transform,scale,opacity] duration-150 ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-instant:transition-none motion-reduce:transition-none',
    ],
    viewport: [
      'relative h-full w-full overflow-clip',
      '[&_[data-current]]:w-(--popup-width) [&_[data-current]]:translate-x-0',
      '[&_[data-current]]:opacity-100 [&_[data-current]]:transition-[translate,opacity]',
      '[&_[data-current]]:duration-200 [&_[data-current]]:ease-out',
      '[&_[data-previous]]:w-(--popup-width) [&_[data-previous]]:translate-x-0',
      '[&_[data-previous]]:opacity-100 [&_[data-previous]]:transition-[translate,opacity]',
      '[&_[data-previous]]:duration-200 [&_[data-previous]]:ease-out',
      "data-[activation-direction~='left']:[&_[data-current][data-starting-style]]:-translate-x-1/3",
      "data-[activation-direction~='left']:[&_[data-current][data-starting-style]]:opacity-0",
      "data-[activation-direction~='right']:[&_[data-current][data-starting-style]]:translate-x-1/3",
      "data-[activation-direction~='right']:[&_[data-current][data-starting-style]]:opacity-0",
      "data-[activation-direction~='left']:[&_[data-previous][data-ending-style]]:translate-x-1/3",
      "data-[activation-direction~='left']:[&_[data-previous][data-ending-style]]:opacity-0",
      "data-[activation-direction~='right']:[&_[data-previous][data-ending-style]]:-translate-x-1/3",
      "data-[activation-direction~='right']:[&_[data-previous][data-ending-style]]:opacity-0",
      'data-instant:[&_[data-current]]:transition-none data-instant:[&_[data-previous]]:transition-none',
      'motion-reduce:[&_[data-current]]:transition-none motion-reduce:[&_[data-previous]]:transition-none',
    ],
    arrow: [
      'flex text-surface-raised drop-shadow-[0_1px_0_var(--bui-border)]',
      'data-[side=left]:rotate-90 data-[side=right]:-rotate-90 data-[side=top]:rotate-180',
      'data-[side=none]:hidden',
    ],
    group: 'py-1',
    groupLabel: [
      'px-2.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-muted-foreground select-none',
      'data-disabled:opacity-45',
    ],
    indicator: [
      'absolute left-2.5 flex size-5 items-center justify-center text-brand-text',
      'transition-[opacity,transform] duration-100 ease-out',
      'data-starting-style:scale-75 data-starting-style:opacity-0',
      'data-ending-style:scale-75 data-ending-style:opacity-0',
      '[&_svg]:size-4',
    ],
    shortcut: [
      'ml-auto pl-4 text-[0.6875rem] font-medium tracking-[0.04em] text-muted-foreground',
      'group-data-[highlighted]/menu-item:text-current/65',
    ],
  },
});

export const menuTriggerVariants = tv({
  base: [
    'group/menu-trigger outline-none select-none',
    'transition-[color,background-color,border-color,box-shadow,opacity] duration-150 ease-out',
    'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  variants: {
    appearance: {
      control: [
        'inline-flex items-center justify-center gap-2 rounded-[0.6875rem]',
        'border border-border bg-surface-raised text-sm font-semibold tracking-[-0.01em] text-foreground',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
        'hover:border-border-strong hover:bg-neutral-soft/45',
        'focus-visible:border-brand-border focus-visible:ring-[3px] focus-visible:ring-brand-ring',
        'data-popup-open:border-brand-border data-popup-open:bg-brand-soft/30 data-popup-open:ring-[3px] data-popup-open:ring-brand-ring',
      ],
      icon: [
        'inline-flex items-center justify-center rounded-[0.6875rem]',
        'border border-border bg-surface-raised text-muted-foreground',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
        'hover:border-border-strong hover:bg-neutral-soft hover:text-foreground',
        'focus-visible:border-brand-border focus-visible:ring-[3px] focus-visible:ring-brand-ring',
        'data-popup-open:border-brand-border data-popup-open:bg-brand-soft data-popup-open:text-brand-text',
      ],
      unstyled: '',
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
    { appearance: 'icon', size: 'sm', class: 'size-8 [&_svg]:size-3.5' },
    { appearance: 'icon', size: 'md', class: 'size-9 [&_svg]:size-4' },
    { appearance: 'icon', size: 'lg', class: 'size-11 [&_svg]:size-4.5' },
  ],
  defaultVariants: {
    appearance: 'control',
    size: 'md',
  },
});

export const menuItemVariants = tv({
  base: [
    'group/menu-item relative flex min-h-9 w-full cursor-default items-center gap-2 rounded-[0.5625rem]',
    'py-2 pr-2.5 pl-2.5 text-sm outline-none select-none',
    'transition-colors duration-100 ease-out',
    'data-disabled:pointer-events-none data-disabled:opacity-40',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  variants: {
    tone: {
      neutral: [
        'text-foreground',
        'data-highlighted:bg-brand-soft data-highlighted:text-brand-text',
      ],
      danger: [
        'text-danger-text',
        'data-highlighted:bg-danger-soft data-highlighted:text-danger-text',
      ],
    },
    inset: {
      true: 'pl-9',
      false: '',
    },
  },
  defaultVariants: {
    tone: 'neutral',
    inset: false,
  },
});

export const menuChoiceItemVariants = tv({
  extend: menuItemVariants,
  base: 'pl-9',
});

export const menuSubmenuTriggerVariants = tv({
  extend: menuItemVariants,
  base: [
    'data-popup-open:bg-neutral-soft data-popup-open:text-foreground',
    'data-highlighted:data-popup-open:bg-brand-soft data-highlighted:data-popup-open:text-brand-text',
  ],
});

export const menuSeparatorVariants = tv({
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
