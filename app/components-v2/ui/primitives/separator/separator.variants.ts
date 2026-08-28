import { tv } from 'tailwind-variants';

export const separatorVariants = tv({
  base: 'shrink-0 bg-border',
  variants: {
    orientation: {
      horizontal: 'h-px w-full',
      vertical: 'h-auto w-px self-stretch',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
});
