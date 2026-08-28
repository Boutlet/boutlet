import { Switch as BaseSwitch } from '@base-ui/react/switch';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { switchVariants } from './switch.variants';

const styles = switchVariants();

export type SwitchProps = React.ComponentProps<typeof BaseSwitch.Root> &
  VariantProps<typeof switchVariants>;

export function Switch({ children, className, size, tone, ...props }: SwitchProps) {
  return (
    <BaseSwitch.Root
      {...props}
      data-slot="switch"
      className={mergeStateClassName<BaseSwitch.Root.State>(
        switchVariants({ size, tone }).root(),
        className,
      )}
    >
      {children === undefined ? <SwitchThumb /> : children}
    </BaseSwitch.Root>
  );
}

export type SwitchThumbProps = React.ComponentProps<typeof BaseSwitch.Thumb>;

export function SwitchThumb({ className, ...props }: SwitchThumbProps) {
  return (
    <BaseSwitch.Thumb
      {...props}
      data-slot="switch-thumb"
      className={mergeStateClassName<BaseSwitch.Thumb.State>(styles.thumb(), className)}
    />
  );
}
