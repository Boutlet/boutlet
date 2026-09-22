import { tv } from 'tailwind-variants';

export const checkboxGroupVariants = tv({
  base: [
    'grid w-full min-w-0 gap-2 text-foreground outline-none',
    'data-disabled:cursor-not-allowed data-disabled:opacity-55',
  ],
});
