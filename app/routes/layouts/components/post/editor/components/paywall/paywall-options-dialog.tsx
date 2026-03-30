import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { getAddress } from 'viem';

import { PayableToken } from '~/common/config';
import { ValidityStatus } from '~/common/constants';
import { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import CryptoIcon from '~/components/ui/crypto-icon';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldNumberInput,
  FieldSelect,
  FieldValidity,
} from '~/components/ui/field';
import NetworkIcon from '~/components/ui/network-icon';
import { SelectItem } from '~/components/ui/select';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn, interpolate } from '~/lib/utils';

import type { PaywallOptionItem } from '../../types/paywall-block.types';

const MAX_OPTIONS = 3;

const PAYABLE_TOKENS = [
  PayableToken.USDC,
  PayableToken.USDT,
] as const satisfies readonly PayableToken[];
const NETWORKS = [Network.BASE] as const satisfies readonly Network[];

function createOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

function createDefaultOption(nextIndex = 0): PaywallOptionItem {
  return {
    id: createOptionId(),
    optionLabel: '',
    network: Network.BASE,
    token: PayableToken.USDC,
    price: '',
    payTo: '',
    settlementMethod: 'x402',
    isDefault: nextIndex === 0 ? 'true' : 'false',
  };
}

function normalizeOptions(options: PaywallOptionItem[]): PaywallOptionItem[] {
  if (options.length === 0) return [createDefaultOption(0)];
  const hasDefault = options.some((option) => option.isDefault === 'true');
  if (hasDefault) return options;
  return options.map((option, index) => ({
    ...option,
    isDefault: index === 0 ? 'true' : 'false',
  }));
}

function validatePrice(value: string) {
  const normalizedValue = value.replaceAll(',', '').trim();
  if (!normalizedValue) {
    return ValidityStatus.VALUE_MISSING;
  }
  const num = Number(normalizedValue);
  if (!Number.isFinite(num)) {
    return ValidityStatus.INVALID_NUMBER;
  }
  if (num <= 0) {
    return ValidityStatus.TOO_SMALL;
  }
  return null;
}

function validateAddress(value?: string) {
  if (!value) return ValidityStatus.VALUE_MISSING;
  try {
    getAddress(value);
    return null;
  } catch (_) {
    return ValidityStatus.INVALID_ADDRESS;
  }
}

function buildTokenNetworkKey(option?: Partial<PaywallOptionItem>) {
  const token = String(option?.token ?? '').trim();
  const network = String(option?.network ?? '').trim();
  return `${token}::${network}`;
}

function hasDuplicateTokenNetwork(options: PaywallOptionItem[], currentIndex: number) {
  const current = options[currentIndex];
  if (!current?.token || !current?.network) return false;

  const currentKey = buildTokenNetworkKey(current);

  return options.some((option, index) => {
    if (index === currentIndex) return false;
    return buildTokenNetworkKey(option) === currentKey;
  });
}

interface PaywallOptionsFormValues {
  options: PaywallOptionItem[];
}

interface Props {
  open: boolean;
  value: PaywallOptionItem[];
  onSave: (value: PaywallOptionItem[]) => void;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export default function PaywallOptionsDialog({
  open,
  value,
  onSave,
  onOpenChange,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const toast = useToast();

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    // setValue,
    trigger,
  } = useForm<PaywallOptionsFormValues>({
    defaultValues: {
      options: normalizeOptions(value.length > 0 ? value : [createDefaultOption(0)]),
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const { fields, append, replace /* , remove */ } = useFieldArray({
    control,
    name: 'options',
    keyName: 'formKey',
  });

  const watchedOptions = useWatch({
    control,
    name: 'options',
  });

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      reset({
        options: normalizeOptions(value.length > 0 ? value : [createDefaultOption(0)]),
      });
    });
  }, [open, reset, value]);

  // const setDefaultOption = (optionId: string) => {
  //   const current = getValues('options');
  //   const next = current.map((option) => ({
  //     ...option,
  //     isDefault: option.id === optionId ? 'true' : 'false',
  //   }));
  //   replace(next as any);
  // };

  const addOption = () => {
    const current = getValues('options');
    if (current.length >= MAX_OPTIONS) {
      toast.add({
        title: interpolate(t.sideBar.feed.paywall.upToOptions, { number: MAX_OPTIONS }),
        type: 'warning',
      });
      return;
    }
    append(createDefaultOption(current.length));
  };

  const removeOption = (index: number) => {
    const current = getValues('options');
    if (current.length <= 1) {
      replace([createDefaultOption(0)]);
      return;
    }
    const next = current.filter((_, i) => i !== index);
    replace(normalizeOptions(next));
  };

  const validateUniqueTokenNetwork = (index: number) => {
    const options = getValues('options');
    if (hasDuplicateTokenNetwork(options, index)) {
      return t.sideBar.feed.paywall.duplicateTokenNetworkOption;
    }
    return true;
  };

  const onValid = (data: PaywallOptionsFormValues) => {
    const normalized = normalizeOptions(data.options).map((option) => ({
      ...option,
      price: String(option.price ?? '').trim(),
      payTo: String(option.payTo ?? '').trim(),
      optionLabel: String(option.optionLabel ?? '').trim(),
      settlementMethod: option.settlementMethod || 'x402',
    }));
    onSave(normalized);
    onOpenChange?.(false);
  };

  const onInvalid = (errors: any) => {
    const hasDuplicateError = fields.some((_, index) => {
      const tokenError = errors?.options?.[index]?.token?.message;
      const networkError = errors?.options?.[index]?.network?.message;
      return (
        tokenError === t.sideBar.feed.paywall.duplicateTokenNetworkOption ||
        networkError === t.sideBar.feed.paywall.duplicateTokenNetworkOption
      );
    });
    toast.add({
      title: hasDuplicateError
        ? t.sideBar.feed.paywall.duplicateTokenNetworkOption
        : t.sideBar.feed.paywall.invalidSubmission,
      type: 'warning',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        showCloseButton={false}
        className={cn('w-full max-w-180! p-0', className)}
      >
        <form onSubmit={handleSubmit(onValid, onInvalid)} className="flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b px-4 py-3">
            <div>
              <h3 className="text-lg font-semibold">
                {t.sideBar.feed.paywall.paymentOptions}
              </h3>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="px-4 text-[15px]"
                onClick={() => onOpenChange?.(false)}
              >
                {t.words.cancel}
              </Button>
              <Button type="submit" className="px-4 text-[15px]">
                {t.words.save}
              </Button>
            </div>
          </div>

          <div className="max-h-[80vh] overflow-y-auto px-4 py-4 md:px-14">
            <div className="flex flex-col gap-6 pt-4 pb-6">
              {fields.map((field, index) => {
                const option = watchedOptions?.[index] ?? field;
                return (
                  <div
                    key={field.formKey}
                    className="rounded-xl border bg-secondary/80 p-4 pb-5 dark:bg-accent/80"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="mt-1 flex items-center gap-1 text-[15px] font-semibold text-foreground">
                        {interpolate(t.sideBar.feed.paywall.optionNumber, {
                          number: index + 1,
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        {getValues('options').length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => removeOption(index)}
                            disabled={fields.length <= 1}
                          >
                            <Trash2Icon className="size-3.5" />
                            {t.words.delete}
                          </Button>
                        ) : (
                          <div className="h-8" />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
                      {/* Price */}
                      <Controller
                        name={`options.${index}.price`}
                        control={control}
                        rules={{ required: ValidityStatus.VALUE_MISSING }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
                            validationMode="onBlur"
                            validate={validatePrice}
                            name={rhfField.name}
                            invalid={fieldState.invalid}
                            touched={fieldState.isTouched}
                            dirty={fieldState.isDirty}
                          >
                            <FieldLabel
                              className="text-sm"
                              htmlFor={`paywall-price-${field.id}`}
                            >
                              {t.words.price}
                            </FieldLabel>
                            <FieldNumberInput
                              id={`paywall-price-${field.id}`}
                              name={rhfField.name}
                              ref={rhfField.ref}
                              value={rhfField.value}
                              onBlur={rhfField.onBlur}
                              onValueChange={({ floatValue }) =>
                                rhfField.onChange(floatValue.toString())
                              }
                              decimalScale={6}
                              inputMode="decimal"
                              placeholder={t.sideBar.feed.paywall.writePrice}
                            />
                            <FieldValidity>
                              {(status) => {
                                switch (status.error) {
                                  case ValidityStatus.VALUE_MISSING:
                                    return (
                                      <FieldError className="text-sm">
                                        {t.invalid.payment.valueMissing}
                                      </FieldError>
                                    );
                                  case ValidityStatus.INVALID_NUMBER:
                                  case ValidityStatus.TOO_SMALL:
                                    return (
                                      <FieldError className="text-sm">
                                        {t.invalid.payment.invalidPrice}
                                      </FieldError>
                                    );
                                  default:
                                    return null;
                                }
                              }}
                            </FieldValidity>
                          </Field>
                        )}
                      />

                      {/* Token */}
                      <Controller
                        name={`options.${index}.token`}
                        control={control}
                        rules={{
                          required: ValidityStatus.VALUE_MISSING,
                          validate: () => validateUniqueTokenNetwork(index),
                        }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
                            name={rhfField.name}
                            invalid={fieldState.invalid}
                            touched={fieldState.isTouched}
                            dirty={fieldState.isDirty}
                          >
                            <FieldLabel className="text-sm">{t.words.token}</FieldLabel>
                            <FieldSelect
                              value={rhfField.value}
                              onValueChange={(value) => {
                                rhfField.onChange(value as PayableToken);
                                void trigger([
                                  `options.${index}.token`,
                                  `options.${index}.network`,
                                ]);
                              }}
                              placeholder={t.sideBar.feed.paywall.selectToken}
                              renderValue={
                                <div className="flex items-center gap-2">
                                  <CryptoIcon
                                    symbol={option.token}
                                    className="size-5 rounded-full"
                                  />
                                  <span>{option.token}</span>
                                </div>
                              }
                              contentClassName="z-200"
                              items={PAYABLE_TOKENS.map((token) => ({
                                label: token,
                                value: token,
                              }))}
                            >
                              {PAYABLE_TOKENS.map((token) => (
                                <SelectItem
                                  key={token}
                                  value={token}
                                  className="flex items-center gap-2"
                                >
                                  <div className="flex items-center gap-2">
                                    <CryptoIcon
                                      symbol={token}
                                      className="size-5 rounded-full"
                                    />
                                    <span>{token}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </FieldSelect>
                            {fieldState.error?.message && (
                              <FieldError>{fieldState.error.message}</FieldError>
                            )}
                          </Field>
                        )}
                      />

                      {/* Network */}
                      <Controller
                        name={`options.${index}.network`}
                        control={control}
                        rules={{
                          required: ValidityStatus.VALUE_MISSING,
                          validate: () => validateUniqueTokenNetwork(index),
                        }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
                            name={rhfField.name}
                            invalid={fieldState.invalid}
                            touched={fieldState.isTouched}
                            dirty={fieldState.isDirty}
                          >
                            <FieldLabel className="text-sm">{t.words.network}</FieldLabel>
                            <FieldSelect
                              value={rhfField.value}
                              onValueChange={(value) => {
                                rhfField.onChange(value as Network);
                                void trigger([
                                  `options.${index}.token`,
                                  `options.${index}.network`,
                                ]);
                              }}
                              placeholder={t.sideBar.feed.paywall.selectNetwork}
                              renderValue={
                                <div className="flex items-center gap-2">
                                  <NetworkIcon
                                    network={option.network}
                                    className="size-5"
                                  />
                                  <span>{t.networks[option.network]}</span>
                                </div>
                              }
                            >
                              {NETWORKS.map((network) => (
                                <SelectItem key={network} value={network}>
                                  <div className="flex items-center gap-2">
                                    <NetworkIcon network={network} className="size-5" />
                                    {t.networks[network]}
                                  </div>
                                </SelectItem>
                              ))}
                            </FieldSelect>
                            {fieldState.error?.message && (
                              <FieldError>{fieldState.error.message}</FieldError>
                            )}
                          </Field>
                        )}
                      />

                      <Field className="max-w-full gap-1">
                        <FieldLabel className="text-sm">
                          {t.sideBar.feed.paywall.paymentMethod}
                        </FieldLabel>
                        <div className="flex h-9 items-center px-1 text-sm font-medium">
                          x402
                        </div>
                      </Field>
                    </div>

                    <div className="mt-4">
                      {/* Pay To */}
                      <Controller
                        name={`options.${index}.payTo`}
                        control={control}
                        rules={{ required: ValidityStatus.VALUE_MISSING }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
                            name={rhfField.name}
                            validationMode="onBlur"
                            validate={validateAddress}
                            invalid={fieldState.invalid}
                            touched={fieldState.isTouched}
                            dirty={fieldState.isDirty}
                          >
                            <FieldLabel
                              htmlFor={`paywall-payto-${field.id}`}
                              className="text-sm"
                            >
                              {t.words.payTo}
                            </FieldLabel>
                            <FieldInput
                              id={`paywall-payto-${field.id}`}
                              type="text"
                              name={rhfField.name}
                              ref={rhfField.ref}
                              value={rhfField.value}
                              onBlur={rhfField.onBlur}
                              onValueChange={rhfField.onChange}
                              placeholder={t.sideBar.feed.paywall.payToPlaceholder}
                              className="w-full"
                            />
                            <FieldValidity>
                              {(status) => {
                                switch (status.error) {
                                  case ValidityStatus.VALUE_MISSING:
                                    return (
                                      <FieldError className="text-sm">
                                        {t.invalid.evm.valueMissing}
                                      </FieldError>
                                    );
                                  case ValidityStatus.INVALID_ADDRESS:
                                    return (
                                      <FieldError className="text-sm">
                                        {t.invalid.evm.invalid}
                                      </FieldError>
                                    );
                                  default:
                                    return null;
                                }
                              }}
                            </FieldValidity>
                          </Field>
                        )}
                      />
                    </div>
                  </div>
                );
              })}

              <Button
                type="button"
                variant="outline"
                onClick={addOption}
                className="-mt-1 rounded-xl"
              >
                <PlusIcon className="size-4" />
                {t.sideBar.feed.paywall.addOptions}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
