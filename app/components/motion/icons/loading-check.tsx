import { cn } from '~/lib/utils';

import CheckMotion from './check-motion';
import RoundSpinner from './round-spinner';

interface Props {
  checked: boolean;
  isLoading: boolean;
  className?: string;
}

export default function loadingCheck({ checked, isLoading, className }: Props) {
  return (
    <span className={cn('relative h-4 w-4', className)}>
      <RoundSpinner
        isShow={isLoading}
        className="absolute top-1/2 left-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2"
      />
      <CheckMotion
        isShow={checked}
        className="absolute top-1/2 left-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2"
      />
    </span>
  );
}
