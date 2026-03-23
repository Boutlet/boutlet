import { Check, PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';

import { PayableToken } from '~/common/config';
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
} from '~/components/ui/field';
import NetworkIcon from '~/components/ui/network-icon';
import { SelectItem } from '~/components/ui/select';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn } from '~/lib/utils';

import type { PaywallOptionItem } from './paywall-block';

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
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return '가격을 입력해주세요.';
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return '올바른 숫자를 입력해주세요.';
  }
  if (num <= 0) {
    return '가격은 0보다 커야 합니다.';
  }
  return true;
}

function validatePayTo(value: string) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return '지갑 주소를 입력해주세요.';
  }
  if (trimmed.length < 8) {
    return '지갑 주소 형식이 올바르지 않습니다.';
  }
  return true;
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

  const setDefaultOption = (optionId: string) => {
    const current = getValues('options');
    const next = current.map((option) => ({
      ...option,
      isDefault: option.id === optionId ? 'true' : 'false',
    }));
    replace(next as any);
  };

  const addOption = () => {
    const current = getValues('options');
    if (current.length >= MAX_OPTIONS) {
      toast.add({
        title: '결제 옵션은 최대 3개까지 추가할 수 있습니다.',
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

  const onInvalid = () => {
    toast.add({
      title: '입력값을 확인해주세요.',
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
              <h3 className="text-lg font-semibold">결제 옵션 설정</h3>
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
                저장
              </Button>
            </div>
          </div>

          <div className="max-h-[80vh] overflow-y-auto px-14 py-4">
            <div className="flex flex-col gap-6 pt-4 pb-6">
              {fields.map((field, index) => {
                const option = watchedOptions?.[index] ?? field;

                return (
                  <div key={field.formKey} className="rounded-xl border bg-secondary p-4">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <div className="flex items-center gap-1">
                          <NetworkIcon network={option.network} className="size-3.75" />
                          {t.networks[option.network]}
                        </div>
                        <div className="flex items-center gap-1">
                          <span>{option.token}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Controller
                          name={`options.${index}.isDefault`}
                          control={control}
                          render={({ field: rhfField }) => (
                            <Field className="max-w-full gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={cn(
                                  'text-foreground hover:bg-background/60 hover:text-foreground',
                                  {
                                    'text-muted-foreground/80 [&_svg]:text-transparent hover:[&_svg]:text-foreground':
                                      rhfField.value !== 'true',
                                    'hover:bg-transparent hover:text-foreground':
                                      rhfField.value === 'true',
                                  },
                                )}
                                onClick={() => setDefaultOption(option.id)}
                              >
                                <Check className={cn('size-3.5')} />
                                기본 결제
                              </Button>
                            </Field>
                          )}
                        />
                        {getValues('options').length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive disabled:text-muted-foreground"
                            onClick={() => removeOption(index)}
                            disabled={fields.length <= 1}
                          >
                            <Trash2Icon className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
                      <Controller
                        name={`options.${index}.price`}
                        control={control}
                        rules={{
                          validate: validatePrice,
                        }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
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
                              {...({
                                ref: rhfField.ref,
                                name: rhfField.name,
                                value: rhfField.value,
                                onBlur: rhfField.onBlur,
                              } as any)}
                              id={`paywall-price-${field.id}`}
                              decimalScale={6}
                              inputMode="decimal"
                              placeholder="가격을 입력하세요"
                              onValueChange={(values) => {
                                rhfField.onChange(values.value);
                              }}
                            />
                            {fieldState.error?.message && (
                              <FieldError>{fieldState.error.message}</FieldError>
                            )}
                          </Field>
                        )}
                      />

                      <Controller
                        name={`options.${index}.token`}
                        control={control}
                        rules={{
                          required: '토큰을 선택해주세요.',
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
                              }}
                              placeholder="토큰 선택"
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

                      <Controller
                        name={`options.${index}.network`}
                        control={control}
                        rules={{
                          required: '네트워크를 선택해주세요.',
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
                              }}
                              placeholder="네트워크 선택"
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
                        <FieldLabel className="text-sm">결제 방식</FieldLabel>
                        <div className="flex h-9 items-center px-1 text-sm font-medium">
                          x402
                        </div>
                      </Field>
                    </div>

                    <div className="mt-4">
                      <Controller
                        name={`options.${index}.payTo`}
                        control={control}
                        rules={{
                          validate: validatePayTo,
                        }}
                        render={({ field: rhfField, fieldState }) => (
                          <Field
                            className="max-w-full gap-1"
                            name={rhfField.name}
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
                            {fieldState.error?.message && (
                              <FieldError>{fieldState.error.message}</FieldError>
                            )}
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
                옵션 추가
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
