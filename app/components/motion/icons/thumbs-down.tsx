import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { FiThumbsDown } from 'react-icons/fi';

import { cn } from '~/lib/utils';

interface Props {
  isClicked: boolean;
  className?: string;
}

export default function ThumbsDown({ isClicked, className }: Props) {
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
              transformOrigin: 'top right',
            }
          : {}
      }
      transition={{
        duration: 0.5,
        ease: 'easeInOut',
      }}
    >
      <FiThumbsDown className="h-full w-full" />
    </motion.div>
  );
}
