import { tv } from 'tailwind-variants';

export const radioVariants = tv({
  slots: {
    group: [
      'grid w-full min-w-0 gap-2 text-foreground outline-none',
      'data-disabled:cursor-not-allowed',
    ],
    root: [
      'relative inline-flex shrink-0 items-center justify-center rounded-full p-0',
      'border border-border-strong bg-surface-raised text-(--radio-fg)',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_1px_2px_rgb(15_23_42/0.1)]',
      'outline-none select-none',
      'transition-[background-color,border-color,box-shadow,opacity,transform] duration-150 ease-out',
      'hover:border-(--radio-border) hover:bg-(--radio-soft) active:scale-[0.94]',
      'focus-visible:border-(--radio-border) focus-visible:ring-[3px] focus-visible:ring-(--radio-ring)',
      'data-checked:border-(--radio-fill) data-checked:bg-(--radio-fill)',
      'data-checked:hover:border-(--radio-fill-hover) data-checked:hover:bg-(--radio-fill-hover)',
      'data-readonly:cursor-default data-readonly:active:scale-100',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:[--radio-border:var(--bui-danger-border)]',
      'data-invalid:[--radio-fill:var(--bui-danger)]',
      'data-invalid:[--radio-fill-hover:var(--bui-danger-hover)]',
      'data-invalid:[--radio-ring:var(--bui-danger-ring)]',
      'aria-invalid:[--radio-border:var(--bui-danger-border)]',
      'aria-invalid:[--radio-fill:var(--bui-danger)]',
      'aria-invalid:[--radio-fill-hover:var(--bui-danger-hover)]',
      'aria-invalid:[--radio-ring:var(--bui-danger-ring)]',
    ],
    indicator: [
      'flex size-full items-center justify-center rounded-[inherit]',
      'transition-[opacity,scale] duration-150 ease-out',
      '[&[data-unchecked]:not([data-ending-style])]:hidden',
      'data-starting-style:scale-50 data-starting-style:opacity-0',
      'data-ending-style:scale-50 data-ending-style:opacity-0',
      '[&>[data-slot=radio-dot]]:block',
      '[&>[data-slot=radio-dot]]:size-(--radio-dot-size)',
      '[&>[data-slot=radio-dot]]:rounded-full',
      '[&>[data-slot=radio-dot]]:bg-current',
      '[&>[data-slot=radio-dot]]:shadow-[0_1px_1px_rgb(15_23_42/0.18)]',
    ],
  },
  variants: {
    tone: {
      brand: {
        root: [
          '[--radio-fill:var(--bui-brand)]',
          '[--radio-fill-hover:var(--bui-brand-hover)]',
          '[--radio-fg:var(--bui-brand-fg)]',
          '[--radio-soft:var(--bui-brand-soft)]',
          '[--radio-border:var(--bui-brand-border)]',
          '[--radio-ring:var(--bui-brand-ring)]',
        ],
      },
      neutral: {
        root: [
          '[--radio-fill:var(--bui-neutral)]',
          '[--radio-fill-hover:var(--bui-neutral-hover)]',
          '[--radio-fg:var(--bui-neutral-fg)]',
          '[--radio-soft:var(--bui-neutral-soft)]',
          '[--radio-border:var(--bui-neutral-border)]',
          '[--radio-ring:var(--bui-neutral-ring)]',
        ],
      },
      danger: {
        root: [
          '[--radio-fill:var(--bui-danger)]',
          '[--radio-fill-hover:var(--bui-danger-hover)]',
          '[--radio-fg:var(--bui-danger-fg)]',
          '[--radio-soft:var(--bui-danger-soft)]',
          '[--radio-border:var(--bui-danger-border)]',
          '[--radio-ring:var(--bui-danger-ring)]',
        ],
      },
    },
    size: {
      sm: {
        root: 'size-4 [--radio-dot-size:0.375rem]',
      },
      md: {
        root: 'size-4.5 [--radio-dot-size:0.4375rem]',
      },
      lg: {
        root: 'size-5 [--radio-dot-size:0.5rem]',
      },
    },
  },
  defaultVariants: {
    tone: 'brand',
    size: 'md',
  },
});
