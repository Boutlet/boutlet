import { motion } from 'motion/react';
import { Ticker } from 'motion-plus/react';
import { useEffect, useRef, useState } from 'react';

import LogoIcon from '~/components/svg/logo-icon.svg?react';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

interface CollectionTickerProps {
  collections: Collection[];
  setSelected: (collection: Collection | null) => void;
}

export default function CollectionTicker({
  collections,
  setSelected,
}: CollectionTickerProps) {
  return (
    <Ticker
      hoverFactor={0}
      velocity={40}
      items={collections.map((collection, i) => (
        <CollectionItem
          key={i}
          collection={collection}
          onClick={() => setSelected(collection)}
        />
      ))}
    />
  );
}

interface CollectionItemProps {
  collection: Collection;
  onClick: () => void;
}

const CollectionItem = ({ collection, onClick }: CollectionItemProps) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoaded(false);
    const imgElement = imgRef.current;
    if (imgElement) {
      if (imgElement.complete) {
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
  }, [collection.avatar]);

  return (
    <motion.div
      className="relative h-48 w-48 overflow-hidden rounded-sm"
      initial="hideInfo"
      whileHover="showInfo"
      onClick={onClick}
    >
      {!isLoaded && (
        <div className="flex h-full w-full items-center justify-center">
          <LogoIcon className="size-16 text-muted-foreground/40" />
        </div>
      )}
      <motion.img
        className="h-full w-full object-cover object-center"
        ref={imgRef}
        src={collection.avatar}
        alt={collection.name}
        loading="lazy"
        variants={{
          hideInfo: { scale: 1, filter: 'blur(0px)', opacity: 1 },
          showInfo: { scale: 0.94, filter: 'blur(7px)', opacity: 0.4 },
        }}
        transition={{ duration: 0.2 }}
      />
      <motion.h2
        className="absolute top-0 left-0 flex h-full w-full cursor-default items-center justify-center px-8 text-center text-xl leading-8 font-medium tracking-tight text-foreground select-none"
        variants={{
          hideInfo: { opacity: 0, scale: 1.13 },
          showInfo: { opacity: 1, scale: 1 },
        }}
        transition={{ duration: 0.2 }}
      >
        {collection.name}
      </motion.h2>
    </motion.div>
  );
};
