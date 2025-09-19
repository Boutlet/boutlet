import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { Skeleton } from './skeleton';

interface Props {
  src: string;
  alt?: string;
  lazy?: boolean;
  className?: string;
}

export default function LazyImage({ src, alt, className, lazy = true }: Props) {
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setIsLoaded(false);
    const imgElement = imgRef.current;
    if (imgElement) {
      if (imgElement.complete && imgElement.naturalWidth > 0) {
        setIsLoaded(true);
      } else {
        imgElement.onload = () => setIsLoaded(true);
        imgElement.onerror = () => setIsLoaded(true);
      }
    }
    return () => {
      if (imgElement) {
        imgElement.onload = null;
        imgElement.onerror = null;
      }
    };
  }, [src]);

  return (
    <div className={cn('lazy-image', className)}>
      {!isLoaded && <Skeleton className="h-full w-full" />}
      <img ref={imgRef} src={src} alt={alt} loading={lazy ? 'lazy' : 'eager'} />
    </div>
  );
}
