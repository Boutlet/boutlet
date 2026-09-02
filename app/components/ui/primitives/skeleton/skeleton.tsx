import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { skeletonVariants } from './skeleton.variants';

export type SkeletonProps = React.ComponentProps<'div'> &
  VariantProps<typeof skeletonVariants>;

export function Skeleton({
  'aria-hidden': ariaHidden = true,
  className,
  motion,
  radius,
  ...props
}: SkeletonProps) {
  return (
    <div
      {...props}
      aria-hidden={ariaHidden}
      data-slot="skeleton"
      data-motion={motion ?? 'shimmer'}
      data-radius={radius ?? 'md'}
      className={skeletonVariants({ className, motion, radius })}
    />
  );
}
