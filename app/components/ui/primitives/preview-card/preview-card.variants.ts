import { tv } from 'tailwind-variants';

export const previewCardVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-60',
    trigger: [
      'rounded-[0.25rem] text-brand-text underline decoration-brand-border decoration-1 underline-offset-3 outline-none',
      'transition-[color,text-decoration-color,box-shadow] duration-150 ease-out',
      'hover:decoration-current data-popup-open:decoration-current',
      'focus-visible:no-underline focus-visible:ring-[3px] focus-visible:ring-brand-ring',
    ],
    backdrop: 'fixed inset-0 z-0 bg-transparent',
    positioner: [
      'z-10 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) outline-none',
      'transition-[top,left,right,bottom,transform] duration-200 ease-out',
      'data-anchor-hidden:hidden data-instant:transition-none',
      'motion-reduce:transition-none',
    ],
    popup: [
      'relative isolate box-border flex h-[var(--popup-height,auto)] w-[var(--popup-width,20rem)]',
      'max-w-(--available-width) origin-(--transform-origin) flex-col gap-3 rounded-[0.875rem] border p-3',
      'text-foreground outline-none',
      'transition-[width,height,scale,opacity,box-shadow] duration-150 ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-instant:transition-none motion-reduce:transition-none',
    ],
    arrow: [
      'pointer-events-none z-1 flex h-1.5 w-3 text-(--preview-card-bg)',
      'after:absolute after:top-full after:left-0 after:h-0.5 after:w-full after:bg-(--preview-card-bg) after:content-["_"]',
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
      raised: {
        popup: [
          'border-border bg-surface-raised',
          '[--preview-card-bg:var(--bui-surface-raised)] [--preview-card-outline:var(--bui-border)]',
          'shadow-[0_18px_48px_-16px_rgb(15_23_42/0.32),0_4px_14px_-8px_rgb(15_23_42/0.2),inset_0_1px_0_rgb(255_255_255/0.5)]',
        ],
      },
      soft: {
        popup: [
          'border-border-strong bg-surface',
          '[--preview-card-bg:var(--bui-surface)] [--preview-card-outline:var(--bui-border-strong)]',
          'shadow-[0_16px_40px_-20px_rgb(15_23_42/0.3),inset_0_1px_0_rgb(255_255_255/0.35)]',
        ],
      },
    },
  },
  defaultVariants: {
    appearance: 'raised',
  },
});
