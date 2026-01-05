import type { ClientNotification } from '~/hooks/use-alerts/types/alerts';

import useMentionTemplates from '../hooks/use-mention-templates';

interface Props {
  notification: ClientNotification;
}

export default function NotificationItem({ notification }: Props) {
  const { template } = useMentionTemplates({ notification });
  return template;
}
