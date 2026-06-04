import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';

interface Props {
  date: string;
  language: string;
  className?: string;
}

export default function NotificationTimeAgo({ date, language, className }: Props) {
  return (
    <time
      className={cn(
        'mt-px shrink-0 text-sm tracking-tight text-muted-foreground/90',
        className,
      )}
    >
      {getTimeAgo(date, language)}
    </time>
  );
}
