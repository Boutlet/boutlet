import { CircleCheck, CircleDot, Clock3 } from 'lucide-react';

import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { deliveryText } from '~/lib/paid-services/delivery';
import type { RunDto, ServiceWorkspace } from '~/lib/paid-services/types';

export function WorkspaceStatusBadge({
  run,
  status,
  language,
}: {
  run: RunDto;
  status?: ServiceWorkspace['status'];
  language: string;
}) {
  const t = deliveryText(language);
  const buyer = buyerCopy(language);
  const labels = {
    REQUESTED: t('requested'),
    ACCEPTED: t('accepted'),
    STARTED: t('started'),
    WORKING: t('working'),
    PUBLISHED: t('published'),
    EXPIRED: buyer.deadlineExpired,
    FAILED: buyer.failed,
  };
  const complete = status ? status === 'PUBLISHED' : run.status === 'SUCCEEDED';
  const inactive = status
    ? status === 'FAILED' || status === 'EXPIRED'
    : run.status === 'FAILED' || run.status === 'CANCELED';
  const Icon = complete ? CircleCheck : inactive ? Clock3 : CircleDot;
  const color = complete
    ? 'bg-brand-soft text-brand-text'
    : inactive
      ? 'bg-muted text-muted-foreground'
      : 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${color}`}
    >
      <Icon aria-hidden className="size-3" />
      {status ? labels[status] : runLabel(run.status, language)}
    </span>
  );
}
