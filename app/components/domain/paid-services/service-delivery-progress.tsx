import { ArrowUpRight, Check, CheckCircle2, Wallet } from 'lucide-react';
import { type ReactNode, useCallback, useSyncExternalStore } from 'react';
import { Link } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { ButtonSpinner } from '~/components/ui/primitives/button/button';
import { scheduleActivityTransition } from '~/lib/activity/activity-transition';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import {
  deliveryDeadlineDuration,
  deliveryDuration,
  deliveryText,
  workspaceTerminal,
} from '~/lib/paid-services/delivery';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import type { DeliveryStats, ServiceWorkspace } from '~/lib/paid-services/types';

import { BuyerTime } from './buyer-history';

function Indicators({
  labels,
  position,
  delivery = false,
}: {
  labels: string[];
  position: number;
  delivery?: boolean;
}) {
  return (
    <ol
      className={
        'flex items-start justify-between text-center text-xs ' +
        (delivery ? 'gap-0' : 'gap-1')
      }
    >
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i === position ? 'step' : undefined}
          className={
            'relative grid min-w-0 flex-1 justify-items-center gap-2 ' +
            (delivery && i === position
              ? 'font-semibold text-brand-text'
              : 'text-muted-foreground')
          }
        >
          {i > 0 && (
            <span
              aria-hidden
              className={
                (delivery
                  ? 'absolute top-[9px] right-[calc(50%+10px)] h-0.5 w-[calc(100%-20px)] '
                  : 'absolute top-2.5 right-[calc(50%+0.6rem)] h-px w-[calc(100%-1rem)] ') +
                (i <= position ? 'bg-brand-text' : 'bg-border')
              }
            />
          )}
          <span
            aria-hidden
            className={
              'flex size-5 items-center justify-center rounded-full ' +
              (delivery ? 'border-2 ' : 'border ') +
              (i <= position
                ? 'border-brand-text bg-brand-soft text-brand-text'
                : 'border-border')
            }
          >
            {i < position ? (
              <Check className="size-3" />
            ) : i === position ? (
              <span className="size-1.5 rounded-full bg-brand-text" />
            ) : null}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}
export function PaymentProgress({
  language,
  stage,
  price,
  network,
  message,
  failed,
}: {
  language: string;
  stage: number;
  price?: string;
  network?: string;
  message: string;
  failed?: boolean;
}) {
  const t = deliveryText(language);
  return (
    <div className="grid gap-5 text-center" aria-live="polite">
      <div className="mx-auto flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
        {stage >= 4 ? (
          <CheckCircle2 aria-hidden />
        ) : stage === 0 || failed ? (
          <Wallet aria-hidden />
        ) : (
          <ButtonSpinner className="size-5 animate-spin motion-reduce:animate-none" />
        )}
      </div>
      {price && (
        <div>
          <p className="text-2xl font-bold tabular-nums">{price}</p>
          <p className="mt-1 text-xs text-muted-foreground">{network}</p>
        </div>
      )}
      <strong className="text-brand-text">{message}</strong>
      <Indicators
        labels={[t('signature'), t('submitted'), t('mined'), t('paid')]}
        position={stage}
      />
    </div>
  );
}
export function DeliveryFacts({
  language,
  deadline,
  seconds,
  stats,
  showMissing = false,
}: {
  language: string;
  deadline?: string | null;
  seconds?: number | null;
  stats?: DeliveryStats;
  showMissing?: boolean;
}) {
  const t = deliveryText(language);
  if (!showMissing && !deadline && !seconds && !stats) return null;
  return (
    <dl className="grid gap-2 border-t border-border-subtle pt-3 text-sm [&_dd]:font-semibold [&_dt]:text-muted-foreground [&>div]:flex [&>div]:flex-wrap [&>div]:justify-between [&>div]:gap-x-2">
      {(showMissing || deadline || !!seconds) && (
        <div>
          <dt>{t('deadline')}</dt>
          <dd>
            {deadline ? (
              <BuyerTime value={deadline} language={language} precise />
            ) : seconds ? (
              deliveryDeadlineDuration(seconds, language)
            ) : (
              t('noDeadline')
            )}
          </dd>
        </div>
      )}
      {(showMissing || stats) && (
        <div>
          <dt>{t('average')}</dt>
          <dd>
            {stats && stats.sampleCount >= 5 && stats.averageSeconds != null
              ? deliveryDuration(stats.averageSeconds, language) +
                ' · ' +
                t('recentSamples').replace(
                  '{count}',
                  new Intl.NumberFormat(language).format(stats.sampleCount),
                )
              : t(stats ? 'averagePending' : 'noAverage')}
          </dd>
        </div>
      )}
    </dl>
  );
}
const workspaceStages = [
  'REQUESTED',
  'ACCEPTED',
  'STARTED',
  'WORKING',
  'PUBLISHED',
] as const;
const stageLabels = ['requested', 'accepted', 'started', 'working', 'published'] as const;
// Older sellers expose run transitions without separate acceptance or start events.
const runLabels = ['requested', 'working', 'published'] as const;
const workspaceDetails = {
  REQUESTED: 'requestedDetail',
  ACCEPTED: 'acceptedDetail',
  STARTED: 'startedDetail',
  WORKING: 'workingDetail',
  PUBLISHED: 'publishedDetail',
} as const;
type MessageKey = Parameters<ReturnType<typeof deliveryText>>[0];

type RunProgress = {
  title: MessageKey;
  description?: MessageKey;
  position: number;
  terminal?: boolean;
};

function runProgress(status?: string | null, resultId?: string | null): RunProgress {
  switch (status?.toUpperCase() || (resultId ? 'SUCCEEDED' : '')) {
    case '':
      // Payment may be confirmed before the server has admitted the run.
      return { title: 'statusCheck', position: 0 };
    case 'RESERVED':
    case 'QUEUED':
    case 'DISPATCHING':
      return { title: 'REQUESTED', description: 'requestedDetail', position: 0 };
    case 'RUNNING':
      return { title: 'WORKING', description: 'workingDetail', position: 1 };
    case 'VALIDATING':
      return { title: 'validating', position: 1 };
    case 'SUCCEEDED':
      return {
        title: 'PUBLISHED',
        description: resultId ? 'savedDetail' : 'noResult',
        position: runLabels.length,
        terminal: true,
      };
    case 'FAILED':
    case 'FAILED_FINAL':
      return { title: 'FAILED', position: -1, terminal: true };
    case 'EXPIRED':
      return { title: 'EXPIRED', position: -1, terminal: true };
    case 'CANCELED':
    case 'CANCELLED':
      return { title: 'canceled', position: -1, terminal: true };
    case 'CANCEL_PENDING':
      return { title: 'cancelPending', position: -1 };
    case 'RECONCILING':
    default:
      return { title: 'statusCheck', position: -1 };
  }
}

function ProgressUpdate({ value, language }: { value: string; language: string }) {
  const { timeZone } = useClientDateTime(language);
  if (!Number.isFinite(Date.parse(value))) return null;
  return (
    <p className="text-xs text-brand-text">
      {deliveryText(language)('latestUpdate')} ·{' '}
      <time dateTime={value}>
        {new Intl.DateTimeFormat(language, {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
          timeZone,
        }).format(new Date(value))}
      </time>
    </p>
  );
}

type DeliveryProgressProps = {
  workspace?: ServiceWorkspace | null;
  runStatus?: string | null;
  runId?: string | null;
  resultId?: string | null;
  language: string;
  stats?: DeliveryStats;
  mode: 'DIRECT' | 'TRIAL' | 'PAID';
  refundStatus?: string | null;
  onAgain?: () => void;
  link?: boolean;
  children?: ReactNode;
};

export function DeliveryProgress(props: DeliveryProgressProps) {
  const deadline =
    props.workspace && !workspaceTerminal(props.workspace)
      ? Date.parse(props.workspace.deadlineAt)
      : NaN;
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!Number.isFinite(deadline) || Date.now() >= deadline) return () => {};
      return scheduleActivityTransition(deadline, notify);
    },
    [deadline],
  );
  const deadlinePassed = useSyncExternalStore(
    subscribe,
    () => Date.now() >= deadline,
    () => false,
  );
  return <DeliveryProgressContent {...props} deadlinePassed={deadlinePassed} />;
}

export function DeliveryProgressContent({
  workspace,
  runStatus,
  runId,
  resultId,
  language,
  stats,
  mode,
  refundStatus,
  onAgain,
  link = true,
  children,
  deadlinePassed,
}: DeliveryProgressProps & { deadlinePassed: boolean }) {
  const t = deliveryText(language);
  const run = runProgress(runStatus, resultId);
  const workspaceDone = workspaceTerminal(workspace);
  // A terminal run can arrive before the corresponding workspace update.
  const status = run.terminal && !workspaceDone ? undefined : workspace?.status;
  const end = workspaceDone || run.terminal;
  const overdue = !!status && !end && deadlinePassed;
  const checkingReceipt =
    status === 'REQUESTED' && runStatus?.toUpperCase() === 'RECONCILING';
  const title = overdue
    ? 'EXPIRED'
    : checkingReceipt
      ? 'receiptCheck'
      : (status ?? run.title);
  const finished = title === 'PUBLISHED';
  const refund = (refundStatus ?? workspace?.refundStatus ?? '').toLowerCase();
  const isRefunded = mode === 'DIRECT' && refund === 'refunded';
  const refundPending =
    mode === 'DIRECT' &&
    ['pending', 'planned', 'submitted', 'unknown', 'reconciling'].includes(refund);
  let description: string | undefined;
  if (overdue) {
    if (!isRefunded && !refundPending) {
      description = t(mode === 'DIRECT' ? 'deliveryRefundCheck' : 'deliveryCheck');
    }
  } else if (
    workspace &&
    mode === 'DIRECT' &&
    !refund &&
    (title === 'EXPIRED' || title === 'FAILED')
  ) {
    description = t('refundCheck');
  } else if (!checkingReceipt) {
    const detail =
      status && status in workspaceDetails
        ? workspaceDetails[status as keyof typeof workspaceDetails]
        : !status
          ? run.description
          : undefined;
    description = (!end && workspace?.progressMessage?.trim()) || (detail && t(detail));
  }
  const labels = (status ? stageLabels : runLabels).map(t);
  const position = status
    ? finished
      ? labels.length
      : workspaceStages.findIndex((stage) => stage === status)
    : run.position;
  const workspaceLink =
    workspace?.id && (workspace.status === 'PUBLISHED' || isRefunded)
      ? '/services/workspaces/' + workspace.id
      : null;
  const resultLink =
    !status && finished && resultId ? '/services/results/' + resultId : null;
  const runLink =
    !status && mode !== 'DIRECT' && runId ? '/services/runs/' + runId : null;
  const destination = workspaceLink || resultLink || runLink;
  const actionLabel = workspaceLink
    ? t(finished ? 'open' : 'refundReceipt')
    : resultLink
      ? t('openResult')
      : serviceDetailCopy(language).progress;
  const lastUpdate = !checkingReceipt && !overdue && workspace?.progressUpdatedAt;
  return (
    <div className="grid min-w-0 gap-4" aria-live="polite">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-text">
        <Check aria-hidden className="size-3.5" />
        {t(mode === 'DIRECT' ? 'paid' : mode === 'TRIAL' ? 'trial' : 'pass')}
      </span>
      <div className="grid gap-1.5">
        <h3 className="text-xl leading-snug font-bold text-foreground">{t(title)}</h3>
        {description && (
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
            {description}
          </p>
        )}
        {(isRefunded || refundPending) && (
          <p className="text-sm font-medium">
            {t(isRefunded ? 'refunded' : 'refundPending')}
          </p>
        )}
      </div>
      {!overdue && (!end || position >= 0) && (
        <Indicators delivery labels={labels} position={position} />
      )}
      {!end && lastUpdate && <ProgressUpdate value={lastUpdate} language={language} />}
      <DeliveryFacts
        deadline={workspace?.deadlineAt}
        language={language}
        stats={stats}
        showMissing
      />
      {!end && !overdue && workspace?.deadlineAt && mode !== 'PAID' && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t(mode === 'DIRECT' ? 'refundNote' : 'trialNote')}
        </p>
      )}
      {link && destination && (
        <Button
          className="w-full"
          size="lg"
          nativeButton={false}
          render={<Link to={destination} />}
        >
          {actionLabel}
          <ArrowUpRight aria-hidden className="size-4" />
        </Button>
      )}
      {end && onAgain && (
        <Button type="button" className="w-full" appearance="outline" onClick={onAgain}>
          {t('again')}
        </Button>
      )}
      {children}
    </div>
  );
}
