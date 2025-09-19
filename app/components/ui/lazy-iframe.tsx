import { useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { Skeleton } from './skeleton';

interface Props {
  src: string;
  title?: string;
  className?: string;
}

export default function LazyIframe({ src, title, className }: Props) {
  const [isLoaded, setIsLoaded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleLoad = () => {
    setIsLoaded(true);
  };

  return (
    <div className={cn('lazy-image', className)}>
      {!isLoaded && <Skeleton className="h-full w-full" />}
      <iframe
        ref={iframeRef}
        src={src}
        title={title}
        sandbox="allow-scripts allow-same-origin"
        loading="lazy"
        onLoad={handleLoad}
        style={{ pointerEvents: 'none' }}
      />
    </div>
  );
}
