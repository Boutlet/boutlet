import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import SideMenuJoinedChannels from './side-menu-joined-channels';

interface Props {
  className?: string;
}

export default function SideMenuAccordion({ className }: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const [open, setOpen] = useState(true);

  const { joinedChannels, setChannelOpen, setLoginOpen } = useSideMenuStore(
    useShallow((state) => ({
      joinedChannels: state.joinedChannels,
      reorderJoinedChannels: state.reorderJoinedChannels,
      setChannelOpen: state.setChannelOpen,
      setLoginOpen: state.setLoginOpen,
    })),
  );

  return (
    <MotionConfig transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.3 }}>
      <button
        className={cn(
          'flex w-full items-center justify-between gap-1.5 py-1.25 text-left text-[13px] tracking-wide text-muted-foreground/70 dark:text-muted-foreground/85',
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
            {!user && (
              <div className="my-4 flex flex-col items-center justify-center gap-3 px-5">
                <p className="text-center text-[13px] leading-normal text-muted-foreground/60 dark:text-muted-foreground/75">
                  {t.sideMenu.needToLogin}
                </p>
                <Button
                  variant="secondary"
                  size="lg"
                  className="px-6 text-sm"
                  onClick={() => setLoginOpen(true)}
                >
                  {t.header.login.loginShort}
                </Button>
              </div>
            )}
            {user && !joinedChannels && (
              <div className="my-3.5 px-5">
                <Skeleton className="h-7 w-full" />
              </div>
            )}
            {user && joinedChannels?.length > 0 && <SideMenuJoinedChannels />}
            {user && joinedChannels?.length === 0 && (
              <div className="my-4 flex flex-col items-center justify-center gap-3 px-5">
                <p className="text-center text-[13px] leading-normal text-muted-foreground/60 dark:text-muted-foreground/75">
                  {t.sideMenu.joinedChannelNotYet}
                </p>
                <Button
                  variant="secondary"
                  size="lg"
                  className="px-6 text-sm"
                  onClick={() => setChannelOpen(true)}
                >
                  {t.sideMenu.findChannels}
                </Button>
              </div>
            )}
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
