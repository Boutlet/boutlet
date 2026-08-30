import { tv } from 'tailwind-variants';

import { inputVariants } from '~/components-v2/ui/primitives/input';

export const textAreaVariants = tv({
  extend: inputVariants,
  base: 'h-auto overflow-auto whitespace-pre-wrap',
  variants: {
    controlSize: {
      sm: 'h-auto min-h-20 py-2 leading-5',
      md: 'h-auto min-h-24 py-2.5 leading-5.5',
      lg: 'h-auto min-h-28 py-3 leading-6',
    },
    resize: {
      vertical: 'resize-y',
      horizontal: 'resize-x',
      both: 'resize',
      none: 'resize-none',
    },
  },
  defaultVariants: {
    controlSize: 'md',
    resize: 'vertical',
  },
});
