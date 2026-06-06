/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import LazyImage from '~/components/ui/lazy-image';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  refreshUrl?: () => Promise<void> | void;
}

export default function ImageFullscreen({ open, onOpenChange, src, refreshUrl }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="fullscreen" showCloseButton={false}>
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              onOpenChange(false);
            }
          }}
          className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenChange(false);
          }}
        >
          <Button
            className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
            variant="ghost"
            size="icon-lg"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </Button>

          <div onClick={(e) => e.stopPropagation()}>
            <LazyImage
              src={src}
              alt="fullscreen"
              className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
              refreshUrl={refreshUrl}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
