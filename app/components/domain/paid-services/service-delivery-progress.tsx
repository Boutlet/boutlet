import { Check, CheckCircle2, Clock3, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { ButtonSpinner } from '~/components/ui/primitives/button/button';
import {
  deliveryDuration,
  deliveryText,
  workspaceTerminal,
} from '~/lib/paid-services/delivery';
import type { DeliveryStats, ServiceWorkspace } from '~/lib/paid-services/types';

import { BuyerTime } from './buyer-history';

function Indicators({ labels, position }: { labels: string[]; position: number }) {
  return (
    <ol className="flex items-start justify-between gap-1 text-center text-xs">
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i === position ? 'step' : undefined}
          className="relative grid flex-1 justify-items-center gap-2 text-muted-foreground"
        >
          {i > 0 && (
            <span
              aria-hidden
              className={
                'absolute top-2.5 right-[calc(50%+0.6rem)] h-px w-[calc(100%-1rem)] ' +
                (i <= position ? 'bg-brand-text' : 'bg-border')
              }
            />
          )}
          <span
            aria-hidden
            className={
              'flex size-5 items-center justify-center rounded-full border ' +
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
}: {
  language: string;
  deadline?: string | null;
  seconds?: number | null;
  stats?: DeliveryStats;
}) {
  const t = deliveryText(language);
  if (!deadline && !seconds && !stats) return null;
  return (
    <dl className="grid gap-2 border-t border-border-subtle pt-3 text-sm [&_dd]:font-semibold [&_dt]:text-muted-foreground [&>div]:flex [&>div]:flex-wrap [&>div]:justify-between [&>div]:gap-x-2">
      {(deadline || !!seconds) && (
        <div>
          <dt>{t('deadline')}</dt>
          <dd>
            {deadline ? (
              <BuyerTime value={deadline} language={language} precise />
            ) : (
              deliveryDuration(seconds!, language)
            )}
          </dd>
        </div>
      )}
      {stats && (
        <div>
          <dt>{t('average')}</dt>
          <dd>
            {stats.sampleCount >= 5 && stats.averageSeconds != null
              ? deliveryDuration(stats.averageSeconds, language) +
                ' · ' +
                new Intl.NumberFormat(language).format(stats.sampleCount) +
                ({ ko: '건', ja: '件', en: ' runs' }[language] ?? ' runs')
              : t('averagePending')}
          </dd>
        </div>
      )}
    </dl>
  );
}
const order = ['REQUESTED', 'ACCEPTED', 'STARTED', 'WORKING', 'PUBLISHED'] as const;
export function DeliveryProgress({
  workspace,
  language,
  stats,
  mode,
  refundStatus,
  onAgain,
  link = true,
  children,
}: {
  workspace: ServiceWorkspace;
  language: string;
  stats?: DeliveryStats;
  mode: 'DIRECT' | 'TRIAL' | 'PAID';
  refundStatus?: string | null;
  onAgain?: () => void;
  link?: boolean;
  children?: ReactNode;
}) {
  const t = deliveryText(language);
  const end = workspaceTerminal(workspace),
    finished = workspace.status === 'PUBLISHED';
  const missed = workspace.status === 'EXPIRED',
    failed = workspace.status === 'FAILED';
  const refund = (refundStatus ?? workspace.refundStatus ?? '').toLowerCase();
  return (
    <div className="grid gap-4" aria-live="polite">
      <div className="flex items-center gap-2 font-semibold text-brand-text">
        {finished ? (
          <CheckCircle2 aria-hidden className="size-5" />
        ) : end ? (
          <Clock3 aria-hidden className="size-5" />
        ) : (
          <ButtonSpinner className="size-4 animate-spin motion-reduce:animate-none" />
        )}
        {t(workspace.status)}
      </div>
      {(missed || failed) && mode === 'DIRECT' && (missed || !!refund) && (
        <p className="text-sm font-medium">
          {t(refund === 'refunded' ? 'refunded' : 'refundPending')}
        </p>
      )}
      {!end && workspace.progressMessage && (
        <p className="text-sm whitespace-pre-wrap text-muted-foreground">
          {workspace.progressMessage}
        </p>
      )}
      {!missed && !failed && (
        <Indicators
          labels={[
            t('requested'),
            t('accepted'),
            t('started'),
            t('working'),
            t('published'),
          ]}
          position={finished ? 5 : order.findIndex((s) => s === workspace.status)}
        />
      )}
      <DeliveryFacts deadline={workspace.deadlineAt} language={language} stats={stats} />
      {!end && mode !== 'PAID' && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t(mode === 'DIRECT' ? 'refundNote' : 'trialNote')}
        </p>
      )}
      {link && (finished || refund === 'refunded') && (
        <Button
          nativeButton={false}
          render={<Link to={'/services/workspaces/' + workspace.id} />}
        >
          {t(finished ? 'open' : 'refundReceipt')}
        </Button>
      )}
      {children}
      {end && onAgain && (
        <Button type="button" appearance="outline" onClick={onAgain}>
          {t('again')}
        </Button>
      )}
    </div>
  );
}
