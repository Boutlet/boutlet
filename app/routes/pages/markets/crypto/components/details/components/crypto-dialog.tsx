/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '~/components/ui/button';
import { restoreWithRaf } from '~/lib/scroll';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

interface CryptoDialogOverlayProps {
  onClick?: () => void;
}

export const CryptoDialogOverlay = ({ onClick }: CryptoDialogOverlayProps) => {
  return (
    <motion.div
      onClick={onClick}
      className="absolute inset-x-0 top-0 z-20 h-full bg-black/50"
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
    />
  );
};

interface DialogProps {
  open: boolean;
  onClose: () => void;
  showCloseButton?: boolean;
  children: React.ReactNode;
}

export const CryptoDialog = ({
  children,
  open,
  onClose,
  showCloseButton = true,
}: DialogProps) => {
  const reduceMotion = useReducedMotion();

  // 다이얼로그 오픈 시 배경 스크롤 방지
  useEffect(() => {
    const root = getRoot();
    if (!root) return;
    if (open) flushSync(() => lockScrollRoot());
  }, [open]);
  useEffect(() => {
    return () => {
      const root = getRoot();
      if (root) {
        root.classList.remove('scroll-locked');
      }
    };
  }, []);

  const handleClose = useCallback(() => {
    flushSync(() => onClose());
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open) {
      setTimeout(() => {
        unlockScrollRoot();
      }, 10);
    }
  }, [open]);

  // ESC 키로 닫기
  const { fullscreen } = useFeedStore();
  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (fullscreen) return;
      if (e.key === 'Escape' && open) {
        e.stopPropagation();
        e.preventDefault();
        handleClose();
      }
    },
    [open, handleClose, fullscreen],
  );
  useEffect(() => {
    if (!open) return;
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onKeyDown]);

  // 다이얼로그 모션 설정
  const dialogInitial = reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 };
  const dialogAnimate = reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 };
  const dialogExit = reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 };

  const dialogTransition = reduceMotion
    ? { duration: 0.25, ease: 'easeOut' as const }
    : {
        type: 'spring' as const,
        stiffness: 360,
        damping: 28,
        mass: 0.8,
      };

  return (
    <AnimatePresence>
      {open && (
        <>
          <CryptoDialogOverlay onClick={handleClose} />
          <div className="sticky top-12 z-101 -translate-y-12 t:top-16 t:translate-y-0">
            <motion.div
              role="dialog"
              aria-modal="true"
              className={cn(
                'h-[calc(100dvh-3rem)] w-full t:h-[calc(100vh-var(--header-t-h)-4rem)] t:w-[calc(100%-1rem)] d:h-[calc(100vh-var(--header-d-h)-1rem)]',
                'absolute left-0 transform-gpu border-t bg-background shadow-2xl will-change-[opacity,transform] t:left-2 t:rounded-lg t:border',
              )}
              initial={dialogInitial}
              animate={dialogAnimate}
              exit={dialogExit}
              transition={dialogTransition}
              onClick={(e) => e.stopPropagation()}
            >
              {children}
              {showCloseButton && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-3 right-3 z-10 border bg-background text-foreground/80 opacity-80 hover:bg-transparent hover:text-foreground/80 hover:opacity-100 t:top-1 t:right-1 d:border-none d:bg-transparent d:text-muted-foreground"
                  onClick={handleClose}
                >
                  <XIcon />
                  <span className="sr-only">Close</span>
                </Button>
              )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};

/* 사파리 스크롤 위치 저장 및 복구 */
let savedScrollTop = 0;
const getRoot = (): HTMLElement | null => {
  return document.getElementById('root');
};

/** 잠금 */
const lockScrollRoot = () => {
  const root = getRoot();
  if (!root) return;
  savedScrollTop = root.scrollTop;
  root.classList.add('scroll-locked');
  document.documentElement.dataset.baseUiScrollLocked = 'true';
};

/** 해제 */
const unlockScrollRoot = () => {
  const root = getRoot();
  if (!root) return;
  root.classList.remove('scroll-locked');
  restoreWithRaf(root, savedScrollTop);
};
