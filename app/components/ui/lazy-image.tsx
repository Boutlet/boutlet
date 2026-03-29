import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { Skeleton } from './skeleton';

interface Props {
  src: string;
  alt?: string;
  lazy?: boolean;
  fallback?: React.ReactNode;
  className?: string;
  loadedClassName?: string;
  imageClassName?: string;
}

export default function LazyImage({
  src,
  alt,
  lazy = true,
  fallback,
  className,
  loadedClassName,
  imageClassName,
}: Props) {
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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
    <div
      className={cn(
        'lazy-image aspect-square',
        className,
        loadedClassName && { [loadedClassName]: isLoaded },
      )}
    >
      {!isLoaded && (fallback || <Skeleton className="h-full w-full" />)}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : 'eager'}
        className={cn('h-full w-full', imageClassName)}
      />
    </div>
  );
}
