import { tv } from 'tailwind-variants';

export const alertDialogVariants = tv({
  slots: {
    portal: 'fixed inset-x-0 top-0 isolate z-70',
    backdrop: [
      'fixed inset-0 z-0 min-h-dvh bg-black/45 backdrop-blur-[2px]',
      'transition-opacity duration-200 ease-out',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
      'supports-[-webkit-touch-callout:none]:absolute dark:bg-black/65',
      'motion-reduce:transition-none',
    ],
    viewport: [
      'fixed inset-0 z-10 flex min-h-dvh w-full items-start justify-center overflow-y-auto p-4 t:p-6',
      'supports-[-webkit-touch-callout:none]:absolute',
    ],
    popup: [
      'relative isolate my-auto flex w-full flex-col overflow-hidden border text-foreground outline-none',
      'rounded-[1.25rem] px-5 py-5 t:px-6 t:py-6',
      '[--dialog-popup-padding:1.25rem] t:[--dialog-popup-padding:1.5rem]',
      'before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-(--alert-dialog-accent)',
      'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-black/8 after:opacity-0',
      'transition-[translate,scale,opacity,box-shadow] duration-180 ease-out',
      'after:transition-opacity after:duration-180 after:ease-out',
      'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
      'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
      'data-nested-dialog-open:translate-y-[calc(1rem*var(--nested-dialogs))]',
      'data-nested-dialog-open:scale-[calc(1-0.04*var(--nested-dialogs))]',
      'data-nested-dialog-open:after:opacity-100',
      'focus-visible:ring-[3px] focus-visible:ring-(--alert-dialog-ring)',
      'motion-reduce:transition-none motion-reduce:after:transition-none',
    ],
    header: 'flex items-start gap-3.5 text-left',
    icon: [
      'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[0.8125rem]',
      'border border-(--alert-dialog-border) bg-(--alert-dialog-soft) text-(--alert-dialog-text)',
      '[&_svg]:size-5 [&_svg]:shrink-0',
    ],
    heading: 'min-w-0 flex-1 space-y-1.5',
    title: 'text-lg leading-6 font-bold tracking-[-0.02em] text-foreground',
    description: 'text-sm leading-5.5 text-muted-foreground',
    footer: [
      // A sticky footer stops above the popup's padding; extend its paint to the clipped edge.
      '[&.sticky]:bg-(--dialog-popup-surface)',
      '[&.sticky]:after:pointer-events-none [&.sticky]:after:absolute [&.sticky]:after:inset-x-0',
      '[&.sticky]:after:top-full [&.sticky]:after:h-(--dialog-popup-padding) [&.sticky]:after:bg-inherit',
      'mt-6 flex flex-col-reverse gap-2.5',
      't:flex-row t:items-center t:justify-end',
    ],
  },
  variants: {
    appearance: {
      raised: {
        popup: [
          'border-border bg-surface-raised [--dialog-popup-surface:var(--bui-surface-raised)]',
          'shadow-[0_28px_80px_-24px_rgb(15_23_42/0.42),0_10px_28px_-18px_rgb(15_23_42/0.28),inset_0_1px_0_rgb(255_255_255/0.5)]',
        ],
      },
      soft: {
        popup: [
          'border-border-strong bg-surface [--dialog-popup-surface:var(--bui-surface)]',
          'shadow-[0_22px_64px_-30px_rgb(15_23_42/0.35),inset_0_1px_0_rgb(255_255_255/0.35)]',
        ],
      },
    },
    tone: {
      neutral: {
        popup: [
          '[--alert-dialog-accent:var(--bui-neutral)]',
          '[--alert-dialog-soft:var(--bui-neutral-soft)]',
          '[--alert-dialog-text:var(--bui-neutral-text)]',
          '[--alert-dialog-border:var(--bui-neutral-border)]',
          '[--alert-dialog-ring:var(--bui-neutral-ring)]',
        ],
      },
      success: {
        popup: [
          '[--alert-dialog-accent:var(--bui-success)]',
          '[--alert-dialog-soft:var(--bui-success-soft)]',
          '[--alert-dialog-text:var(--bui-success-text)]',
          '[--alert-dialog-border:var(--bui-success-border)]',
          '[--alert-dialog-ring:var(--bui-success-ring)]',
        ],
      },
      brand: {
        popup: [
          '[--alert-dialog-accent:var(--bui-brand)]',
          '[--alert-dialog-soft:var(--bui-brand-soft)]',
          '[--alert-dialog-text:var(--bui-brand-text)]',
          '[--alert-dialog-border:var(--bui-brand-border)]',
          '[--alert-dialog-ring:var(--bui-brand-ring)]',
        ],
      },
      danger: {
        popup: [
          '[--alert-dialog-accent:var(--bui-danger)]',
          '[--alert-dialog-soft:var(--bui-danger-soft)]',
          '[--alert-dialog-text:var(--bui-danger-text)]',
          '[--alert-dialog-border:var(--bui-danger-border)]',
          '[--alert-dialog-ring:var(--bui-danger-ring)]',
        ],
      },
    },
    size: {
      sm: { popup: 'max-w-sm' },
      md: { popup: 'max-w-lg' },
      lg: { popup: 'max-w-2xl' },
    },
  },
  defaultVariants: {
    appearance: 'raised',
    tone: 'neutral',
    size: 'md',
  },
});
