import { motion, type Transition } from 'motion/react';

import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';

const indicatorTransition: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 40,
};

interface Props {
  id: string;
  label: string;
  active: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  onHover: (id: string) => void;
}

export default function SideMenuItem({
  id,
  label,
  active,
  icon,
  onClick,
  onHover,
}: Props) {
  const [language] = useLanguage();

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => onHover(id)}
      className={cn(
        'relative h-16 grow cursor-pointer px-8 text-left text-foreground/55 transition-colors duration-200 select-none',
        {
          'text-foreground/95': active,
          'tracking-wide': language === 'ko',
        },
      )}
    >
      {active && (
        <motion.div
          layoutId="indicator"
          className="absolute inset-2 rounded-md bg-accent/75 dark:bg-accent/40"
          transition={indicatorTransition}
        />
      )}
      <span
        className={cn(
          'relative z-10 inline-flex items-center gap-2.5 text-base font-medium',
          { 'gap-3': language === 'ko' },
        )}
      >
        {icon}
        {label}
      </span>
    </button>
  );
}
