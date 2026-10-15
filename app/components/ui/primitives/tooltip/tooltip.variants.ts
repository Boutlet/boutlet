import { tv } from 'tailwind-variants';

export const tooltipVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-60',
    positioner: [
      'z-10 max-w-(--available-width) outline-none',
      'transition-[top,left,right,bottom,transform] duration-200 ease-out',
      'data-anchor-hidden:hidden data-instant:transition-none',
      'motion-reduce:transition-none',
    ],
    popup: [
      'relative isolate w-max max-w-[min(20rem,var(--available-width))]',
      'origin-(--transform-origin) rounded-[0.625rem] border border-(--tooltip-outline)',
      'bg-(--tooltip-bg) font-medium tracking-[-0.006em] text-balance text-(--tooltip-fg)',
      'shadow-[0_10px_30px_-12px_rgb(15_23_42/0.28),0_2px_6px_-2px_rgb(15_23_42/0.18)]',
      'transition-[width,height,scale,opacity] duration-150 ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-instant:transition-none motion-reduce:transition-none',
    ],
    arrow: [
      'pointer-events-none z-1 flex h-1.5 w-3 text-(--tooltip-bg)',
      'after:absolute after:top-full after:left-0 after:h-0.5 after:w-full after:bg-(--tooltip-bg) after:content-["_"]',
      'data-[side=bottom]:-top-1.5 data-[side=top]:-bottom-1.5',
      'data-[side=left]:-right-2.25 data-[side=left]:rotate-90',
      'data-[side=right]:-left-2.25 data-[side=right]:-rotate-90',
      'data-[side=top]:rotate-180',
      'data-[side=none]:hidden',
    ],
    viewport: [
      'relative h-full w-full overflow-clip',
      '[&_[data-current]]:translate-x-0 [&_[data-current]]:opacity-100',
      '[&_[data-current]]:transition-[translate,opacity] [&_[data-current]]:duration-150 [&_[data-current]]:ease-out',
      '[&_[data-previous]]:absolute [&_[data-previous]]:inset-0',
      '[&_[data-previous]]:translate-x-0 [&_[data-previous]]:opacity-100',
      '[&_[data-previous]]:transition-[translate,opacity] [&_[data-previous]]:duration-150 [&_[data-previous]]:ease-out',
      "data-[activation-direction~='left']:[&_[data-current][data-starting-style]]:-translate-x-1/4",
      "data-[activation-direction~='left']:[&_[data-current][data-starting-style]]:opacity-0",
      "data-[activation-direction~='right']:[&_[data-current][data-starting-style]]:translate-x-1/4",
      "data-[activation-direction~='right']:[&_[data-current][data-starting-style]]:opacity-0",
      "data-[activation-direction~='left']:[&_[data-previous][data-ending-style]]:translate-x-1/4",
      "data-[activation-direction~='left']:[&_[data-previous][data-ending-style]]:opacity-0",
      "data-[activation-direction~='right']:[&_[data-previous][data-ending-style]]:-translate-x-1/4",
      "data-[activation-direction~='right']:[&_[data-previous][data-ending-style]]:opacity-0",
      'data-instant:[&_[data-current]]:transition-none data-instant:[&_[data-previous]]:transition-none',
      'motion-reduce:[&_[data-current]]:transition-none motion-reduce:[&_[data-previous]]:transition-none',
    ],
  },
  variants: {
    appearance: {
      solid: {
        popup: [
          '[--tooltip-bg:var(--tooltip-fill)]',
          '[--tooltip-fg:var(--tooltip-fill-fg)]',
          '[--tooltip-outline:var(--tooltip-fill)]',
        ],
      },
      soft: {
        popup: [
          '[--tooltip-bg:var(--tooltip-soft)]',
          '[--tooltip-fg:var(--tooltip-text)]',
          '[--tooltip-outline:var(--tooltip-border)]',
        ],
      },
    },
    tone: {
      brand: {
        popup: [
          '[--tooltip-fill:var(--bui-brand)]',
          '[--tooltip-fill-fg:var(--bui-brand-fg)]',
          '[--tooltip-soft:var(--bui-brand-soft)]',
          '[--tooltip-text:var(--bui-brand-text)]',
          '[--tooltip-border:var(--bui-brand-border)]',
        ],
      },
      neutral: {
        popup: [
          '[--tooltip-fill:var(--bui-neutral)]',
          '[--tooltip-fill-fg:var(--bui-neutral-fg)]',
          '[--tooltip-soft:var(--bui-neutral-soft)]',
          '[--tooltip-text:var(--bui-neutral-text)]',
          '[--tooltip-border:var(--bui-neutral-border)]',
        ],
      },
      danger: {
        popup: [
          '[--tooltip-fill:var(--bui-danger)]',
          '[--tooltip-fill-fg:var(--bui-danger-fg)]',
          '[--tooltip-soft:var(--bui-danger-soft)]',
          '[--tooltip-text:var(--bui-danger-text)]',
          '[--tooltip-border:var(--bui-danger-border)]',
        ],
      },
      warning: {
        popup: [
          '[--tooltip-fill:var(--bui-warning)]',
          '[--tooltip-fill-fg:var(--bui-warning-fg)]',
          '[--tooltip-soft:var(--bui-warning-soft)]',
          '[--tooltip-text:var(--bui-warning-text)]',
          '[--tooltip-border:var(--bui-warning-border)]',
        ],
      },
    },
    size: {
      sm: {
        popup: 'px-2.5 py-1.5 text-xs leading-4',
      },
      md: {
        popup: 'px-3 py-2 text-[0.8125rem] leading-5',
      },
    },
  },
  defaultVariants: {
    appearance: 'solid',
    tone: 'neutral',
    size: 'sm',
  },
});
