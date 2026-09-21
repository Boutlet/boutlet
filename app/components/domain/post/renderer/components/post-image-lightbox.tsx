import { type RefObject, useRef, useState } from 'react';

import { LazyImage, type LazyImageStatus } from '~/components/ui/patterns/lazy-image';
import { Dialog, DialogContent } from '~/components/ui/primitives/dialog';

type PostImageLightboxProps = {
  src: string;
  alt: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
};

export function PostImageLightbox({
  src,
  alt,
  open,
  onOpenChange,
  returnFocus,
}: PostImageLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [status, setStatus] = useState<LazyImageStatus>('loading');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-label="이미지 확대"
        initialFocus={closeButtonRef}
        finalFocus={returnFocus}
        backdropProps={{ className: 'bg-black/90 backdrop-blur-none dark:bg-black/90' }}
        viewportProps={{ className: 'p-0 t:p-0' }}
        closeButtonProps={{
          ref: closeButtonRef,
          label: '이미지 닫기',
          className:
            'top-4 right-4 size-14 rounded-full text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white [&_svg]:size-8',
        }}
        className="m-0 h-dvh max-w-none items-center justify-center gap-0 rounded-none border-0 bg-transparent p-0 px-0 shadow-none data-ending-style:scale-100 data-starting-style:scale-100 t:p-6"
        onClick={(event) => {
          event.stopPropagation();
          if (event.target === event.currentTarget) onOpenChange(false);
        }}
      >
        <LazyImage
          src={src}
          alt={alt}
          lazy={false}
          draggable={false}
          onStatusChange={setStatus}
          className="w-full max-w-none shrink-0 t:max-w-full"
          imageClassName="h-auto max-h-[calc(100dvh-8rem)] w-full max-w-none object-contain t:w-auto t:max-w-full"
          errorFallback={false}
        />
        {status === 'error' && (
          <p role="status" className="text-sm text-white">
            원본 이미지를 불러올 수 없습니다.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
