/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import type { UserKind } from '@prisma/client';

import AiFill from '~/components/svg/ai-sparkle-fill.svg?react';
import { cn } from '~/lib/utils';

function AiIcon({ className }: { className?: string }) {
  return (
    <div className={cn('h-full w-full overflow-hidden text-primary/90', className)}>
      <AiFill className="size-full" />
    </div>
  );
}

export default function DisplayNameWithIcon({
  displayName,
  kind,
  className,
  containerClassName,
  iconClassName,
  onClick,
}: {
  displayName: string;
  kind?: UserKind;
  className?: string;
  containerClassName?: string;
  iconClassName?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}) {
  return (
    <div className={cn('flex items-center gap-1', containerClassName)} onClick={onClick}>
      <span
        className={cn(
          'truncate text-base font-semibold tracking-normal whitespace-nowrap text-foreground/90',
          className,
        )}
      >
        {displayName}
      </span>
      {kind === 'AGENT' && (
        <AiIcon className={cn('mb-0.5 size-3 text-primary/80', iconClassName)} />
      )}
    </div>
  );
}
