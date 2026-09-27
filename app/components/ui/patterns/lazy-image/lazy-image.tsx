import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { Skeleton } from '~/components/ui/primitives/skeleton';

// Remember successful requests across feed remounts, without retaining image elements
// or bitmaps. This is only a loading hint: the current <img> must still finish loading.
const loadedImageRequests = new Set<string>();
const MAX_LOADED_IMAGE_REQUESTS = 256;

function rememberLoadedImage(requestKey: string) {
  loadedImageRequests.delete(requestKey);
  loadedImageRequests.add(requestKey);
  if (loadedImageRequests.size > MAX_LOADED_IMAGE_REQUESTS) {
    loadedImageRequests.delete(loadedImageRequests.values().next().value!);
  }
}

export type LazyImageStatus = 'loading' | 'refreshing' | 'loaded' | 'error';

export type LazyImageRefreshUrl = (
  failedSrc: string,
  attempt: number,
) => Promise<string | void> | string | void;

export type LazyImageProps = Omit<ComponentProps<'img'>, 'className' | 'src'> & {
  src: string;
  /** Content displayed while the image is loading, such as a BlurHash preview. */
  placeholder?: ReactNode;
  /** Content displayed when loading and all URL refresh attempts fail. */
  errorFallback?: ReactNode;
  /** Refreshes an expired URL. Return a new URL or update `src` in the parent. */
  refreshUrl?: LazyImageRefreshUrl;
  maxRefreshAttempts?: number;
  lazy?: boolean;
  className?: string;
  loadedClassName?: string;
  imageClassName?: string;
  onStatusChange?: (status: LazyImageStatus) => void;
  onRefreshError?: (error: unknown) => void;
};

export function LazyImage(props: LazyImageProps) {
  const sourceKey = `${props.src}\u0000${props.srcSet ?? ''}`;

  return <LazyImageRequest key={sourceKey} {...props} />;
}

function LazyImageRequest({
  src,
  placeholder,
  errorFallback,
  refreshUrl,
  maxRefreshAttempts = 1,
  lazy,
  loading,
  className,
  loadedClassName,
  imageClassName,
  onLoad,
  onError,
  onStatusChange,
  onRefreshError,
  ref,
  alt = '',
  decoding,
  srcSet,
  sizes,
  ...imageProps
}: LazyImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState(src);
  const [status, setStatus] = useState<LazyImageStatus>('loading');
  const [revision, setRevision] = useState(0);
  const effectiveSrcSet = resolvedSrc === src ? srcSet : undefined;
  // Keep signed URLs and responsive/CORS variants distinct; a previous success
  // must not be mistaken for a different resource being available.
  const requestKey = JSON.stringify([
    resolvedSrc,
    effectiveSrcSet ?? '',
    effectiveSrcSet ? (sizes ?? '') : '',
    imageProps.crossOrigin ?? '',
    imageProps.referrerPolicy ?? '',
  ]);
  const wasLoadedBefore = loadedImageRequests.has(requestKey);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const mountedRef = useRef(true);
  const refreshAttemptsRef = useRef(0);
  const handlingFailureRef = useRef(false);

  const setImageRef = useCallback(
    (node: HTMLImageElement | null) => {
      imageRef.current = node;

      if (typeof ref === 'function') {
        const cleanup = ref(node);

        if (node && typeof cleanup === 'function') {
          return () => {
            imageRef.current = null;
            cleanup();
          };
        }

        return cleanup;
      }

      if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  const markLoaded = useCallback(
    (image: HTMLImageElement) => {
      if (
        !mountedRef.current ||
        imageRef.current !== image ||
        !image.complete ||
        image.naturalWidth === 0
      ) {
        return;
      }

      // Do not await decode() here: cached images can already be displayed before
      // the first paint, whereas its promise can keep a placeholder for another frame.
      rememberLoadedImage(requestKey);
      handlingFailureRef.current = false;
      setStatus('loaded');
    },
    [requestKey],
  );

  const handleFailure = useCallback(async () => {
    if (handlingFailureRef.current || !mountedRef.current) return;
    loadedImageRequests.delete(requestKey);

    const nextAttempt = refreshAttemptsRef.current + 1;
    if (!refreshUrl || nextAttempt > Math.max(0, maxRefreshAttempts)) {
      setStatus('error');
      return;
    }

    handlingFailureRef.current = true;
    refreshAttemptsRef.current = nextAttempt;
    setStatus('refreshing');

    try {
      const refreshedSrc = await refreshUrl(resolvedSrc, nextAttempt);
      if (!mountedRef.current) return;

      if (typeof refreshedSrc === 'string' && refreshedSrc.length > 0) {
        setResolvedSrc(refreshedSrc);
      }

      // Remounting also retries when the parent refreshes the resource behind the same URL.
      setRevision((value) => value + 1);
      setStatus('loading');
    } catch (error) {
      if (!mountedRef.current) return;
      setStatus('error');
      onRefreshError?.(error);
    } finally {
      handlingFailureRef.current = false;
    }
  }, [maxRefreshAttempts, onRefreshError, refreshUrl, requestKey, resolvedSrc]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  useLayoutEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      markLoaded(image);
    }
  }, [markLoaded, resolvedSrc, revision]);

  const isLoaded = status === 'loaded';
  const placeholderContent =
    status === 'error'
      ? (errorFallback ??
        placeholder ?? <Skeleton className="h-full w-full" motion="none" />)
      : (placeholder ?? <Skeleton className="h-full w-full" motion="none" />);

  return (
    <div
      aria-busy={status === 'loading' || status === 'refreshing' || undefined}
      data-slot="lazy-image"
      data-status={status}
      className={cn(
        'relative isolate block overflow-hidden',
        className,
        isLoaded && loadedClassName,
      )}
    >
      {!isLoaded && (
        <div
          aria-hidden="true"
          data-slot={status === 'error' ? 'lazy-image-error' : 'lazy-image-placeholder'}
          className="pointer-events-none absolute inset-0"
        >
          {placeholderContent}
        </div>
      )}

      <img
        {...imageProps}
        key={`${resolvedSrc}\u0000${revision}`}
        ref={setImageRef}
        src={resolvedSrc}
        srcSet={effectiveSrcSet}
        sizes={effectiveSrcSet ? sizes : undefined}
        alt={alt}
        decoding={decoding ?? (wasLoadedBefore ? 'sync' : 'auto')}
        loading={
          wasLoadedBefore ? 'eager' : (loading ?? (lazy === false ? 'eager' : 'lazy'))
        }
        onLoad={(event) => {
          markLoaded(event.currentTarget);
          onLoad?.(event);
        }}
        onError={(event) => {
          onError?.(event);
          void handleFailure();
        }}
        className={cn(
          'relative z-1 block h-full w-full',
          // Let the browser paint a cached image even before its load event reaches
          // React. Keep the placeholder underneath in case the cache was evicted.
          !isLoaded && (!wasLoadedBefore || status === 'error') && 'invisible',
          imageClassName,
        )}
      />
    </div>
  );
}
