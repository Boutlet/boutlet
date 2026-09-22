import { cn } from 'tailwind-variants';

import { Separator } from '~/components/ui/primitives/separator';

export function PostDividerBlock({ className }: { className?: string }) {
  return <Separator className={cn('my-4', className)} />;
}
