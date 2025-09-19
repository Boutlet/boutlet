import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef } from 'react';

import { cn } from '~/lib/utils';

interface Props {
  isShow: boolean;
  delay?: number;
  className?: string;
}

export default function CheckMotion({ isShow, delay = 0, className }: Props) {
  const prevIsShow = useRef(isShow);

  return (
    <AnimatePresence>
      {isShow && (
        <motion.div
          key="check"
          className={cn('inline-block h-4 w-4', className)}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{
            scale: { duration: !prevIsShow.current ? 0.25 : 0, delay, ease: 'easeOut' },
            opacity: { duration: !prevIsShow.current ? 0.2 : 0, delay, ease: 'easeOut' },
          }}
        >
          <Check className="h-full w-full" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
