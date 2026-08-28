import { Separator as BaseSeparator } from '@base-ui/react/separator';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { separatorVariants } from './separator.variants';

export type SeparatorProps = Omit<BaseSeparator.Props, 'orientation'> &
  VariantProps<typeof separatorVariants>;

export function Separator({
  className,
  orientation = 'horizontal',
  ...props
}: SeparatorProps) {
  return (
    <BaseSeparator
      {...props}
      data-slot="separator"
      orientation={orientation}
      className={mergeStateClassName<BaseSeparator.State>(
        separatorVariants({ orientation }),
        className,
      )}
    />
  );
}
