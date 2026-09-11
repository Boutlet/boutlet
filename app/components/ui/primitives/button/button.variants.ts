import { tv } from 'tailwind-variants';

export const buttonVariants = tv({
  slots: {
    base: [
      'relative isolate inline-flex h-(--button-size) shrink-0 items-center justify-center overflow-hidden border border-transparent select-none',
      'rounded-[0.6875rem] font-semibold tracking-[-0.012em] whitespace-nowrap outline-none',
      'transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-150 ease-out',
      'active:translate-y-px active:scale-[0.985]',
      'focus-visible:ring-[3px] focus-visible:ring-(--button-ring)',
      'data-disabled:pointer-events-none data-disabled:opacity-45 data-[loading]:cursor-wait',
      '[&_svg]:pointer-events-none [&_svg]:block [&_svg]:shrink-0',
      // Defaults must yield to explicit size-*, w-*, h-* and wrapper-relative SVG sizes.
      '[:where(&)_svg]:size-(--button-icon-size)',
    ],
    content:
      'inline-flex min-w-0 items-center justify-center gap-[inherit] transition-opacity',
    spinner: 'pointer-events-none absolute animate-spin',
  },
  variants: {
    appearance: {
      solid: {
        base: [
          'bg-(--button-fill) text-(--button-fg)',
          'shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(15_23_42/0.16)]',
          'hover:bg-(--button-fill-hover) active:bg-(--button-fill-active)',
        ],
      },
      soft: {
        base: [
          'bg-(--button-soft) text-(--button-text)',
          'shadow-[inset_0_1px_0_rgb(255_255_255/0.16)]',
          'hover:bg-(--button-soft-hover) active:bg-(--button-soft-hover)',
        ],
      },
      outline: {
        base: [
          'border-(--button-border) bg-transparent text-(--button-text)',
          'hover:bg-(--button-soft) active:bg-(--button-soft-hover)',
        ],
      },
      ghost: {
        base: [
          'bg-transparent text-(--button-text)',
          'hover:bg-(--button-soft) active:bg-(--button-soft-hover)',
        ],
      },
    },
    tone: {
      brand: {
        base: [
          '[--button-fill:var(--bui-brand)]',
          '[--button-fill-hover:var(--bui-brand-hover)]',
          '[--button-fill-active:var(--bui-brand-active)]',
          '[--button-fg:var(--bui-brand-fg)]',
          '[--button-soft:var(--bui-brand-soft)]',
          '[--button-soft-hover:var(--bui-brand-soft-hover)]',
          '[--button-text:var(--bui-brand-text)]',
          '[--button-border:var(--bui-brand-border)]',
          '[--button-ring:var(--bui-brand-ring)]',
        ],
      },
      neutral: {
        base: [
          '[--button-fill:var(--bui-neutral)]',
          '[--button-fill-hover:var(--bui-neutral-hover)]',
          '[--button-fill-active:var(--bui-neutral-active)]',
          '[--button-fg:var(--bui-neutral-fg)]',
          '[--button-soft:var(--bui-neutral-soft)]',
          '[--button-soft-hover:var(--bui-neutral-soft-hover)]',
          '[--button-text:var(--bui-neutral-text)]',
          '[--button-border:var(--bui-neutral-border)]',
          '[--button-ring:var(--bui-neutral-ring)]',
        ],
      },
      danger: {
        base: [
          '[--button-fill:var(--bui-danger)]',
          '[--button-fill-hover:var(--bui-danger-hover)]',
          '[--button-fill-active:var(--bui-danger-active)]',
          '[--button-fg:var(--bui-danger-fg)]',
          '[--button-soft:var(--bui-danger-soft)]',
          '[--button-soft-hover:var(--bui-danger-soft-hover)]',
          '[--button-text:var(--bui-danger-text)]',
          '[--button-border:var(--bui-danger-border)]',
          '[--button-ring:var(--bui-danger-ring)]',
        ],
      },
    },
    size: {
      xs: {
        base: 'gap-1.5 px-2.5 text-xs [--button-icon-size:0.875rem] [--button-size:1.75rem]',
        spinner: 'size-3.5',
      },
      sm: {
        base: 'gap-1.5 px-3 text-xs [--button-icon-size:0.9375rem] [--button-size:2rem]',
        spinner: 'size-3.5',
      },
      md: {
        base: 'gap-2 px-4 text-sm [--button-icon-size:1rem] [--button-size:2.25rem]',
        spinner: 'size-4',
      },
      lg: {
        base: 'gap-2 px-5 text-sm [--button-icon-size:1.125rem] [--button-size:2.75rem]',
        spinner: 'size-4.5',
      },
    },
    iconOnly: {
      true: {
        base: 'w-(--button-size) gap-0 p-0',
        content: 'shrink-0 leading-none',
      },
    },
    loading: {
      true: {
        content: 'opacity-0',
      },
      false: {
        content: 'opacity-100',
      },
    },
  },
  defaultVariants: {
    appearance: 'solid',
    tone: 'brand',
    size: 'md',
    iconOnly: false,
    loading: false,
  },
});
