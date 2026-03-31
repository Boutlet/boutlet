import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { Skeleton } from './skeleton';

interface Props {
  src: string;
  alt?: string;
  lazy?: boolean;
  fallback?: React.ReactNode;
  refreshUrl?: () => Promise<void> | void;
  className?: string;
  loadedClassName?: string;
  imageClassName?: string;
}

export default function LazyImage({
  src,
  alt,
  lazy = true,
  fallback,
  refreshUrl,
  className,
  loadedClassName,
  imageClassName,
}: Props) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const refreshedOnceRef = useRef(false);

  useEffect(() => {
    requestAnimationFrame(() => {
      setIsLoaded(false);
      setIsRefreshing(false);
    });
    refreshedOnceRef.current = false;

    const imgElement = imgRef.current;
    if (!imgElement) return;

    if (imgElement.complete && imgElement.naturalWidth > 0) {
      requestAnimationFrame(() => {
        setIsLoaded(true);
      });
      return;
    }

    imgElement.onload = () => {
      setIsLoaded(true);
      setIsRefreshing(false);
    };

    imgElement.onerror = async () => {
      // 이미 한 번 refresh 시도했으면 fallback만 종료
      if (refreshedOnceRef.current || !refreshUrl) {
        setIsLoaded(true);
        setIsRefreshing(false);
        return;
      }

      refreshedOnceRef.current = true;
      setIsRefreshing(true);

      try {
        await refreshUrl();
        // 부모가 src를 갱신하면 useEffect([src])가 다시 돌면서 재시도됨
      } catch (error) {
        console.error('Failed to refresh signed image url:', error);
        setIsLoaded(true);
        setIsRefreshing(false);
      }
    };

    return () => {
      imgElement.onload = null;
      imgElement.onerror = null;
    };
  }, [src, refreshUrl]);

  return (
    <div
      className={cn(
        'lazy-image aspect-square',
        className,
        loadedClassName && { [loadedClassName]: isLoaded },
      )}
    >
      {(!isLoaded || isRefreshing) &&
        (fallback || <Skeleton className="h-full w-full" />)}

      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : 'eager'}
        className={cn('h-full w-full', imageClassName)}
      />

      {isRefreshing ? (
        <div className="sr-only">Refreshing signed image url...</div>
      ) : null}
    </div>
  );
}
