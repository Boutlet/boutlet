import { Dialog, DialogContent } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'terms' | 'privacy';
  className?: string;
}

export default function TermsDialog({ open, onOpenChange, type, className }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100vh-4rem)] w-full px-2 sm:max-h-150 sm:max-w-150',
          className,
        )}
      >
        {type === 'terms' ? 'terms' : 'privacy'}
      </DialogContent>
    </Dialog>
  );
}
