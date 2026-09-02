import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TbCopy } from 'react-icons/tb';
import { cn } from 'tailwind-variants';

interface Props {
  isCopied: boolean; // setTimeout으로 초기화 필요
  className?: string;
}

export default function CopyCheck({ isCopied, className }: Props) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {!isCopied ? (
        <motion.div
          key="copy"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{
            scale: { duration: 0.07, delay: 0, ease: 'easeOut' },
            opacity: { duration: 0.07, delay: 0, ease: 'easeOut' },
          }}
          className={cn('h-4 w-4', className)}
        >
          <TbCopy className="h-full w-full" />
        </motion.div>
      ) : (
        <motion.div
          key="check"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{
            scale: { duration: 0.1, delay: 0, ease: 'easeOut' },
            opacity: { duration: 0.1, delay: 0, ease: 'easeOut' },
          }}
          className={cn('h-4 w-4', className)}
        >
          <Check className="h-full w-full" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
