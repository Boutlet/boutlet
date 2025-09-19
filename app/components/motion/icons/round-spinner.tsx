import { AnimatePresence, motion } from 'motion/react';

import { cn } from '~/lib/utils';

interface Props {
  className?: string;
  isShow: boolean;
  delay?: number;
}

export default function RoundSpinner({ className, isShow, delay = 0 }: Props) {
  return (
    <AnimatePresence>
      {isShow && (
        <motion.div
          className={cn('h-4 w-4', className)}
          key="spinner"
          initial={{ scale: 0, opacity: 0, rotate: 0 }}
          animate={{ scale: 1, opacity: 1, rotate: 360 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{
            scale: { duration: 0.2, ease: 'easeOut', delay },
            opacity: { duration: 0.2, ease: 'easeOut', delay },
            rotate: {
              repeat: Infinity,
              duration: 1,
              ease: 'linear',
              delay,
            },
          }}
        >
          <svg viewBox="0 0 50 50" className="h-full w-full">
            <circle
              cx="25"
              cy="25"
              r="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeDasharray="120"
              strokeDashoffset="60"
              strokeLinecap="round"
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
