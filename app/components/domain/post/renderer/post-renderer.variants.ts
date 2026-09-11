import { tv } from 'tailwind-variants';

export const postDocumentVariants = tv({
  base: 'relative w-full min-w-0 wrap-break-word text-foreground',
  variants: {
    variant: {
      article: 'text-base leading-7',
      feed: 'text-[15px] leading-6',
    },
  },
  defaultVariants: { variant: 'article' },
});
