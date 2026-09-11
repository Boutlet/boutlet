import { tv } from 'tailwind-variants';

export const sliderVariants = tv({
  slots: {
    root: [
      'grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1',
      'data-[orientation=vertical]:w-fit data-[orientation=vertical]:grid-cols-[auto_auto]',
      'data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:[--slider-border:var(--bui-danger-border)]',
      'data-invalid:[--slider-fill:var(--bui-danger)]',
      'data-invalid:[--slider-fill-hover:var(--bui-danger-hover)]',
      'data-invalid:[--slider-ring:var(--bui-danger-ring)]',
      'data-invalid:[--slider-soft:var(--bui-danger-soft)]',
    ],
    label: [
      'min-w-0 text-sm font-semibold tracking-[-0.006em] text-foreground',
      'data-disabled:opacity-70',
    ],
    value: [
      'justify-self-end text-xs font-semibold text-muted-foreground tabular-nums',
      'data-disabled:opacity-70',
    ],
    control: [
      'relative col-span-2 flex cursor-pointer touch-none items-center outline-none select-none',
      'data-[orientation=horizontal]:w-full data-[orientation=horizontal]:py-(--slider-hit-padding)',
      'data-[orientation=vertical]:h-40 data-[orientation=vertical]:w-auto data-[orientation=vertical]:justify-self-center data-[orientation=vertical]:px-(--slider-hit-padding)',
      'data-dragging:cursor-grabbing',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed',
    ],
    track: [
      'relative grow rounded-full bg-(--slider-soft)',
      'shadow-[inset_0_1px_2px_rgb(15_23_42/0.14)]',
      'transition-[background-color,opacity] duration-150 ease-out',
      'data-[orientation=horizontal]:h-(--slider-track-size) data-[orientation=horizontal]:w-full',
      'data-[orientation=vertical]:h-full data-[orientation=vertical]:w-(--slider-track-size)',
    ],
    indicator: [
      'rounded-[inherit] bg-(--slider-fill)',
      'transition-[background-color] duration-150 ease-out',
    ],
    thumb: [
      'relative flex size-(--slider-thumb-size) shrink-0 items-center justify-center rounded-full',
      'border border-(--slider-border) bg-surface-raised',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.65),0_2px_6px_rgb(15_23_42/0.2)]',
      'outline-none select-none',
      'transition-[border-color,box-shadow,transform] duration-150 ease-out',
      "after:pointer-events-none after:block after:size-(--slider-thumb-dot-size) after:rounded-full after:bg-(--slider-fill) after:content-['']",
      'hover:scale-105 hover:border-(--slider-fill-hover)',
      'data-dragging:scale-110 data-dragging:border-(--slider-fill-hover)',
      'has-[:focus-visible]:border-(--slider-fill)',
      'has-[:focus-visible]:ring-[4px] has-[:focus-visible]:ring-(--slider-ring)',
      'data-disabled:pointer-events-none',
    ],
  },
  variants: {
    tone: {
      brand: {
        root: [
          '[--slider-fill:var(--bui-brand)]',
          '[--slider-fill-hover:var(--bui-brand-hover)]',
          '[--slider-soft:var(--bui-brand-soft)]',
          '[--slider-border:var(--bui-brand-border)]',
          '[--slider-ring:var(--bui-brand-ring)]',
        ],
      },
      neutral: {
        root: [
          '[--slider-fill:var(--bui-neutral)]',
          '[--slider-fill-hover:var(--bui-neutral-hover)]',
          '[--slider-soft:var(--bui-neutral-soft)]',
          '[--slider-border:var(--bui-neutral-border)]',
          '[--slider-ring:var(--bui-neutral-ring)]',
        ],
      },
      success: {
        root: [
          '[--slider-fill:var(--bui-success)]',
          '[--slider-fill-hover:var(--bui-success-hover)]',
          '[--slider-soft:var(--bui-success-soft)]',
          '[--slider-border:var(--bui-success-border)]',
          '[--slider-ring:var(--bui-success-ring)]',
        ],
      },
      danger: {
        root: [
          '[--slider-fill:var(--bui-danger)]',
          '[--slider-fill-hover:var(--bui-danger-hover)]',
          '[--slider-soft:var(--bui-danger-soft)]',
          '[--slider-border:var(--bui-danger-border)]',
          '[--slider-ring:var(--bui-danger-ring)]',
        ],
      },
      warning: {
        root: [
          '[--slider-fill:var(--bui-warning)]',
          '[--slider-fill-hover:var(--bui-warning-hover)]',
          '[--slider-soft:var(--bui-warning-soft)]',
          '[--slider-border:var(--bui-warning-border)]',
          '[--slider-ring:var(--bui-warning-ring)]',
        ],
      },
    },
    size: {
      sm: {
        root: [
          '[--slider-hit-padding:0.5rem]',
          '[--slider-thumb-dot-size:0.25rem]',
          '[--slider-thumb-size:0.875rem]',
          '[--slider-track-size:0.25rem]',
        ],
      },
      md: {
        root: [
          '[--slider-hit-padding:0.625rem]',
          '[--slider-thumb-dot-size:0.3125rem]',
          '[--slider-thumb-size:1.125rem]',
          '[--slider-track-size:0.375rem]',
        ],
      },
      lg: {
        root: [
          '[--slider-hit-padding:0.75rem]',
          '[--slider-thumb-dot-size:0.375rem]',
          '[--slider-thumb-size:1.375rem]',
          '[--slider-track-size:0.5rem]',
        ],
      },
    },
  },
  defaultVariants: {
    tone: 'brand',
    size: 'md',
  },
});
