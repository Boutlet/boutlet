import { tv } from 'tailwind-variants';

export const toggleGroupVariants = tv({
  base: [
    'group/toggle-group flex w-fit max-w-full items-center outline-none',
    'data-[orientation=horizontal]:flex-row',
    'data-[orientation=vertical]:flex-col',
    'data-disabled:cursor-not-allowed data-disabled:opacity-55',
  ],
  variants: {
    attached: {
      true: [
        'gap-px rounded-[0.8125rem] border border-border bg-surface-raised p-1',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_1px_3px_rgb(15_23_42/0.1)]',
        '[&>[data-slot=toggle]]:border-transparent',
      ],
      false: 'gap-1',
    },
  },
  defaultVariants: {
    attached: true,
  },
});
