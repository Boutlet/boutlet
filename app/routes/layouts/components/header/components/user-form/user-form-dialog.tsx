import { Dialog, DialogContent } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export default function UserFormDialog({
  open,
  onOpenChange,
  children,
  className,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100dvh-6rem)] w-full px-2 sm:max-h-150 sm:max-w-124 sm:pt-8 sm:pb-6',
          className,
        )}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
