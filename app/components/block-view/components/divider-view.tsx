import { cn } from '~/lib/utils';

export const Divider: React.FC<{ className?: string }> = ({ className }) => (
  <hr className={cn('my-6 border-border', className)} />
);
