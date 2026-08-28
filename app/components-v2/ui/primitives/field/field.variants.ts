import { tv } from 'tailwind-variants';

export const fieldVariants = tv({
  slots: {
    root: 'grid w-full min-w-0 gap-1.5',
    label: [
      'w-fit text-xs leading-5 font-semibold tracking-[-0.006em] text-foreground',
      'transition-colors duration-150',
      'data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:text-danger-text',
    ],
    description: ['text-xs leading-5 text-muted-foreground', 'data-disabled:opacity-45'],
    error: [
      'text-xs leading-5 font-medium text-danger-text',
      'transition-opacity duration-150 ease-out',
      'data-disabled:opacity-45',
      'data-ending-style:opacity-0 data-starting-style:opacity-0',
    ],
    item: 'grid min-w-0 gap-1.5',
  },
});
