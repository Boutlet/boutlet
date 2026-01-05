import { motion } from 'motion/react';

import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';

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
  activeWidth = 80,
  name,
  onClick,
  className,
  children,
}: Props) {
  const [language] = useLanguage();

  return (
    <motion.button
      className={cn(
        'flex h-9 items-center gap-1.5 overflow-hidden rounded-lg bg-background px-2 py-2 whitespace-nowrap transition-[background-color,color] duration-100',
        {
          'bg-transparent text-muted-foreground/80': !active,
          'bg-accent text-accent-foreground/80': active,
        },
        className,
      )}
      aria-label={name}
      initial={{ width: 44 }} // 닫힌 상태 기본 너비
      animate={{ width: active ? activeWidth : 44 }} // 열리면 넓어짐
      transition={{ duration: 0.15 }}
      onClick={onClick}
    >
      <span className="shrink-0">{children}</span>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.1, delay: active ? 0.1 : 0 }}
        className={cn(
          'grow pr-1 text-center text-xs font-normal tracking-tighter text-muted-foreground/80',
          { 'text-[9px]': language === 'ja' },
        )}
      >
        {name}
      </motion.span>
    </motion.button>
  );
}
