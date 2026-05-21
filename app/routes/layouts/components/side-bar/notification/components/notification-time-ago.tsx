import { getTimeAgo } from '~/lib/date';

interface Props {
  date: string;
  language: string;
}

export default function NotificationTimeAgo({ date, language }: Props) {
  return (
    <time className="mt-px shrink-0 text-sm tracking-tight text-muted-foreground/90">
      {getTimeAgo(date, language)}
    </time>
  );
}
