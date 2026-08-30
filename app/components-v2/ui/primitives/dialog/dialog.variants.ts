import { tv } from 'tailwind-variants';

export const dialogVariants = tv({
  slots: {
    backdrop: [
      'fixed inset-0 z-70 min-h-dvh bg-black/40 backdrop-blur-[2px]',
      'transition-opacity duration-200 ease-out',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      'supports-[-webkit-touch-callout:none]:absolute dark:bg-black/65',
      'motion-reduce:transition-none',
    ],
    viewport: [
      'fixed inset-0 z-70 flex min-h-dvh w-full items-start justify-center overflow-y-auto p-4 t:p-6',
      'supports-[-webkit-touch-callout:none]:absolute',
    ],
    popup: [
      'relative isolate my-auto flex w-full flex-col gap-5 overflow-hidden border text-foreground outline-none',
      'rounded-[1.25rem] px-5 py-5 t:px-6 t:py-6',
      'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-(--dialog-accent)',
      'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-black/8 after:opacity-0',
      'transition-[translate,scale,opacity,box-shadow] duration-180 ease-out',
      'after:transition-opacity after:duration-180 after:ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-nested-dialog-open:translate-y-[calc(1rem*var(--nested-dialogs))]',
      'data-nested-dialog-open:scale-[calc(1-0.04*var(--nested-dialogs))]',
      'data-nested-dialog-open:after:opacity-100',
      'focus-visible:ring-[3px] focus-visible:ring-(--dialog-ring)',
      'motion-reduce:transition-none motion-reduce:after:transition-none',
    ],
    header: 'flex min-w-0 flex-col gap-1.5 pr-10 text-left',
    title: 'text-lg leading-6 font-bold tracking-[-0.02em] text-foreground',
    description: 'text-sm leading-5.5 text-muted-foreground',
    body: 'min-w-0 text-sm leading-6 text-foreground',
    footer: [
      'mt-1 flex flex-col-reverse gap-2.5',
      't:flex-row t:items-center t:justify-end',
    ],
    closeButton: [
      'absolute top-4 right-4 z-10 inline-flex size-8 items-center justify-center rounded-[0.625rem]',
      'border border-transparent bg-transparent text-muted-foreground outline-none',
      'transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground active:scale-[0.96] active:bg-neutral-soft-hover',
      'focus-visible:ring-[3px] focus-visible:ring-(--dialog-ring)',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:size-4 [&_svg]:shrink-0',
    ],
  },
  variants: {
    appearance: {
      raised: {
        popup: [
          'border-border bg-surface-raised',
          'shadow-[0_28px_80px_-24px_rgb(15_23_42/0.42),0_10px_28px_-18px_rgb(15_23_42/0.28),inset_0_1px_0_rgb(255_255_255/0.5)]',
        ],
      },
      soft: {
        popup: [
          'border-border-strong bg-surface',
          'shadow-[0_22px_64px_-30px_rgb(15_23_42/0.35),inset_0_1px_0_rgb(255_255_255/0.35)]',
        ],
      },
    },
    tone: {
      neutral: {
        popup: [
          '[--dialog-accent:var(--bui-neutral-border)]',
          '[--dialog-ring:var(--bui-neutral-ring)]',
        ],
      },
      brand: {
        popup: [
          '[--dialog-accent:var(--bui-brand)]',
          '[--dialog-ring:var(--bui-brand-ring)]',
        ],
      },
      danger: {
        popup: [
          '[--dialog-accent:var(--bui-danger)]',
          '[--dialog-ring:var(--bui-danger-ring)]',
        ],
      },
    },
    size: {
      sm: { popup: 'max-w-sm' },
      md: { popup: 'max-w-lg' },
      lg: { popup: 'max-w-2xl' },
      full: {
        popup: 'min-h-[calc(100dvh-2rem)] max-w-none t:min-h-[calc(100dvh-3rem)]',
      },
    },
  },
  defaultVariants: {
    appearance: 'raised',
    tone: 'neutral',
    size: 'md',
  },
});
