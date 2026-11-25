import { CheckIcon, ImagePlusIcon } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { Network } from '~/common/network';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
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
import { TextArea } from '~/components/ui/primitives/text-area';
import type { PaywallCapabilities } from '~/lib/api/compose/paywall.api';
import { isPriceInput, maxPriceFractionDigits } from '~/lib/numbers/price-input';

import { usePaywallCopy } from './paywall-copy';
import {
  createPaywallKey,
  createPaywallOption,
  parsePaywallOptions,
  type PaywallPaymentOption,
  validatePaywallPrice,
} from './paywall-document';
import { PaywallOverlay } from './paywall-overlay';
import {
  isPaywallQuantity,
  parsePaywallSalePolicy,
  settingsSalePolicyJson,
} from './paywall-sale-policy';
import {
  PaywallLimitedSaleSettings,
  PaywallSaleSettings,
  type PaywallSaleSettingsValue,
} from './paywall-sale-settings';
import { parsePaywallThumbnail } from './paywall-thumbnail';

export type PaywallSettingsValue = {
  key: string;
  title: string;
  description: string;
  optionsJson: string;
  thumbnailJson: string;
  salePolicyJson?: string;
};
export type PaywallThumbnailChoice = { fileId: string; url: string; label: string };
export type PaywallSettingsProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: PaywallSettingsValue | null;
  capabilities: PaywallCapabilities | null;
  published: boolean;
  disabled?: boolean;
  loading?: boolean;
  capabilityError?: string | null;
  onRetry?: () => void;
  onApply: (value: PaywallSettingsValue) => void | Promise<void>;
  onUnwrap?: () => void | Promise<void>;
  thumbnailChoices?: PaywallThumbnailChoice[];
  onUploadThumbnail?: (file: File) => Promise<string>;
};

const currencyId = (option: Pick<PaywallPaymentOption, 'network' | 'token'>) =>
  `${option.network}:${option.token}`;

/** Mount with a fresh session key when opening. Every field is local until Apply;
 * cancel/close never updates the editor or sends an incomplete price to autosave. */
export function PaywallSettings({
  open,
  onOpenChange,
  initialValue,
  capabilities,
  published,
  disabled,
  loading,
  capabilityError,
  onRetry,
  onApply,
  onUnwrap,
  thumbnailChoices = [],
  onUploadThumbnail,
}: PaywallSettingsProps) {
  const copy = usePaywallCopy();
  const id = useId();
  const inputFile = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initialValue?.title ?? '');
  const [description, setDescription] = useState(initialValue?.description ?? '');
  const [thumbnailJson, setThumbnailJson] = useState(initialValue?.thumbnailJson ?? '');
  const [initialSale] = useState(() => {
    try {
      return {
        policy: parsePaywallSalePolicy(initialValue?.salePolicyJson),
        invalid: false,
      };
    } catch {
      return { policy: undefined, invalid: true };
    }
  });
  const [sale, setSale] = useState<PaywallSaleSettingsValue>(() => ({
    enabled: Boolean(initialSale.policy?.saleEndsAt),
    saleEndsAt: initialSale.policy?.saleEndsAt ?? '',
    freeUnlockAfterSale: initialSale.policy?.freeUnlockAfterSale ?? false,
    quantityLimited: initialSale.policy?.maxSupply != null,
    maxSupply: initialSale.policy?.maxSupply ?? null,
  }));
  const [saleChanged, setSaleChanged] = useState(false);
  const changeSale = (value: PaywallSaleSettingsValue) => {
    setSale(value);
    setSaleChanged(true);
  };
  const currencies = capabilities?.currencies ?? [];
  const boutCurrency = currencies.find(
    (currency) =>
      currency.network === Network.GIWA_SEPOLIA && currency.tokenSymbol === 'BOUT',
  );
  const priceDecimals = Math.min(
    boutCurrency?.tokenDecimals ?? maxPriceFractionDigits,
    maxPriceFractionDigits,
  );
  const [initialOptions] = useState<PaywallPaymentOption[]>(() => {
    if (initialValue) {
      try {
        return parsePaywallOptions(initialValue.optionsJson);
      } catch {
        return [];
      }
    }
    return [createPaywallOption(boutCurrency ?? { network: '', tokenSymbol: '' })];
  });
  const [options, setOptions] = useState(initialOptions);
  const [confirmUnwrap, setConfirmUnwrap] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const values = options.map((option) =>
    !initialValue && boutCurrency
      ? { ...option, network: boutCurrency.network, token: boutCurrency.tokenSymbol }
      : option,
  );
  const invalidExisting = Boolean(initialValue && !options.length);
  const unsupported = Boolean(
    initialValue && (values.length !== 1 || currencyId(values[0]) !== boutCurrency?.id),
  );
  // Preserve the saved terms of sections configured before the BOUT-only editor.
  const preservePayment = published || unsupported;
  const locked = Boolean(disabled || pending);
  const settingsLocked = locked || published;
  const paymentLocked = settingsLocked || preservePayment || !boutCurrency;
  const thumbnail = parsePaywallThumbnail(thumbnailJson);
  const thumbnailUrl =
    thumbnail.url ||
    thumbnailChoices.find((choice) => choice.fileId === thumbnail.fileId)?.url;

  const apply = async () => {
    if (settingsLocked) return;
    setError(null);
    if (initialSale.invalid) {
      setError(copy.saleInvalid);
      return;
    }
    if (invalidExisting) {
      setError(copy.invalidOptions);
      return;
    }
    if (!preservePayment) {
      if (!boutCurrency) {
        setError(copy.noCurrencies);
        return;
      }
      // An unrelated edit may keep an existing price at its original token precision.
      const unchangedPrice =
        initialValue && values[0]?.price === initialOptions[0]?.price;
      if (
        values.length !== 1 ||
        currencyId(values[0]) !== boutCurrency.id ||
        !validatePaywallPrice(
          values[0].price,
          unchangedPrice ? boutCurrency.tokenDecimals : priceDecimals,
        )
      ) {
        setError(copy.invalidPrice.replace('{decimals}', String(priceDecimals)));
        return;
      }
    }
    let salePolicyJson: string;
    if (
      !published &&
      capabilities?.limitedSalesEnabled &&
      sale.quantityLimited &&
      !isPaywallQuantity(sale.maxSupply)
    ) {
      setError(copy.saleQuantityInvalid);
      return;
    }
    try {
      salePolicyJson = settingsSalePolicyJson({
        initial: initialValue ? (initialValue.salePolicyJson ?? '') : undefined,
        changed: saleChanged,
        published,
        ...sale,
        maxSupply: capabilities?.limitedSalesEnabled
          ? sale.quantityLimited
            ? sale.maxSupply
            : null
          : undefined,
      });
    } catch {
      setError(copy.saleInvalid);
      return;
    }
    if (
      !published &&
      (!initialValue || saleChanged) &&
      sale.enabled &&
      Date.parse(sale.saleEndsAt) <= Date.now()
    ) {
      setError(copy.saleFuture);
      return;
    }
    setPending(true);
    try {
      await onApply({
        key: initialValue?.key ?? createPaywallKey(),
        title: title.trim(),
        description: description.trim(),
        thumbnailJson,
        salePolicyJson,
        optionsJson:
          preservePayment && initialValue
            ? initialValue.optionsJson
            : JSON.stringify(
                values.map((option) => ({ ...option, price: option.price.trim() })),
              ),
      });
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.applyFailed);
    } finally {
      setPending(false);
    }
  };
  const unwrap = async () => {
    if (published || !onUnwrap) return;
    setPending(true);
    setError(null);
    try {
      await onUnwrap();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.applyFailed);
    } finally {
      setPending(false);
    }
  };
  const unwrapping = !published && confirmUnwrap;
  const footer = published ? (
    <Button appearance="outline" tone="neutral" onClick={() => onOpenChange(false)}>
      {copy.close}
    </Button>
  ) : unwrapping ? (
    <>
      <Button
        appearance="outline"
        tone="neutral"
        disabled={locked}
        onClick={() => setConfirmUnwrap(false)}
      >
        {copy.back}
      </Button>
      <Button loading={pending} disabled={disabled} onClick={() => void unwrap()}>
        {copy.unwrapConfirm}
      </Button>
    </>
  ) : (
    <>
      <Button
        appearance="outline"
        tone="neutral"
        disabled={locked}
        onClick={() => onOpenChange(false)}
      >
        {copy.cancel}
      </Button>
      <Button
        loading={pending}
        disabled={disabled || invalidExisting || (!initialValue && !boutCurrency)}
        onClick={() => void apply()}
      >
        {initialValue ? copy.apply : copy.create}
      </Button>
    </>
  );
  return (
    <PaywallOverlay
      open={open}
      responsiveDrawer
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
      title={unwrapping ? copy.unwrapTitle : initialValue ? copy.edit : copy.create}
      description={
        unwrapping ? copy.unwrapDescription : published ? copy.publishedIntro : copy.intro
      }
      footer={footer}
    >
      {unwrapping ? (
        error && (
          <p role="alert" className="text-sm text-danger-text">
            {error}
          </p>
        )
      ) : (
        <div className="space-y-5" data-slot="paywall-settings">
          {capabilities?.revenuePolicy && (
            <div className="rounded-lg border border-border-subtle bg-surface-raised p-3 text-xs leading-relaxed">
              <p>{copy.revenuePolicy}</p>
              <p className="mt-1 text-muted-foreground">{copy.reservePolicy}</p>
            </div>
          )}
          {unsupported && !invalidExisting && !published && capabilities && (
            <p className="rounded-lg bg-neutral-soft p-3 text-xs leading-relaxed text-muted-foreground">
              {copy.unavailable}
            </p>
          )}
          {!published &&
            (loading ||
              capabilityError ||
              !capabilities ||
              (!initialValue && !boutCurrency)) && (
              <div className="space-y-2 text-sm text-muted-foreground" role="status">
                <p>{loading ? copy.loading : capabilityError || copy.noCurrencies}</p>
                {!loading && onRetry && (
                  <Button appearance="outline" tone="neutral" size="sm" onClick={onRetry}>
                    {copy.retry}
                  </Button>
                )}
              </div>
            )}
          {invalidExisting && (
            <p role="alert" className="text-sm text-danger-text">
              {copy.invalidOptions}
            </p>
          )}
          {values.length > 1 && (
            <p className="text-xs text-muted-foreground">{copy.chooseOne}</p>
          )}
          <div className="space-y-3">
            {values.map((option, index) => {
              const currency = currencies.find(
                (currency) => currency.id === currencyId(option),
              );
              const items = currencies.map((item) => ({
                value: item.id,
                label: item.tokenSymbol,
                secondaryLabel: item.networkLabel,
                disabled: item.id !== boutCurrency?.id,
              }));
              if (!items.some((item) => item.value === currencyId(option)))
                items.unshift({
                  value: currencyId(option),
                  label: option.token,
                  secondaryLabel: option.network,
                  disabled: true,
                });
              return (
                <div
                  key={option.id}
                  className="space-y-3 rounded-xl border border-border-subtle p-3 t:p-4"
                  data-paywall-option={option.id}
                >
                  <p className="text-xs font-medium text-muted-foreground">
                    {copy.method}
                    {values.length > 1 ? ` ${index + 1}` : ''}
                  </p>
                  <div className="grid grid-cols-1 gap-3 t:grid-cols-[1fr_1fr]">
                    <div className="min-w-0 space-y-1.5">
                      <label
                        id={`${id}-currency-${index}`}
                        className="text-xs text-muted-foreground"
                      >
                        {copy.currencies}
                      </label>
                      <PaywallSelect
                        value={currencyId(option)}
                        items={items}
                        labelId={`${id}-currency-${index}`}
                        disabled={paymentLocked}
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <label
                        htmlFor={`${id}-price-${index}`}
                        className="text-xs text-muted-foreground"
                      >
                        {copy.price}
                      </label>
                      <div className="relative">
                        <Input
                          id={`${id}-price-${index}`}
                          inputMode="decimal"
                          value={option.price}
                          readOnly={paymentLocked}
                          disabled={settingsLocked}
                          placeholder="0.001"
                          className="pr-20 text-lg font-semibold tabular-nums"
                          onValueChange={(price) => {
                            if (paymentLocked) return;
                            // Allow backspacing an older, more precise price.
                            if (
                              isPriceInput(price, priceDecimals) ||
                              option.price.startsWith(price)
                            )
                              setOptions([{ ...option, price }]);
                          }}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                          {option.token}
                        </span>
                      </div>
                    </div>
                  </div>
                  {currency && !preservePayment && (
                    <p className="text-xs text-muted-foreground">
                      {copy.decimalHint.replace('{decimals}', String(priceDecimals))}
                    </p>
                  )}
                  {values.length > 1 && option.isDefault === 'true' && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CheckIcon aria-hidden="true" className="size-3.5" />
                      {copy.defaultMethod}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <Accordion multiple>
            <AccordionItem value="section-info" className="data-open:bg-transparent">
              <AccordionHeader>
                <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
                  {copy.publicDetails}
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel keepMounted>
                <AccordionContent className="space-y-4 pt-2 text-foreground">
                  <div className="space-y-1.5">
                    <label htmlFor={`${id}-title`} className="text-sm font-medium">
                      {copy.title}
                    </label>
                    <Input
                      id={`${id}-title`}
                      value={title}
                      maxLength={120}
                      placeholder={copy.titlePlaceholder}
                      readOnly={published}
                      disabled={settingsLocked}
                      onValueChange={setTitle}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`${id}-description`} className="text-sm font-medium">
                      {copy.description}
                    </label>
                    <TextArea
                      id={`${id}-description`}
                      value={description}
                      maxLength={500}
                      rows={3}
                      placeholder={copy.descriptionPlaceholder}
                      readOnly={published}
                      disabled={settingsLocked}
                      onValueChange={setDescription}
                      className="text-base t:text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{copy.thumbnail}</p>
                    {thumbnailUrl && (
                      <img
                        src={thumbnailUrl}
                        alt={copy.thumbnail}
                        className="h-28 max-w-full rounded-lg object-cover"
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {!published && onUploadThumbnail && (
                        <>
                          <input
                            ref={inputFile}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.currentTarget.files?.[0];
                              event.currentTarget.value = '';
                              if (!file) return;
                              setPending(true);
                              setError(null);
                              void onUploadThumbnail(file)
                                .then(setThumbnailJson)
                                .catch((cause) =>
                                  setError(
                                    cause instanceof Error
                                      ? cause.message
                                      : copy.uploadFailed,
                                  ),
                                )
                                .finally(() => setPending(false));
                            }}
                          />
                          <Button
                            appearance="outline"
                            tone="neutral"
                            size="sm"
                            disabled={locked}
                            onClick={() => inputFile.current?.click()}
                          >
                            <ImagePlusIcon aria-hidden="true" className="size-4" />
                            {copy.uploadThumbnail}
                          </Button>
                        </>
                      )}
                      {!published && thumbnailJson && (
                        <Button
                          appearance="ghost"
                          tone="neutral"
                          size="sm"
                          disabled={locked}
                          onClick={() => setThumbnailJson('')}
                        >
                          {copy.removeThumbnail}
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{copy.publicHint}</p>
                </AccordionContent>
              </AccordionPanel>
            </AccordionItem>
            <PaywallLimitedSaleSettings
              value={sale}
              published={published}
              available={capabilities?.limitedSalesEnabled === true}
              disabled={locked || initialSale.invalid}
              onChange={changeSale}
            />
            <PaywallSaleSettings
              value={sale}
              published={published}
              disabled={locked || initialSale.invalid}
              onChange={changeSale}
            />
          </Accordion>
          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}
          {initialValue && !published && onUnwrap && (
            <Button
              appearance="ghost"
              tone="neutral"
              size="sm"
              disabled={locked}
              onClick={() => setConfirmUnwrap(true)}
            >
              {copy.unwrap}
            </Button>
          )}
        </div>
      )}
    </PaywallOverlay>
  );
}

export function PaywallSelect({
  value,
  items,
  labelId,
  disabled,
}: {
  value: string;
  items: { value: string; label: string; secondaryLabel?: string; disabled?: boolean }[];
  labelId: string;
  disabled?: boolean;
}) {
  return (
    <Select<string> value={value} items={items} disabled={disabled}>
      <SelectTrigger aria-labelledby={labelId} className="w-full min-w-0">
        <SelectValue>
          {() => {
            const item = items.find((item) => item.value === value);
            return item ? <PaywallSelectLabel item={item} /> : null;
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectPortal>
        <SelectPositioner sideOffset={6} alignItemWithTrigger={false}>
          <SelectPopup>
            <SelectList>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
                  <SelectItemText className="w-full">
                    <PaywallSelectLabel item={item} />
                  </SelectItemText>
                  <SelectItemIndicator />
                </SelectItem>
              ))}
            </SelectList>
          </SelectPopup>
        </SelectPositioner>
      </SelectPortal>
    </Select>
  );
}

/** Keep the token and its network distinct in both the trigger and the menu. */
function PaywallSelectLabel({
  item,
}: {
  item: { label: string; secondaryLabel?: string };
}) {
  if (!item.secondaryLabel) return <span>{item.label}</span>;
  return (
    <span className="flex w-full min-w-0 items-center justify-between gap-2">
      <span className="min-w-0 truncate">{item.label}</span>{' '}
      <span
        className="max-w-[65%] min-w-0 truncate text-right text-xs font-normal text-muted-foreground"
        title={item.secondaryLabel}
      >
        {item.secondaryLabel}
      </span>
    </span>
  );
}
