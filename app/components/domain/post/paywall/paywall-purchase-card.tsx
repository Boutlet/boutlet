import { ArrowLeft, Check } from 'lucide-react';
import { type MouseEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { normalizePostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import { InfoIcon, LockIcon, WalletIcon } from '~/components/icons';
import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPaywallInventoryState,
  type PaywallInventory,
} from '~/lib/posts/paywall-inventory';
import type { PaywallSaleFields } from '~/lib/posts/paywall-sale-status';

import styles from './paywall-purchase-card.module.css';
import {
  formatPaywallAmount,
  paywallInventoryLabel,
  paywallNetworkLabel,
  usePaywallReaderCopy,
} from './paywall-reader-copy';
import { PaywallStructureArtwork } from './paywall-structure-artwork';
import { usePaywallSaleState } from './use-paywall-sale-state';

export type PaywallCardOption = {
  id: string;
  tokenSymbol: string;
  priceDisplay: string;
  network: string;
  isDefault?: boolean;
};
export type PaywallCardStage =
  | 'preview'
  | 'options'
  | 'connecting'
  | 'signing'
  | 'settle'
  | 'loading'
  | 'recovery';

export function animatePurchasePanel(panel: HTMLElement | null, backwards: boolean) {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? panel?.animate?.(
        [
          {
            opacity: 0,
            transform: `translateX(${backwards ? -36 : 36}px)`,
          },
          { opacity: 1, transform: 'translateX(0)' },
        ],
        { duration: 200, easing: 'cubic-bezier(0.22,1,0.36,1)' },
      )
    : undefined;
}

export function PaywallPrice({ option }: { option?: PaywallCardOption }) {
  if (!option) return null;
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-2xl font-semibold wrap-anywhere tabular-nums">
      {formatPaywallAmount(option.priceDisplay)}
      <span className="text-xs font-medium">{option.tokenSymbol}</span>
    </span>
  );
}
export function PaywallNetwork({ network }: { network: string }) {
  const ui = useUiTranslation();
  return <>{paywallNetworkLabel(network, ui)}</>;
}
const handleAction = (action?: () => void) => (event: MouseEvent) => {
  event.stopPropagation();
  action?.();
};

function PurchaseHelp({
  preview,
  multiple,
  limited,
  availability,
}: {
  preview: boolean;
  multiple: boolean;
  limited: boolean;
  availability?: 'ended' | 'public';
}) {
  const copy = usePaywallReaderCopy();
  return (
    <Popover>
      <PopoverTrigger
        iconOnly
        appearance="ghost"
        tone="neutral"
        size="sm"
        className={cn(styles.helpTrigger, 'size-10 text-muted-foreground')}
        aria-label={copy.help}
        onClick={(event) => event.stopPropagation()}
      >
        <InfoIcon className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        arrow={null}
        positionerProps={{
          collisionPadding: 12,
          collisionAvoidance: {
            side: 'flip',
            align: 'shift',
            fallbackAxisSide: 'end',
          },
        }}
        className="w-72 max-w-[calc(100vw-1.5rem)] gap-3 p-4"
        onClick={(event) => event.stopPropagation()}
      >
        <PopoverTitle className="pr-7">{copy.help}</PopoverTitle>
        <PopoverCloseButton label={copy.close} />
        <PopoverDescription>
          {availability === 'ended'
            ? copy.saleEndedHint
            : availability === 'public'
              ? copy.publicOpeningHint
              : copy.description}
        </PopoverDescription>
        {!availability && (
          <>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {preview ? copy.previewHint : copy.walletHint}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {multiple && `${copy.otherOptions} `}
              {copy.networkHint}
            </p>
            {limited && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {copy.limitedPurchaseHint}
              </p>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function AssetLabel({ option }: { option: PaywallCardOption }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3 text-left">
      <span className="bg-card flex size-8 shrink-0 items-center justify-center rounded-full text-brand-text">
        <WalletIcon className="size-4" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold wrap-anywhere tabular-nums">
          {formatPaywallAmount(option.priceDisplay)} {option.tokenSymbol}
        </span>
        <span className="text-xs font-normal wrap-anywhere text-muted-foreground">
          <PaywallNetwork network={option.network} />
        </span>
      </span>
    </span>
  );
}

export function PaymentAsset({
  options,
  option,
  onChange,
}: {
  options: PaywallCardOption[];
  option?: PaywallCardOption;
  onChange: (id: string) => void;
}) {
  const copy = usePaywallReaderCopy();
  const id = useId();
  if (!option) return <p className="text-xs text-muted-foreground">{copy.unavailable}</p>;
  return (
    <div className="space-y-2">
      <p id={id} className="text-xs font-medium text-muted-foreground">
        {copy.asset}
      </p>
      {options.length === 1 ? (
        <div className="flex min-h-16 items-center gap-3 rounded-xl border border-brand-border bg-brand-soft/40 px-3 py-3">
          <AssetLabel option={option} />
          <Check className="size-4 shrink-0 text-brand-text" aria-hidden="true" />
        </div>
      ) : (
        <Select
          value={option.id}
          onValueChange={(value) => {
            if (value) onChange(value);
          }}
          items={options.map((item) => ({
            value: item.id,
            label: item.tokenSymbol,
          }))}
        >
          <SelectTrigger
            aria-labelledby={id}
            className="h-auto min-h-16 w-full rounded-xl py-3"
            onClick={(event) => event.stopPropagation()}
          >
            <SelectValue className="w-full">
              {() => <AssetLabel option={option} />}
            </SelectValue>
          </SelectTrigger>
          <SelectPortal>
            <SelectPositioner
              sideOffset={6}
              alignItemWithTrigger={false}
              collisionPadding={12}
            >
              <SelectPopup className="max-w-[calc(100vw-1.5rem)]">
                <SelectList onClick={(event) => event.stopPropagation()}>
                  {options.map((item) => (
                    <SelectItem key={item.id} value={item.id} className="min-h-16">
                      <SelectItemText className="w-full">
                        <AssetLabel option={item} />
                      </SelectItemText>
                      <SelectItemIndicator />
                    </SelectItem>
                  ))}
                </SelectList>
              </SelectPopup>
            </SelectPositioner>
          </SelectPortal>
        </Select>
      )}
    </div>
  );
}

function PaywallArtwork({
  thumbnailUrl,
  structurePreview,
  failed,
  onError,
}: {
  thumbnailUrl?: string;
  structurePreview?: unknown;
  failed: boolean;
  onError: () => void;
}) {
  const structuralPreview = normalizePostPaywallPreview(structurePreview);
  return (
    <div className={cn(styles.artwork, 'bg-neutral-soft/60')} data-slot="paywall-artwork">
      {thumbnailUrl && !failed ? (
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={onError}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        structuralPreview && <PaywallStructureArtwork preview={structuralPreview} />
      )}
    </div>
  );
}

/** Shared reader/editor presentation. Reserve space for the configured cover
 * and keep footer actions outside scrollable content. Narrow feed previews can
 * grow to fit their summary and sale notices without an inner scroll area. */
export function PaywallPurchaseCard({
  title,
  description,
  thumbnailUrl,
  structurePreview,
  sale,
  saleEnded = false,
  inventory,
  maxSupply,
  reservationSeconds,
  onCheckInventory,
  checkingInventory = false,
  onRefresh,
  refreshing = false,
  options,
  optionId,
  stage,
  onOptionChange,
  onPurchase,
  onBack,
  onPay,
  onRetry,
  error,
  recovery = 'content',
  retrying = false,
  signedIn = true,
  preview = false,
  presentation,
  className,
}: {
  title?: string | null;
  description?: string | null;
  thumbnailUrl?: string;
  structurePreview?: unknown;
  sale?: PaywallSaleFields;
  saleEnded?: boolean;
  inventory?: PaywallInventory | null;
  maxSupply?: number | null;
  reservationSeconds?: number | null;
  onCheckInventory?: () => void;
  checkingInventory?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  options: PaywallCardOption[];
  optionId?: string;
  stage: PaywallCardStage;
  onOptionChange: (id: string) => void;
  onPurchase: () => void;
  onBack: () => void;
  onPay: () => void;
  onRetry?: () => void;
  error?: string;
  recovery?: 'content' | 'pending';
  retrying?: boolean;
  signedIn?: boolean;
  preview?: boolean;
  presentation?: 'article' | 'feed';
  className?: string;
}) {
  const copy = usePaywallReaderCopy();
  const dates = useClientDateTime(useUiLanguage());
  const saleState = usePaywallSaleState(sale);
  const [failedImage, setFailedImage] = useState<string>();
  const panel = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const statusHeading = useRef<HTMLHeadingElement>(null);
  const option =
    options.find((item) => item.id === optionId) ??
    options.find((item) => item.isDefault) ??
    options[0];
  const visibleTitle = title?.trim() || copy.title;
  const visibleDescription = description?.trim();
  const busy =
    stage === 'connecting' ||
    stage === 'signing' ||
    stage === 'settle' ||
    stage === 'loading';
  const view = busy
    ? 'progress'
    : stage === 'recovery'
      ? 'recovery'
      : saleState.state === 'public'
        ? 'public'
        : saleEnded || saleState.state === 'ended'
          ? 'ended'
          : stage;
  const previousView = useRef(view);

  useLayoutEffect(() => {
    const previous = previousView.current;
    previousView.current = view;
    if (previous === view) return;
    // Only the payment pane uses BUI TabsPanel motion. Keep the cover mounted so
    // its image and crop stay fixed; focus must not move the feed's scroll position.
    const animation = animatePurchasePanel(panel.current, view === 'preview');
    if (view !== 'ended' && view !== 'public')
      (action.current ?? statusHeading.current)?.focus({ preventScroll: true });
    return () => animation?.cancel();
  }, [view]);

  const artwork = (
    <PaywallArtwork
      thumbnailUrl={thumbnailUrl}
      structurePreview={structurePreview}
      failed={failedImage === thumbnailUrl}
      onError={() => setFailedImage(thumbnailUrl)}
    />
  );
  const marker = (
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-brand-text">
      <LockIcon className="size-4 shrink-0" aria-hidden="true" />
      {copy.section}
    </span>
  );
  // Loading also covers the initial access check, before any wallet approval.
  // Keep the steps neutral until the controller reports an actual payment stage.
  const progressIndex = stage === 'loading' ? -1 : stage === 'settle' ? 1 : 0;
  const stock = inventory ? getPaywallInventoryState(inventory) : undefined;
  const ownsReservation = reservationSeconds != null && reservationSeconds > 0;
  const reserved = stock === 'reserved' && !ownsReservation;
  const soldOut = stock === 'soldOut' && !ownsReservation;
  const quantity = inventory?.maxSupply ?? maxSupply;
  const reservationTime =
    stage === 'signing' && !preview && quantity && ownsReservation
      ? `${Math.floor(reservationSeconds / 60)}:${String(reservationSeconds % 60).padStart(2, '0')}`
      : null;
  const inventorySummary = quantity ? (
    <div className={styles.inventory} data-slot="paywall-inventory" role="status">
      <span className="text-xs text-muted-foreground">
        {copy.limitedQuantity.replace('{count}', String(quantity))}
      </span>
      {(inventory || ownsReservation) && (
        <span
          className={cn(
            'text-xs font-medium',
            ownsReservation || stock === 'available'
              ? 'text-brand-text'
              : 'text-muted-foreground',
          )}
        >
          {ownsReservation
            ? copy.reservationHeld
            : stock === 'available'
              ? copy.inventoryRemaining.replace('{count}', String(inventory.available))
              : paywallInventoryLabel(copy, inventory)}
        </span>
      )}
    </div>
  ) : null;
  const previewPrice = (
    <div className={styles.previewPrice}>
      <PaywallPrice option={option} />
      {option ? (
        <p className="mt-1 text-xs wrap-anywhere text-muted-foreground">
          <PaywallNetwork network={option.network} />
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{copy.unavailable}</p>
      )}
    </div>
  );

  return (
    <section
      className={cn(
        styles.root,
        'paywall-block my-4 w-full max-w-3xl min-w-0 text-foreground',
        className,
      )}
      data-slot="paywall-purchase-card"
      data-stage={view === 'progress' ? stage : view}
      aria-label={`${copy.section}: ${visibleTitle}`}
    >
      <div
        className={cn(
          styles.frame,
          'bg-card overflow-hidden rounded-2xl border border-border',
          presentation === 'feed' && view === 'preview' && styles.compactPreview,
        )}
        data-thumbnail={Boolean(thumbnailUrl)}
      >
        <div className={styles.panel} data-view={view}>
          <aside
            className={styles.cover}
            data-slot="paywall-cover"
            data-summary-visible={view !== 'preview'}
          >
            {artwork}
            <div
              className={cn(
                styles.summaryTitle,
                'border-t border-border-subtle bg-surface/95 backdrop-blur-sm',
              )}
              data-slot="paywall-cover-caption"
              aria-hidden={view === 'preview'}
            >
              <p className="line-clamp-2 text-sm leading-5 font-semibold wrap-anywhere">
                {visibleTitle}
              </p>
              {visibleDescription && (
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                  {visibleDescription}
                </p>
              )}
            </div>
          </aside>
          <div className={styles.contentViewport} data-slot="paywall-content-viewport">
            <div
              key={view}
              ref={panel}
              className={styles.content}
              data-slot="paywall-stage-panel"
            >
              <div className={styles.header}>
                <div className="flex min-w-0 items-center gap-2">
                  {view === 'options' ? (
                    <>
                      <Button
                        iconOnly
                        appearance="ghost"
                        tone="neutral"
                        size="sm"
                        className="-ml-2 size-10 shrink-0"
                        aria-label={copy.back}
                        onClick={handleAction(onBack)}
                      >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                      </Button>
                      <span className="text-sm font-semibold">{copy.confirm}</span>
                    </>
                  ) : busy ? (
                    <span className="text-sm font-semibold">{copy.progress}</span>
                  ) : (
                    marker
                  )}
                </div>
                <div className="-mr-2 flex shrink-0 items-center gap-1">
                  {(view === 'options' || view === 'progress' || view === 'recovery') && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {view === 'options' ? 2 : 3} / 3
                    </span>
                  )}
                  <PurchaseHelp
                    preview={preview}
                    multiple={options.length > 1}
                    limited={Boolean(quantity)}
                    availability={
                      view === 'ended' || view === 'public' ? view : undefined
                    }
                  />
                </div>
              </div>
              {saleState.showDeadline &&
                (view === 'preview' || view === 'options') &&
                sale?.saleEndsAt && (
                  <p className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-brand-border bg-brand-soft/40 px-2.5 py-2 text-xs leading-4 font-medium text-brand-text">
                    <span>{copy.saleDeadline}</span>
                    <time dateTime={sale.saleEndsAt} title={dates.timeZone}>
                      {dates.format(sale.saleEndsAt)}
                    </time>
                  </p>
                )}
              {view === 'ended' || view === 'public' ? (
                <>
                  <div
                    className={cn(styles.scroll, 'flex text-center')}
                    aria-live="polite"
                  >
                    <div className="m-auto space-y-3 py-2">
                      <h3
                        ref={statusHeading}
                        tabIndex={-1}
                        className="text-base font-semibold break-keep outline-none"
                      >
                        {view === 'public' ? copy.publicOpening : copy.saleEnded}
                      </h3>
                      <p className="text-xs leading-5 text-muted-foreground">
                        {view === 'public' ? copy.publicOpeningHint : copy.saleEndedHint}
                      </p>
                      {view === 'ended' && sale?.saleEndsAt && (
                        <p className="text-xs text-muted-foreground">
                          {copy.saleDeadline} · {dates.format(sale.saleEndsAt)}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    ref={action}
                    size="md"
                    className="mt-3 h-auto min-h-11 w-full shrink-0 whitespace-normal"
                    disabled={view === 'ended'}
                    loading={view === 'public' && refreshing}
                    onClick={handleAction(
                      view === 'public' ? (preview ? onPurchase : onRefresh) : undefined,
                    )}
                  >
                    {view === 'public'
                      ? preview
                        ? copy.previewPay
                        : copy.retry
                      : copy.saleEnded}
                  </Button>
                </>
              ) : view === 'preview' ? (
                <>
                  <div
                    className={styles.scroll}
                    data-has-description={Boolean(visibleDescription)}
                  >
                    <h3
                      className={cn(
                        styles.title,
                        'line-clamp-2 font-semibold wrap-anywhere',
                      )}
                    >
                      {visibleTitle}
                    </h3>
                    {visibleDescription && (
                      <p className="mt-2 line-clamp-2 text-sm leading-5 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                        {visibleDescription}
                      </p>
                    )}
                  </div>
                  <div
                    className={cn(styles.previewFooter, 'border-t border-border-subtle')}
                    data-limited={quantity ? true : undefined}
                  >
                    {inventorySummary ? (
                      <div className={styles.previewSummary}>
                        {previewPrice}
                        {inventorySummary}
                      </div>
                    ) : (
                      previewPrice
                    )}
                    <Button
                      ref={action}
                      size="md"
                      className={styles.purchaseButton}
                      onClick={handleAction(reserved ? onCheckInventory : onPurchase)}
                      disabled={
                        !option ||
                        soldOut ||
                        (reserved && !onCheckInventory) ||
                        saleEnded ||
                        saleState.state !== 'selling'
                      }
                      loading={reserved && checkingInventory}
                    >
                      {soldOut
                        ? copy.inventorySoldOut
                        : reserved
                          ? copy.checkInventory
                          : signedIn || preview
                            ? copy.purchase
                            : copy.login}
                    </Button>
                  </div>
                </>
              ) : view === 'options' ? (
                <>
                  <div className={cn(styles.scroll, 'space-y-4')}>
                    <div
                      className={cn(
                        styles.orderTitle,
                        'border-b border-border-subtle pb-3',
                      )}
                    >
                      <p className="mb-1 text-xs text-muted-foreground">{copy.item}</p>
                      <p
                        className="line-clamp-2 text-sm leading-5 font-medium wrap-anywhere"
                        title={visibleTitle}
                      >
                        {visibleTitle}
                      </p>
                    </div>
                    {error && (
                      <p role="alert" className="text-xs leading-5 text-danger-text">
                        {error}
                      </p>
                    )}
                    <PaymentAsset
                      options={options}
                      option={option}
                      onChange={onOptionChange}
                    />
                  </div>
                  <div
                    className={cn(styles.checkoutFooter, 'border-t border-border-subtle')}
                  >
                    {inventorySummary ? (
                      <div className={cn(styles.previewSummary, 'mb-3')}>
                        <div className={styles.previewPrice}>
                          <PaywallPrice option={option} />
                        </div>
                        {inventorySummary}
                      </div>
                    ) : (
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="text-xs font-medium text-muted-foreground">
                          {copy.total}
                        </span>
                        <PaywallPrice option={option} />
                      </div>
                    )}
                    <Button
                      ref={action}
                      size="md"
                      className="h-auto min-h-11 w-full whitespace-normal"
                      onClick={handleAction(reserved ? onCheckInventory : onPay)}
                      disabled={
                        !option ||
                        soldOut ||
                        (reserved && !onCheckInventory) ||
                        saleEnded ||
                        saleState.state !== 'selling'
                      }
                      loading={reserved && checkingInventory}
                    >
                      <WalletIcon className="size-4 shrink-0" aria-hidden="true" />
                      {soldOut
                        ? copy.inventorySoldOut
                        : reserved
                          ? copy.checkInventory
                          : preview
                            ? copy.previewPay
                            : copy.pay
                                .replace(
                                  '{amount}',
                                  option ? formatPaywallAmount(option.priceDisplay) : '',
                                )
                                .replace('{symbol}', option?.tokenSymbol ?? '')}
                    </Button>
                  </div>
                </>
              ) : busy ? (
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  className={cn(styles.scroll, 'flex text-center')}
                >
                  <div className={styles.progress}>
                    <div className={styles.progressRow}>
                      {reservationTime && (
                        <div
                          className="min-w-0 text-left text-xs leading-3 text-brand-text"
                          title={copy.reservationTime}
                        >
                          <span aria-hidden="true" className="line-clamp-2 wrap-anywhere">
                            {copy.reservationTime}
                          </span>
                          <span
                            role="timer"
                            aria-label={copy.reservationTime}
                            className="mt-0.5 block font-semibold tabular-nums"
                          >
                            {reservationTime}
                          </span>
                        </div>
                      )}
                      <span
                        className={cn(
                          styles.progressIcon,
                          'flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text',
                        )}
                      >
                        {stage === 'settle' ? (
                          <ButtonSpinner className="size-5 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <WalletIcon className="size-5" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                    <PaywallPrice option={option} />
                    <h3
                      ref={statusHeading}
                      tabIndex={-1}
                      className="text-base leading-6 font-semibold break-keep outline-none"
                    >
                      {copy[stage]}
                    </h3>
                    <p className="text-xs leading-5 text-muted-foreground">
                      {copy[`${stage}Hint`]}
                    </p>
                    {error && (
                      <p role="alert" className="text-xs leading-5 text-danger-text">
                        {error}
                      </p>
                    )}
                    {option && (
                      <p className="text-xs text-muted-foreground">
                        <PaywallNetwork network={option.network} />
                      </p>
                    )}
                    <ol
                      className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]"
                      aria-label={copy.progress}
                    >
                      {[copy.approvalStep, copy.confirmStep, copy.openStep].map(
                        (label, index) => (
                          <li
                            key={label}
                            aria-current={index === progressIndex ? 'step' : undefined}
                            className={cn(
                              'flex items-center gap-3',
                              index === progressIndex
                                ? 'font-medium text-brand-text'
                                : 'text-muted-foreground',
                            )}
                          >
                            {index > 0 && (
                              <span aria-hidden="true" className="text-muted-foreground">
                                →
                              </span>
                            )}
                            {label}
                          </li>
                        ),
                      )}
                    </ol>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={cn(styles.scroll, 'flex text-center')}
                    aria-live="polite"
                  >
                    <div className="m-auto space-y-3 py-2">
                      {recovery === 'content' && (
                        <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-brand-text">
                          <Check className="size-4" aria-hidden="true" />
                          {copy.paid}
                        </p>
                      )}
                      <h3
                        ref={statusHeading}
                        tabIndex={-1}
                        className="text-base font-semibold break-keep outline-none"
                      >
                        {recovery === 'content' ? copy.reloadTitle : copy.pendingTitle}
                      </h3>
                      <p className="text-xs leading-5 text-muted-foreground">
                        {recovery === 'content' ? copy.reloadHint : copy.pendingHint}
                      </p>
                      {error && (
                        <p role="alert" className="text-xs leading-5 text-danger-text">
                          {error}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    ref={action}
                    size="md"
                    className="mt-3 h-auto min-h-11 w-full shrink-0 whitespace-normal"
                    loading={retrying}
                    onClick={handleAction(onRetry)}
                  >
                    {recovery === 'content' ? copy.retry : copy.check}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
