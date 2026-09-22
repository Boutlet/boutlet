import { tv } from 'tailwind-variants';

export const progressVariants = tv({
  slots: {
    root: [
      'grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3',
      'text-foreground',
    ],
    label: [
      'col-start-1 row-start-1 min-w-0 truncate font-semibold tracking-[-0.006em] text-foreground',
      'text-[length:var(--progress-label-font-size)]',
    ],
    value: [
      'col-start-2 row-start-1 justify-self-end font-semibold text-muted-foreground tabular-nums',
      'text-[length:var(--progress-value-font-size)]',
      'data-complete:text-(--progress-fill)',
      'transition-colors duration-200 ease-out',
    ],
    track: [
      'col-span-2 col-start-1 row-start-2 h-(--progress-track-size) w-full overflow-hidden rounded-full',
      'bg-(--progress-soft) shadow-[inset_0_1px_2px_rgb(15_23_42/0.14)]',
      'transition-[height,background-color] duration-200 ease-out',
    ],
    indicator: [
      'relative h-full overflow-hidden rounded-[inherit] bg-(--progress-fill)',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]',
      'transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
      "after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:h-1/2 after:bg-white/12 after:content-['']",
      'data-indeterminate:w-2/5 data-indeterminate:animate-[bui-progress-indeterminate_1.4s_cubic-bezier(0.65,0,0.35,1)_infinite]',
      'rtl:data-indeterminate:[animation-direction:reverse]',
      'motion-reduce:transition-none motion-reduce:data-indeterminate:w-full motion-reduce:data-indeterminate:animate-none motion-reduce:data-indeterminate:opacity-60',
    ],
  },
  variants: {
    tone: {
      brand: {
        root: [
          '[--progress-fill:var(--bui-brand)]',
          '[--progress-soft:var(--bui-brand-soft)]',
        ],
      },
      neutral: {
        root: [
          '[--progress-fill:var(--bui-neutral)]',
          '[--progress-soft:var(--bui-neutral-soft)]',
        ],
      },
      success: {
        root: [
          '[--progress-fill:var(--bui-success)]',
          '[--progress-soft:var(--bui-success-soft)]',
        ],
      },
      danger: {
        root: [
          '[--progress-fill:var(--bui-danger)]',
          '[--progress-soft:var(--bui-danger-soft)]',
        ],
      },
      warning: {
        root: [
          '[--progress-fill:var(--bui-warning)]',
          '[--progress-soft:var(--bui-warning-soft)]',
        ],
      },
    },
    size: {
      sm: {
        root: [
          'gap-y-1.5',
          '[--progress-label-font-size:0.75rem]',
          '[--progress-track-size:0.25rem]',
          '[--progress-value-font-size:0.6875rem]',
        ],
      },
      md: {
        root: [
          'gap-y-2',
          '[--progress-label-font-size:0.875rem]',
          '[--progress-track-size:0.5rem]',
          '[--progress-value-font-size:0.75rem]',
        ],
      },
      lg: {
        root: [
          'gap-y-2.5',
          '[--progress-label-font-size:0.875rem]',
          '[--progress-track-size:0.75rem]',
          '[--progress-value-font-size:0.875rem]',
        ],
      },
    },
  },
  defaultVariants: {
    tone: 'brand',
    size: 'md',
  },
});
