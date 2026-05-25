import { Sheet } from '~/components/ui/sheet';

import BookmarkSheetContent from './components/bookmark-sheet-content';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

export default function BookmarkSheet({ open, onOpenChange, className }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <BookmarkSheetContent
        open={open}
        onOpenChange={onOpenChange}
        className={className}
      />
    </Sheet>
  );
}
