import { useState } from 'react';
import { RiQuestionLine } from 'react-icons/ri';

import { cn } from '~/lib/utils';

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

interface Props {
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

export const QuestionTooltip = ({ children, className, contentClassName }: Props) => {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        delay={150}
        render={(props) => (
          <RiQuestionLine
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
