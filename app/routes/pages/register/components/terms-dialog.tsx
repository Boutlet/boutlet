import { useEffect, useRef } from 'react';

import { Dialog, DialogContent } from '~/components/ui/dialog';
import { scrollToTopInstant } from '~/lib/scroll';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children?: React.ReactNode;
  className?: string;
}

export default function TermsDialog({ open, onOpenChange, className, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // 오픈시 스크롤 최상단으로
  useEffect(() => {
    if (open && ref.current) {
      scrollToTopInstant(ref.current);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100vh-4rem)] w-full sm:max-h-150 sm:max-w-150 lg:max-h-175 lg:max-w-200',
          className,
        )}
      >
        <div ref={ref} className="h-full overflow-auto lg:p-4">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
