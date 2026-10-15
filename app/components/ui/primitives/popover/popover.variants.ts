import { tv } from 'tailwind-variants';

export const popoverVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-60',
    backdrop: [
      'fixed inset-0 z-0 min-h-dvh bg-black/20 backdrop-blur-[1px]',
      'transition-opacity duration-150 ease-out',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      'supports-[-webkit-touch-callout:none]:absolute dark:bg-black/45',
      'motion-reduce:transition-none',
    ],
    positioner: [
      'z-10 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) outline-none',
      'transition-[top,left,right,bottom,transform] duration-200 ease-out',
      'data-anchor-hidden:hidden data-instant:transition-none',
      'motion-reduce:transition-none',
    ],
    popup: [
      'relative isolate box-border flex h-[var(--popup-height,auto)] w-[var(--popup-width,18rem)]',
      'max-w-(--available-width) origin-(--transform-origin) flex-col gap-4 rounded-[0.875rem] border p-4',
      'text-foreground outline-none',
      'transition-[width,height,scale,opacity,box-shadow] duration-150 ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-instant:transition-none motion-reduce:transition-none',
      'focus-visible:ring-[3px] focus-visible:ring-ring',
    ],
    arrow: [
      'pointer-events-none z-1 flex h-1.5 w-3 text-(--popover-bg)',
      'after:absolute after:top-full after:left-0 after:h-0.5 after:w-full after:bg-(--popover-bg) after:content-["_"]',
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
    header: 'flex min-w-0 flex-col gap-1.5 pr-8 text-left',
    title: 'text-sm leading-5 font-bold tracking-[-0.012em] text-foreground',
    description: 'text-sm leading-5 text-muted-foreground',
    body: 'min-w-0 text-sm leading-5.5 text-foreground',
    footer: 'flex flex-col-reverse gap-2 t:flex-row t:items-center t:justify-end',
    closeButton: [
      'absolute top-2.5 right-2.5 z-10 inline-flex size-8 items-center justify-center rounded-[0.625rem]',
      'border border-transparent bg-transparent text-muted-foreground outline-none',
      'transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground active:scale-[0.96] active:bg-neutral-soft-hover',
      'focus-visible:ring-[3px] focus-visible:ring-ring',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:size-4 [&_svg]:shrink-0',
    ],
  },
  variants: {
    appearance: {
      raised: {
        popup: [
          'border-border bg-surface-raised',
          '[--popover-bg:var(--bui-surface-raised)] [--popover-outline:var(--bui-border)]',
          'shadow-[0_18px_48px_-16px_rgb(15_23_42/0.32),0_4px_14px_-8px_rgb(15_23_42/0.2),inset_0_1px_0_rgb(255_255_255/0.5)]',
        ],
      },
      soft: {
        popup: [
          'border-border-strong bg-surface',
          '[--popover-bg:var(--bui-surface)] [--popover-outline:var(--bui-border-strong)]',
          'shadow-[0_16px_40px_-20px_rgb(15_23_42/0.3),inset_0_1px_0_rgb(255_255_255/0.35)]',
        ],
      },
    },
  },
  defaultVariants: {
    appearance: 'raised',
  },
});
