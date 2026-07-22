import { motion } from 'motion/react';

import { cn } from '~/lib/utils';

const COLLAPSED_WIDTH = 44;
const MAX_ACTIVE_WIDTH = 110;
const BASE_WIDTH = 50; // padding + icon + gap (+ label pr)

const CHAR_WIDTH = {
  latin: 6.5,
  hangul: 11,
  cjk: 12,
  other: 7,
} as const;

function estimateActiveWidth(name: string) {
  let textWidth = 0;

  for (const char of name) {
    if (/[A-Za-z0-9]/.test(char)) {
      textWidth += CHAR_WIDTH.latin;
    } else if (/\p{Script=Hangul}/u.test(char)) {
      textWidth += CHAR_WIDTH.hangul;
    } else if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(char)) {
      textWidth += CHAR_WIDTH.cjk;
    } else {
      textWidth += CHAR_WIDTH.other;
    }
  }

  return Math.min(MAX_ACTIVE_WIDTH, Math.ceil(BASE_WIDTH + textWidth));
}

interface Props {
  active: boolean;
  activeWidth?: number;
  name: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}

export default function MobileBarTab({
  active,
  activeWidth,
  name,
  onClick,
  className,
  children,
}: Props) {
  const resolvedWidth = activeWidth ?? estimateActiveWidth(name);

  return (
    <motion.button
      className={cn(
        'flex h-9 items-center gap-0.5 overflow-hidden rounded-lg bg-background px-2 py-2 whitespace-nowrap transition-[background-color,color] duration-100',
        {
          'bg-transparent text-muted-foreground/80': !active,
          'bg-accent text-accent-foreground/80': active,
        },
        className,
      )}
      aria-label={name}
      initial={{ width: COLLAPSED_WIDTH }}
      animate={{ width: active ? resolvedWidth : COLLAPSED_WIDTH }}
      transition={{ duration: 0.15 }}
      onClick={onClick}
    >
      <span className="shrink-0">{children}</span>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.1, delay: active ? 0.1 : 0 }}
        className={cn(
          'grow truncate pr-1 text-center text-xs font-normal tracking-tighter text-muted-foreground/80',
        )}
      >
        {name}
      </motion.span>
    </motion.button>
  );
}
