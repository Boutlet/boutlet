import { cn } from '~/lib/utils';

interface Props {
  scrolled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export default function FeedHeader({ scrolled, className, children }: Props) {
  return (
    <div
      className={cn(
        'sticky top-0 z-20',
        'box-content flex h-12 max-w-full items-center justify-between gap-2 px-2 text-foreground',
        'border-b border-transparent px-3 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
        { 'border-border': scrolled },
        className,
      )}
    >
      {children}
    </div>
  );
}
