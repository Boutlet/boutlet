import { tv } from 'tailwind-variants';

export const skeletonVariants = tv({
  base: [
    'relative isolate block overflow-hidden bg-muted select-none',
    'before:pointer-events-none before:absolute before:inset-0',
  ],
  variants: {
    motion: {
      shimmer: [
        'before:-translate-x-full before:animate-[bui-skeleton-shimmer_1.6s_ease-in-out_infinite]',
        'before:bg-linear-to-r before:from-transparent before:via-white/55 before:to-transparent',
        'motion-reduce:before:hidden motion-reduce:before:animate-none dark:before:via-white/8',
      ],
      pulse: 'animate-pulse before:hidden motion-reduce:animate-none',
      none: 'before:hidden',
    },
    radius: {
      none: 'rounded-none',
      sm: 'rounded-[0.375rem]',
      md: 'rounded-[0.625rem]',
      lg: 'rounded-[0.875rem]',
      full: 'rounded-full',
    },
  },
  defaultVariants: {
    motion: 'shimmer',
    radius: 'md',
  },
});
