import { Dialog, DialogContent } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: React.ReactNode;
}

export default function PostEditorDialog({
  open,
  onOpenChange,
  className,
  children,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        showCloseButton={false}
        className={cn('w-full max-w-199.5! p-0', className)}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
