import { Meter as BaseMeter } from '@base-ui/react/meter';
import * as React from 'react';

import { cn } from '~/lib/utils';

function Meter({
  className,
  indicatorClassName,
  children,
  ...props
}: React.ComponentProps<typeof BaseMeter.Root> & { indicatorClassName?: string }) {
  return (
    <BaseMeter.Root
      data-slot="meter"
      className={cn('w-full space-y-1.5', className)}
      {...props}
    >
      {children}
      <BaseMeter.Track
        data-slot="meter-track"
        className={cn('h-2 w-full overflow-hidden rounded-xs bg-primary/20', className)}
        {...props}
      >
        <BaseMeter.Indicator
          data-slot="meter-indicator"
          className={cn('bg-primary', indicatorClassName)}
        />
      </BaseMeter.Track>
    </BaseMeter.Root>
  );
}

function MeterLabel({
  className,
  ...props
}: React.ComponentProps<typeof BaseMeter.Label>) {
  return (
    <BaseMeter.Label
      data-slot="meter-label"
      className={cn('text-sm font-medium', className)}
      {...props}
    />
  );
}

function MeterValue({
  className,
  ...props
}: React.ComponentProps<typeof BaseMeter.Value>) {
  return (
    <BaseMeter.Value
      data-slot="meter-value"
      className={cn('text-sm', className)}
      {...props}
    />
  );
}

export { Meter, MeterLabel, MeterValue };
