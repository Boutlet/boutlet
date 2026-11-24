import { ArrowLeft } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';
import { formatUnits } from 'viem';

import { paywallReaderCopy } from '~/components/domain/post/paywall/paywall-reader-copy';
import { InfoIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText } from '~/lib/paid-services/delivery';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import { purchaseCopy } from '~/lib/paid-services/purchase-copy';
import type { DeliveryStats, ServicePlanDto } from '~/lib/paid-services/types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { DeliveryFacts } from './service-delivery-progress';
import styles from './service-detail.module.css';

export type ServiceUseMode = 'DIRECT' | 'TRIAL' | 'PAID';
export const serviceCheckoutId = 'service-use-options';

type Props = {
  language: string;
  plan?: ServicePlanDto;
  deliverables: string;
  canBuy: boolean;
  trialRemaining: number;
  passRemaining?: string;
  signedIn: boolean;
  disabled: boolean;
  usageError: boolean;
  onRefresh: () => void;
  mode: ServiceUseMode | null;
  progress: 3 | 4 | null;
  deliveryDeadlineSeconds?: number | null;
  stats?: DeliveryStats;
  refundPolicy?: string;
  onChoose: (mode: ServiceUseMode | null) => void;
  children: ReactNode;
};

function PaymentHelp({ language }: { language: string }) {
  const text = serviceDetailCopy(language);
  const checkout = paywallReaderCopy(language);
  return (
    <Popover>
      <PopoverTrigger
        iconOnly
        type="button"
        appearance="ghost"
        tone="neutral"
        size="sm"
        aria-label={text.paymentHelp}
      >
        <InfoIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-72 max-w-[calc(100vw-1.5rem)] space-y-2"
      >
        <PopoverTitle className="pr-7">{text.paymentHelp}</PopoverTitle>
        <PopoverCloseButton label={checkout.close} />
        <PopoverDescription>{text.paymentDescription}</PopoverDescription>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {checkout.walletHint}
        </p>
        <p className="text-xs text-muted-foreground">{checkout.networkHint}</p>
      </PopoverContent>
    </Popover>
  );
}

export function ServiceUseCard({
  language,
  plan,
  deliverables,
  canBuy,
  trialRemaining,
  passRemaining,
  signedIn,
  disabled,
  usageError,
  onRefresh,
  mode,
  progress,
  deliveryDeadlineSeconds,
  stats,
  refundPolicy,
  onChoose,
  children,
}: Props) {
  const copy = serviceCopy(language);
  const text = serviceDetailCopy(language);
  const root = useRootScrollStore((state) => state.rootEl);
  const asideRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const entryRef = useRef<HTMLElement | null>(null);
  const userSwitched = useRef(false);
  const previouslyProcessing = useRef(false);
  const stage =
    progress === 3 ? 'payment' : progress === 4 ? 'work' : mode ? 'input' : 'overview';
  const delivery = deliveryText(language);
  const titles = { DIRECT: text.paidEntry, TRIAL: text.trialEntry, PAID: text.passEntry };

  useLayoutEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    const toolbar = aside
      .closest('main')
      ?.querySelector<HTMLElement>('[data-post-back-toolbar]');
    function measure() {
      if (!aside) return;
      const top = (toolbar?.offsetHeight ?? 0) + 12;
      aside.style.setProperty('--service-sticky-top', top + 'px');
      aside.dataset.fits = String(
        aside.offsetHeight + top + 16 < (root?.clientHeight ?? window.innerHeight),
      );
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(aside);
    if (root) observer.observe(root);
    if (toolbar) observer.observe(toolbar);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [root]);

  useLayoutEffect(() => {
    const resuming =
      previouslyProcessing.current && document.activeElement === document.body;
    previouslyProcessing.current = stage === 'payment' || stage === 'work';
    if (!userSwitched.current && !resuming) return;
    userSwitched.current = false;
    if (stage === 'input') {
      const panel = activeRef.current;
      const target =
        panel?.querySelector<HTMLElement>(
          '[data-service-input] :is(input,textarea,button):enabled, [type=submit]:enabled',
        ) ?? panel;
      target?.focus({ preventScroll: true });
    } else if (stage === 'overview') {
      const target =
        entryRef.current?.isConnected && !entryRef.current.matches(':disabled')
          ? entryRef.current
          : asideRef.current;
      target?.focus({ preventScroll: true });
    }
  }, [stage]);

  const choose = (next: ServiceUseMode | null, entry?: HTMLElement) => {
    if (entry) entryRef.current = entry;
    userSwitched.current = true;
    onChoose(next);
  };
  const escrowPlan =
    canBuy && (stage === 'overview' || mode === 'DIRECT') ? plan : undefined;
  return (
    <aside
      ref={asideRef}
      id={serviceCheckoutId}
      tabIndex={-1}
      aria-label={text.options}
      className={styles.aside}
    >
      <div className="grid min-w-0 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
        <div
          className={cn(styles.panel, 'space-y-5')}
          data-enter={stage === 'overview' && entryRef.current ? 'back' : undefined}
          aria-hidden={stage !== 'overview' || undefined}
          inert={stage !== 'overview' || undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex-1 text-lg font-bold">{text.options}</h2>
            <span className="text-xs text-muted-foreground">1 / 4</span>
            {canBuy && <PaymentHelp language={language} />}
          </div>
          {plan && canBuy && (
            <div>
              <p className="flex flex-wrap items-baseline gap-x-2 font-bold wrap-anywhere tabular-nums">
                <span className="text-3xl">
                  {formatUnits(BigInt(plan.priceAtomic), plan.tokenDecimals)}
                </span>
                <span>{plan.tokenSymbol}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {plan.networkName ?? `Chain ${plan.chainId}`} · {text.oneRun}
              </p>
            </div>
          )}
          {deliverables && (
            <div className="space-y-2 border-t border-border-subtle pt-4">
              {/* NOTE: heading 불필요해보여 주석 처리 */}
              {/* <h3 className="text-sm font-semibold">{text.deliverables}</h3> */}
              <div className="max-h-37.5 overflow-y-auto text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-muted-foreground">
                {deliverables}
              </div>
            </div>
          )}
          <DeliveryFacts
            language={language}
            seconds={deliveryDeadlineSeconds}
            stats={deliveryDeadlineSeconds ? stats : undefined}
          />
          <div className="grid gap-2">
            {canBuy && (
              <Button
                type="button"
                size="lg"
                disabled={disabled}
                onClick={(e) => choose('DIRECT', e.currentTarget)}
              >
                {text.paidEntry}
              </Button>
            )}
            {trialRemaining > 0 && (
              <Button
                type="button"
                appearance="outline"
                disabled={disabled || usageError}
                onClick={(e) => choose('TRIAL', e.currentTarget)}
              >
                {text.trialEntry} · {text.left(trialRemaining)}
              </Button>
            )}
            {passRemaining && (
              <Button
                type="button"
                appearance={canBuy || trialRemaining ? 'ghost' : 'solid'}
                disabled={disabled || usageError}
                onClick={(e) => choose('PAID', e.currentTarget)}
              >
                {text.passEntry} · {text.owned(passRemaining)}
              </Button>
            )}
            {!canBuy &&
              !trialRemaining &&
              !passRemaining &&
              (!signedIn ? (
                <Button type="button" onClick={() => openLoginDialog()}>
                  {text.login}
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">{copy.unavailable}</p>
              ))}
            {usageError && (
              <Button type="button" appearance="outline" onClick={onRefresh}>
                {copy.retry}
              </Button>
            )}
          </div>
        </div>
        {stage !== 'overview' && (
          <div
            ref={activeRef}
            tabIndex={-1}
            key={stage}
            className={cn(styles.panel, 'space-y-5')}
            data-enter="forward"
          >
            <div className="flex min-h-8 items-center gap-2">
              {!progress && (
                <Button
                  iconOnly
                  appearance="ghost"
                  tone="neutral"
                  size="sm"
                  className="-ml-2"
                  type="button"
                  aria-label={text.back}
                  onClick={() => choose(null)}
                >
                  <ArrowLeft aria-hidden="true" />
                </Button>
              )}
              <h2 className="flex-1 text-lg font-bold">
                {progress
                  ? delivery(progress === 3 ? 'payment' : 'work')
                  : mode && titles[mode]}
              </h2>
              <span className="text-xs text-muted-foreground">{progress ?? 2} / 4</span>
              {!progress && mode === 'DIRECT' && <PaymentHelp language={language} />}
            </div>
            {!progress && (
              <DeliveryFacts language={language} seconds={deliveryDeadlineSeconds} />
            )}
            {children}
          </div>
        )}
      </div>
      {escrowPlan && (
        <div className="space-y-1 px-1 pt-3 text-xs leading-relaxed text-muted-foreground">
          <h3 className="font-medium text-foreground">{purchaseCopy(language).terms}</h3>
          <p>
            {deliveryDeadlineSeconds && <>{delivery('refundNote')} </>}
            {copy.escrow} {copy.refundWindow(escrowPlan.refundWindowSeconds / 86400)}
          </p>
        </div>
      )}
      {refundPolicy && (
        <section className="space-y-1 px-1 pt-3 text-xs leading-relaxed text-muted-foreground">
          <h3 className="font-medium text-foreground">{delivery('policy')}</h3>
          <p className="wrap-anywhere whitespace-pre-line">{refundPolicy}</p>
        </section>
      )}
    </aside>
  );
}
