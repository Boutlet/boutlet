import { tv } from 'tailwind-variants';

const toolbarTones = {
  brand: [
    '[--toolbar-fill:var(--bui-brand)]',
    '[--toolbar-fill-hover:var(--bui-brand-hover)]',
    '[--toolbar-fill-fg:var(--bui-brand-fg)]',
    '[--toolbar-soft:var(--bui-brand-soft)]',
    '[--toolbar-soft-hover:var(--bui-brand-soft-hover)]',
    '[--toolbar-text:var(--bui-brand-text)]',
    '[--toolbar-border:var(--bui-brand-border)]',
    '[--toolbar-ring:var(--bui-brand-ring)]',
  ],
  neutral: [
    '[--toolbar-fill:var(--bui-neutral)]',
    '[--toolbar-fill-hover:var(--bui-neutral-hover)]',
    '[--toolbar-fill-fg:var(--bui-neutral-fg)]',
    '[--toolbar-soft:var(--bui-neutral-soft)]',
    '[--toolbar-soft-hover:var(--bui-neutral-soft-hover)]',
    '[--toolbar-text:var(--bui-neutral-text)]',
    '[--toolbar-border:var(--bui-neutral-border)]',
    '[--toolbar-ring:var(--bui-neutral-ring)]',
  ],
  danger: [
    '[--toolbar-fill:var(--bui-danger)]',
    '[--toolbar-fill-hover:var(--bui-danger-hover)]',
    '[--toolbar-fill-fg:var(--bui-danger-fg)]',
    '[--toolbar-soft:var(--bui-danger-soft)]',
    '[--toolbar-soft-hover:var(--bui-danger-soft-hover)]',
    '[--toolbar-text:var(--bui-danger-text)]',
    '[--toolbar-border:var(--bui-danger-border)]',
    '[--toolbar-ring:var(--bui-danger-ring)]',
  ],
} as const;

export const toolbarVariants = tv({
  slots: {
    root: [
      'inline-flex max-w-full items-center gap-1 outline-none',
      'data-[orientation=horizontal]:flex-row',
      'data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
      'data-disabled:cursor-not-allowed data-disabled:opacity-50',
    ],
    group: [
      'flex items-center gap-0.5',
      'data-[orientation=horizontal]:flex-row',
      'data-[orientation=vertical]:w-full data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
      'data-disabled:opacity-50',
    ],
    separator: [
      'pointer-events-none shrink-0 bg-border-strong/55',
      'data-[orientation=vertical]:mx-1 data-[orientation=vertical]:h-5 data-[orientation=vertical]:w-px',
      'data-[orientation=horizontal]:my-1 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:self-stretch',
    ],
  },
  variants: {
    appearance: {
      raised: {
        root: [
          'rounded-[0.875rem] border border-border bg-surface-raised p-1.5',
          'shadow-[inset_0_1px_0_rgb(255_255_255/0.42),0_3px_10px_-5px_rgb(15_23_42/0.18)]',
        ],
      },
      soft: {
        root: 'rounded-[0.875rem] bg-neutral-soft p-1.5',
      },
      plain: {
        root: '',
      },
    },
    size: {
      sm: {
        root: 'gap-0.5',
      },
      md: {
        root: 'gap-1',
      },
      lg: {
        root: 'gap-1.5',
      },
    },
    tone: {
      brand: { root: toolbarTones.brand },
      neutral: { root: toolbarTones.neutral },
      danger: { root: toolbarTones.danger },
    },
  },
  defaultVariants: {
    appearance: 'raised',
    size: 'md',
    tone: 'neutral',
  },
});

export const toolbarButtonVariants = tv({
  base: [
    'relative inline-flex shrink-0 cursor-default items-center justify-center gap-1.5',
    'min-w-(--toolbar-control-height) rounded-[0.5625rem] border border-transparent px-(--toolbar-control-padding-x)',
    'text-[length:var(--toolbar-font-size)] leading-none font-semibold tracking-[-0.008em] whitespace-nowrap text-(--toolbar-text)',
    'outline-none select-none',
    'transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-150 ease-out',
    'active:not-data-disabled:scale-[0.97]',
    'focus-visible:z-1 focus-visible:ring-[3px] focus-visible:ring-(--toolbar-ring)',
    'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-42',
    '[&_svg]:pointer-events-none [&_svg]:size-(--toolbar-icon-size) [&_svg]:shrink-0',
    'motion-reduce:transition-none',
  ],
  variants: {
    appearance: {
      ghost: [
        'bg-transparent',
        'hover:not-data-disabled:bg-(--toolbar-soft)',
        'data-popup-open:bg-(--toolbar-soft) data-pressed:bg-(--toolbar-soft)',
        'data-popup-open:text-(--toolbar-text) data-pressed:text-(--toolbar-text)',
      ],
      soft: [
        'bg-(--toolbar-soft)',
        'hover:not-data-disabled:bg-(--toolbar-soft-hover)',
        'data-popup-open:bg-(--toolbar-fill) data-popup-open:text-(--toolbar-fill-fg)',
        'data-pressed:bg-(--toolbar-fill) data-pressed:text-(--toolbar-fill-fg)',
      ],
      outline: [
        'border-(--toolbar-border) bg-transparent',
        'hover:not-data-disabled:bg-(--toolbar-soft)',
        'data-popup-open:border-(--toolbar-fill) data-popup-open:bg-(--toolbar-soft)',
        'data-pressed:border-(--toolbar-fill) data-pressed:bg-(--toolbar-soft)',
      ],
    },
    size: {
      sm: [
        'h-8 [--toolbar-control-height:2rem] [--toolbar-control-padding-x:0.625rem]',
        '[--toolbar-font-size:0.75rem] [--toolbar-icon-size:0.9375rem]',
      ],
      md: [
        'h-9 [--toolbar-control-height:2.25rem] [--toolbar-control-padding-x:0.75rem]',
        '[--toolbar-font-size:0.8125rem] [--toolbar-icon-size:1rem]',
      ],
      lg: [
        'h-11 [--toolbar-control-height:2.75rem] [--toolbar-control-padding-x:0.875rem]',
        '[--toolbar-font-size:0.875rem] [--toolbar-icon-size:1.125rem]',
      ],
    },
    tone: toolbarTones,
  },
  defaultVariants: {
    appearance: 'ghost',
    size: 'md',
    tone: 'neutral',
  },
});

export const toolbarInputVariants = tv({
  base: [
    'min-w-0 rounded-[0.5625rem] border px-(--toolbar-control-padding-x)',
    'text-[length:var(--toolbar-font-size)] font-medium text-foreground placeholder:text-muted-foreground',
    'transition-[color,background-color,border-color,box-shadow,opacity] duration-150 ease-out outline-none',
    'focus:border-(--toolbar-border) focus:ring-[3px] focus:ring-(--toolbar-ring)',
    'data-disabled:cursor-not-allowed data-disabled:opacity-45',
  ],
  variants: {
    appearance: {
      outline: 'border-border bg-surface-raised',
      soft: 'border-transparent bg-(--toolbar-soft)',
      ghost: 'border-transparent bg-transparent hover:bg-(--toolbar-soft)',
    },
    size: {
      sm: 'h-8 px-2.5 text-xs [--toolbar-control-padding-x:0.625rem] [--toolbar-font-size:0.75rem]',
      md: 'h-9 px-3 text-sm [--toolbar-control-padding-x:0.75rem] [--toolbar-font-size:0.8125rem]',
      lg: 'h-11 px-3.5 text-sm [--toolbar-control-padding-x:0.875rem] [--toolbar-font-size:0.875rem]',
    },
    tone: toolbarTones,
  },
  defaultVariants: {
    appearance: 'outline',
    size: 'md',
    tone: 'neutral',
  },
});

export const toolbarLinkVariants = tv({
  base: [
    'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[0.5625rem] font-semibold no-underline outline-none',
    'transition-[color,background-color,box-shadow,opacity] duration-150 ease-out',
    'focus-visible:ring-[3px] focus-visible:ring-(--toolbar-ring)',
    '[&_svg]:pointer-events-none [&_svg]:size-(--toolbar-icon-size) [&_svg]:shrink-0',
  ],
  variants: {
    appearance: {
      ghost: 'text-(--toolbar-text) hover:bg-(--toolbar-soft)',
      plain: 'text-muted-foreground hover:text-(--toolbar-text)',
    },
    size: {
      sm: 'h-8 px-2 text-xs [--toolbar-icon-size:0.9375rem]',
      md: 'h-9 px-2.5 text-xs [--toolbar-icon-size:1rem]',
      lg: 'h-11 px-3 text-sm [--toolbar-icon-size:1.125rem]',
    },
    tone: toolbarTones,
  },
  defaultVariants: {
    appearance: 'plain',
    size: 'md',
    tone: 'neutral',
  },
});
