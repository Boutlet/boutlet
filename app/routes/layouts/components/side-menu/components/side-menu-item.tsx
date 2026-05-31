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
  hovered: boolean;
  active: boolean;
  icon: React.ReactNode;
  iconHighlighted?: boolean;
  onClick: () => void;
  onHover: (id: string) => void;
}

export default function SideMenuItem({
  id,
  label,
  hovered,
  active,
  icon,
  iconHighlighted = false,
  onClick,
  onHover,
}: Props) {
  const [language] = useLanguage();

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => onHover(id)}
      className={cn(
        'relative h-14 w-full grow cursor-pointer px-8 text-left text-foreground/50 transition-colors duration-200 select-none',
        {
          'text-foreground/90 dark:text-foreground/90': hovered,
          'text-foreground dark:text-foreground': active,
          'tracking-wide': language === 'ko',
        },
      )}
    >
      {hovered && (
        <motion.div
          layoutId="indicator"
          className="absolute inset-1.5 rounded-md bg-accent/80 dark:bg-accent/40"
          transition={indicatorTransition}
        />
      )}
      <span
        className={cn(
          'relative z-10 inline-flex items-center gap-2.5 text-base font-medium',
          { 'gap-3': language === 'ko' },
        )}
      >
        <div className="relative">
          {icon}
          <div className="absolute -top-[3px] -right-[5px]">
            {iconHighlighted && <span className="flex size-1.75 rounded-full bg-brand" />}
          </div>
        </div>
        {label}
      </span>
    </button>
  );
}
