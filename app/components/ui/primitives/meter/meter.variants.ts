import { tv } from 'tailwind-variants';

export const meterVariants = tv({
  slots: {
    root: [
      'grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3',
      'text-foreground',
    ],
    label: [
      'col-start-1 row-start-1 min-w-0 truncate font-semibold tracking-[-0.006em] text-foreground',
      'text-[length:var(--meter-label-font-size)]',
    ],
    value: [
      'col-start-2 row-start-1 justify-self-end font-semibold text-muted-foreground tabular-nums',
      'text-[length:var(--meter-value-font-size)]',
    ],
    track: [
      'col-span-2 col-start-1 row-start-2 h-(--meter-track-size) w-full overflow-hidden rounded-full',
      'bg-(--meter-soft) shadow-[inset_0_1px_2px_rgb(15_23_42/0.14)]',
      'transition-[height,background-color] duration-200 ease-out',
    ],
    indicator: [
      'relative h-full overflow-hidden rounded-[inherit] bg-(--meter-fill)',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]',
      'transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
      "after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:h-1/2 after:bg-white/12 after:content-['']",
      'motion-reduce:transition-none',
    ],
  },
  variants: {
    tone: {
      brand: {
        root: ['[--meter-fill:var(--bui-brand)]', '[--meter-soft:var(--bui-brand-soft)]'],
      },
      neutral: {
        root: [
          '[--meter-fill:var(--bui-neutral)]',
          '[--meter-soft:var(--bui-neutral-soft)]',
        ],
      },
      success: {
        root: [
          '[--meter-fill:var(--bui-success)]',
          '[--meter-soft:var(--bui-success-soft)]',
        ],
      },
      danger: {
        root: [
          '[--meter-fill:var(--bui-danger)]',
          '[--meter-soft:var(--bui-danger-soft)]',
        ],
      },
      warning: {
        root: [
          '[--meter-fill:var(--bui-warning)]',
          '[--meter-soft:var(--bui-warning-soft)]',
        ],
      },
    },
    size: {
      sm: {
        root: [
          'gap-y-1.5',
          '[--meter-label-font-size:0.75rem]',
          '[--meter-track-size:0.25rem]',
          '[--meter-value-font-size:0.6875rem]',
        ],
      },
      md: {
        root: [
          'gap-y-2',
          '[--meter-label-font-size:0.875rem]',
          '[--meter-track-size:0.5rem]',
          '[--meter-value-font-size:0.75rem]',
        ],
      },
      lg: {
        root: [
          'gap-y-2.5',
          '[--meter-label-font-size:0.875rem]',
          '[--meter-track-size:0.75rem]',
          '[--meter-value-font-size:0.875rem]',
        ],
      },
    },
  },
  defaultVariants: {
    tone: 'brand',
    size: 'md',
  },
});
