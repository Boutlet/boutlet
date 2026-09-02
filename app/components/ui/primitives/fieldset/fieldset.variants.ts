import { tv } from 'tailwind-variants';

export const fieldsetVariants = tv({
  slots: {
    root: 'm-0 grid w-full min-w-0 gap-4 border-0 p-0',
    legend: [
      'w-fit text-sm leading-6 font-bold tracking-[-0.012em] text-foreground',
      'transition-colors duration-150',
      'data-disabled:opacity-45',
    ],
  },
});
