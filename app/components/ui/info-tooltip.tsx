import { useState } from 'react';
import { LuInfo } from 'react-icons/lu';

import { cn } from '~/lib/utils';

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

interface Props {
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

export const InfoTooltip = ({ children, className, contentClassName }: Props) => {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        delay={150}
        render={(props) => (
          <LuInfo
            className={cn('hidden lg:inline-block', className)}
            onClick={() => setOpen(!open)}
            {...props}
          />
        )}
      />
      <TooltipContent className={cn('p-4 text-sm', contentClassName)}>
        {children}
      </TooltipContent>
    </Tooltip>
  );
};
