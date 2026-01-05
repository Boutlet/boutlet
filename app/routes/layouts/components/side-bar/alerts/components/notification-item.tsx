import type { ClientNotification } from '~/hooks/use-alerts/types/alerts';
import { cn } from '~/lib/utils';

import useMentionTemplates from '../hooks/use-mention-templates';

interface Props {
  notification: ClientNotification;
  isNew: boolean;
}

export default function NotificationItem({ notification, isNew }: Props) {
  const { template } = useMentionTemplates({ notification });

  return <div className={cn({ 'bg-brand/7': isNew }, 'px-3 py-1.5')}>{template}</div>;
}
