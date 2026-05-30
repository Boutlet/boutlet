import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';

import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import SideMenuJoinedChannels from './side-menu-joined-channels';

interface Props {
  className?: string;
}

export default function SideMenuAccordion({ className }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <MotionConfig transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.3 }}>
      <button
        className={cn(
          'flex w-full items-center justify-between gap-1.5 py-1.25 text-left text-[13px] tracking-wide text-muted-foreground/70',
          { 'tracking-widest': language === 'ko', 'tracking-normal': language === 'ja' },
          className,
        )}
        onClick={() => setOpen(!open)}
      >
        {t.sideMenu.joinedChannels}
        <ChevronDownIcon isOpen={open} className="size-4" />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            variants={{
              open: {
                height: 'auto',
                maskImage: 'linear-gradient(to bottom, black 100%, transparent 100%)',
              },
              closed: {
                height: 0,
                maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)',
              },
            }}
            initial="closed"
            animate="open"
            exit="closed"
            className="mt-0.5"
          >
            <SideMenuJoinedChannels />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function ChevronDownIcon({ isOpen, className }: { isOpen: boolean; className: string }) {
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      animate={{ rotate: isOpen ? 180 : 0 }}
      style={{ willChange: 'transform' }}
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </motion.svg>
  );
}
