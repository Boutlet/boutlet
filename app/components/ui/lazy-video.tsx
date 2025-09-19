import { useState } from 'react';

import { cn } from '~/lib/utils';

import { Skeleton } from '../ui/skeleton';

interface Props {
  src: string;
  className?: string;
}

export default function LazyVideo({ src, className }: Props) {
  const [isLoaded, setIsLoaded] = useState(false);

  const handleLoad = () => {
    setIsLoaded(true);
  };

  return (
    <div className={cn('lazy-image', className)}>
      {!isLoaded && <Skeleton />}
      <video src={src} autoPlay loop muted playsInline onLoadedData={handleLoad} />
    </div>
  );
}
