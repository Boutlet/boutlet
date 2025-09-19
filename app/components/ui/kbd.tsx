import * as React from 'react';

import { cn } from '~/lib/utils';

function Kbd({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="kbd"
      className={cn(
        'flex h-5 w-5 items-center justify-center rounded-sm border bg-background text-center text-xs font-medium tracking-tight shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
