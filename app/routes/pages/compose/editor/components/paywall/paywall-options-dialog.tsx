import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { PayableToken } from '~/common/config';
import { ValidityStatus } from '~/common/constants';
import { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import CryptoIcon from '~/components/ui/crypto-icon';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldNumberInput,
  FieldValidity,
} from '~/components/ui/field';
import NetworkIcon from '~/components/ui/network-icon';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn } from '~/lib/utils';

import type { PaywallOptionItem } from '../../types/paywall-block.types';

function createOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

function createDefaultOption(): PaywallOptionItem {
  return {
    id: createOptionId(),
    optionLabel: '',
    network: Network.GIWA_SEPOLIA,
    token: PayableToken.T_USDC,
    price: '',
    payTo: '',
    settlementMethod: 'x402',
    isDefault: 'true',
  };
}

/**
 * BLOCK paywall currently supports one settlement rail only.
 * Legacy multi-option drafts retain the default (or first) option's identity/price,
 * while unsupported client-controlled settlement values are replaced.
 */
function normalizeOption(options: PaywallOptionItem[]): PaywallOptionItem {
  const selected =
    options.find((option) => option.isDefault === 'true') ??
    options[0] ??
    createDefaultOption();

  return {
    ...selected,
    id: selected.id || createOptionId(),
    optionLabel: selected.optionLabel ?? '',
    network: Network.GIWA_SEPOLIA,
    token: PayableToken.T_USDC,
    price: String(selected.price ?? ''),
    payTo: '',
    settlementMethod: 'x402',
    isDefault: 'true',
  };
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

  const { control, handleSubmit, reset } = useForm<PaywallOptionItem>({
    defaultValues: normalizeOption(value),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      reset(normalizeOption(value));
    });
  }, [open, reset, value]);

  const onValid = (data: PaywallOptionItem) => {
    onSave([
      {
        ...normalizeOption([data]),
        optionLabel: String(data.optionLabel ?? '').trim(),
        price: String(data.price ?? '').trim(),
      },
    ]);
    onOpenChange?.(false);
  };

  const onInvalid = () => {
    toast.add({
      title: t.sideBar.feed.paywall.invalidSubmission,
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
            <h3 className="text-lg font-semibold">
              {t.sideBar.feed.paywall.paymentOptions}
            </h3>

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
            <div className="rounded-xl border bg-secondary/80 p-4 pb-5 dark:bg-accent/80">
              <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
                <Controller
                  name="price"
                  control={control}
                  rules={{ required: ValidityStatus.VALUE_MISSING }}
                  render={({ field, fieldState }) => (
                    <Field
                      className="max-w-full gap-1"
                      validationMode="onBlur"
                      validate={validatePrice as any}
                      name={field.name}
                      invalid={fieldState.invalid}
                      touched={fieldState.isTouched}
                      dirty={fieldState.isDirty}
                    >
                      <FieldLabel className="text-sm" htmlFor="paywall-price">
                        {t.words.price}
                      </FieldLabel>
                      <FieldNumberInput
                        id="paywall-price"
                        name={field.name}
                        ref={field.ref}
                        value={field.value}
                        onBlur={field.onBlur}
                        onValueChange={({ floatValue }) =>
                          field.onChange(floatValue?.toString() ?? '')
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

                <Field className="max-w-full gap-1">
                  <FieldLabel className="text-sm">{t.words.token}</FieldLabel>
                  <div className="flex h-9 items-center gap-2 px-1 text-sm font-medium">
                    <CryptoIcon
                      symbol={PayableToken.T_USDC}
                      className="size-5 rounded-full"
                    />
                    <span>{PayableToken.T_USDC}</span>
                  </div>
                </Field>

                <Field className="max-w-full gap-1">
                  <FieldLabel className="text-sm">{t.words.network}</FieldLabel>
                  <div className="flex h-9 items-center gap-2 px-1 text-sm font-medium">
                    <NetworkIcon network={Network.GIWA_SEPOLIA} className="size-5" />
                    <span>{t.networks[Network.GIWA_SEPOLIA]}</span>
                    <span>{t.networks.testnet}</span>
                  </div>
                </Field>

                <Field className="max-w-full gap-1">
                  <FieldLabel className="text-sm">
                    {t.sideBar.feed.paywall.paymentMethod}
                  </FieldLabel>
                  <div className="flex h-9 items-center px-1 text-sm font-medium">
                    x402
                  </div>
                </Field>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
