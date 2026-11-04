import { CheckIcon, ImagePlusIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useId, useRef, useState } from 'react';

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

import { usePaywallCopy } from './paywall-copy';
import {
  createPaywallKey,
  createPaywallOption,
  parsePaywallOptions,
  type PaywallPaymentOption,
  validatePaywallPrice,
} from './paywall-document';
import { PaywallOverlay } from './paywall-overlay';
import { parsePaywallSalePolicy, settingsSalePolicyJson } from './paywall-sale-policy';
import {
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
  paymentEditable?: boolean;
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
  paymentEditable = false,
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
  }));
  const [saleChanged, setSaleChanged] = useState(false);
  const [options, setOptions] = useState<PaywallPaymentOption[]>(() => {
    if (initialValue) {
      try {
        return parsePaywallOptions(initialValue.optionsJson);
      } catch {
        return [];
      }
    }
    return [
      createPaywallOption(
        capabilities?.currencies[0] ?? { network: '', tokenSymbol: '' },
      ),
    ];
  });
  const [confirmUnwrap, setConfirmUnwrap] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currencies = capabilities?.currencies ?? [];
  const values = options.map((option) =>
    !option.network && !option.token && !initialValue && currencies[0]
      ? { ...option, network: currencies[0].network, token: currencies[0].tokenSymbol }
      : option,
  );
  const invalidExisting = Boolean(initialValue && !options.length);
  const unsupported = Boolean(
    initialValue &&
    capabilities &&
    values.some(
      (option) => !currencies.some((currency) => currency.id === currencyId(option)),
    ),
  );
  // If a historical rail disappears, do not normalize it away or rewrite its
  // serialized fields when the author is only updating the public introduction.
  const preservePayment =
    (published && !paymentEditable) ||
    unsupported ||
    Boolean(initialValue && !capabilities);
  const locked = Boolean(disabled || pending);
  const paymentLocked = locked || preservePayment || !capabilities;
  const thumbnail = parsePaywallThumbnail(thumbnailJson);
  const thumbnailUrl =
    thumbnail.url ||
    thumbnailChoices.find((choice) => choice.fileId === thumbnail.fileId)?.url;
  const nextCurrency = currencies.find(
    (currency) =>
      !values.some((option) => currency.id === currencyId(option)) &&
      (!values[0]?.network || currency.network === values[0].network),
  );
  const updateOption = (index: number, patch: Partial<PaywallPaymentOption>) =>
    setOptions(
      values.map((option, i) => (i === index ? { ...option, ...patch } : option)),
    );

  const apply = async () => {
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
      if (!capabilities?.currencies.length || !values.length) {
        setError(copy.noCurrencies);
        return;
      }
      if (new Set(values.map((option) => option.network)).size !== 1) {
        setError(copy.invalidNetwork);
        return;
      }
      if (
        values.length > capabilities.maxOptions ||
        new Set(values.map(currencyId)).size !== values.length ||
        values.some((option) => {
          const currency = currencies.find(
            (currency) => currency.id === currencyId(option),
          );
          return (
            !currency ||
            !validatePaywallPrice(option.price.trim(), currency.tokenDecimals)
          );
        })
      ) {
        setError(copy.invalidPrice);
        return;
      }
    }
    let salePolicyJson: string;
    try {
      salePolicyJson = settingsSalePolicyJson({
        initial: initialValue ? (initialValue.salePolicyJson ?? '') : undefined,
        changed: saleChanged,
        published,
        ...sale,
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
  const footer = confirmUnwrap ? (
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
        disabled={disabled || invalidExisting || (!initialValue && !capabilities)}
        onClick={() => void apply()}
      >
        {initialValue ? copy.apply : copy.create}
      </Button>
    </>
  );
  return (
    <PaywallOverlay
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
      title={confirmUnwrap ? copy.unwrapTitle : initialValue ? copy.edit : copy.create}
      description={
        confirmUnwrap
          ? copy.unwrapDescription
          : published
            ? copy.publishedIntro
            : copy.intro
      }
      footer={footer}
    >
      {confirmUnwrap ? (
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
          {published && (
            <p className="rounded-lg bg-neutral-soft p-3 text-xs leading-relaxed text-muted-foreground">
              {paymentEditable ? copy.revisable : copy.frozen}
            </p>
          )}
          {unsupported && !published && (
            <p className="rounded-lg bg-neutral-soft p-3 text-xs leading-relaxed text-muted-foreground">
              {copy.unavailable}
            </p>
          )}
          {(loading || capabilityError || (!capabilities && !loading)) && (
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
              const available = currencies.filter(
                (candidate) =>
                  (candidate.id === currencyId(option) ||
                    !values.some((value) => currencyId(value) === candidate.id)) &&
                  (values.length < 2 ||
                    candidate.network === values.find((_, i) => i !== index)?.network),
              );
              const items = available.map((item) => ({
                value: item.id,
                label: item.tokenSymbol,
                secondaryLabel: item.networkLabel,
              }));
              if (!items.some((item) => item.value === currencyId(option)))
                items.unshift({
                  value: currencyId(option),
                  label: option.token,
                  secondaryLabel: option.network,
                });
              return (
                <div
                  key={option.id}
                  className="space-y-3 rounded-xl border border-border-subtle p-3 t:p-4"
                  data-paywall-option={option.id}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {copy.method}
                      {values.length > 1 ? ` ${index + 1}` : ''}
                    </span>
                    {!preservePayment && values.length > 1 && (
                      <Button
                        appearance="ghost"
                        tone="neutral"
                        size="xs"
                        iconOnly
                        aria-label={`${copy.removeMethod} ${index + 1}`}
                        disabled={paymentLocked}
                        onClick={() => {
                          const remaining = values.filter((_, i) => i !== index);
                          if (!remaining.some((value) => value.isDefault === 'true'))
                            remaining[0] = { ...remaining[0], isDefault: 'true' };
                          setOptions(remaining);
                        }}
                      >
                        <Trash2Icon aria-hidden="true" className="size-4" />
                      </Button>
                    )}
                  </div>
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
                        onChange={(value) => {
                          const selected = currencies.find((item) => item.id === value);
                          if (selected)
                            updateOption(index, {
                              network: selected.network,
                              token: selected.tokenSymbol,
                            });
                        }}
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
                          disabled={locked}
                          placeholder="0.00"
                          className="pr-20 text-lg font-semibold tabular-nums"
                          onValueChange={(value) => updateOption(index, { price: value })}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                          {option.token}
                        </span>
                      </div>
                    </div>
                  </div>
                  {currency && !preservePayment && (
                    <p className="text-xs text-muted-foreground">
                      {copy.decimalHint.replace(
                        '{decimals}',
                        String(currency.tokenDecimals),
                      )}
                    </p>
                  )}
                  {values.length > 1 && (
                    <Button
                      appearance="ghost"
                      tone={option.isDefault === 'true' ? 'brand' : 'neutral'}
                      size="xs"
                      disabled={paymentLocked}
                      aria-pressed={option.isDefault === 'true'}
                      onClick={() =>
                        setOptions(
                          values.map((value, i) => ({
                            ...value,
                            isDefault: i === index ? 'true' : 'false',
                          })),
                        )
                      }
                    >
                      {option.isDefault === 'true' && (
                        <CheckIcon aria-hidden="true" className="size-3.5" />
                      )}
                      {option.isDefault === 'true'
                        ? copy.defaultMethod
                        : copy.makeDefault}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          {!preservePayment &&
            nextCurrency &&
            values.length < (capabilities?.maxOptions ?? 3) && (
              <Button
                appearance="outline"
                tone="neutral"
                size="sm"
                disabled={paymentLocked}
                onClick={() =>
                  setOptions([
                    ...values,
                    { ...createPaywallOption(nextCurrency), isDefault: 'false' },
                  ])
                }
              >
                <PlusIcon aria-hidden="true" className="size-4" />
                {copy.addMethod}
              </Button>
            )}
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
                      disabled={locked}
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
                      disabled={locked}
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
                      {onUploadThumbnail && (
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
                      {thumbnailJson && (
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
            <PaywallSaleSettings
              value={sale}
              published={published}
              disabled={locked || initialSale.invalid}
              onChange={(value) => {
                setSale(value);
                setSaleChanged(true);
              }}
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
  onChange,
}: {
  value: string;
  items: { value: string; label: string; secondaryLabel?: string }[];
  labelId: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Select<string>
      value={value}
      items={items}
      disabled={disabled}
      onValueChange={(value) => {
        if (value !== null) onChange(value);
      }}
    >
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
                <SelectItem key={item.value} value={item.value}>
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
