import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { FiThumbsUp } from 'react-icons/fi';

import { cn } from '~/lib/utils';

interface Props {
  isClicked: boolean;
  className?: string;
}

export default function ThumbsUp({ isClicked, className }: Props) {
  const prevClicked = useRef(isClicked);
  const [clicked, setClicked] = useState(false);
  useEffect(() => {
    if (prevClicked.current !== isClicked) {
      setClicked(isClicked);
      prevClicked.current = isClicked;
    }
  }, [isClicked]);

  return (
    <motion.div
      className={cn('inline-block h-4 w-4', className)}
      animate={
        clicked
          ? {
              rotate: [0, -15, 5, 0],
              transformOrigin: 'bottom left',
            }
          : {}
      }
      transition={{
        duration: 0.5,
        ease: 'easeInOut',
      }}
    >
      <FiThumbsUp className="h-full w-full" />
    </motion.div>
  );
}
