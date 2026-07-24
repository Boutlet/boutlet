import { forwardRef, useEffect, useImperativeHandle } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { PayableToken } from '~/common/config';
import { ValidityStatus } from '~/common/constants';
import { Network } from '~/common/network';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import CryptoIcon from '~/components/ui/crypto-icon';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldNumberInput,
  FieldSelect,
  FieldValidity,
} from '~/components/ui/field';
import NetworkIcon from '~/components/ui/network-icon';
import { SelectItem } from '~/components/ui/select';
import useClipboard from '~/hooks/use-clipboard';
import { truncateString } from '~/lib/utils';
import useComposeLoaderData from '~/routes/pages/compose/hooks/use-compose-loader-data';

const PAYABLE_TOKENS = Object.values(PayableToken);

function validatePrice(value: string) {
  const normalizedValue = value.replaceAll(',', '').trim();
  if (!normalizedValue) {
    return ValidityStatus.VALUE_MISSING;
  }
  const num = Number(normalizedValue);
  if (!Number.isFinite(num)) {
    return ValidityStatus.INVALID_NUMBER;
  }
  if (num <= 0 || num < 0.001) {
    return ValidityStatus.TOO_SMALL;
  }
  return null;
}

export interface AccessModePremiumFormValues {
  price: string;
  token: PayableToken;
  network: Network;
}

export interface AccessModePremiumFieldsHandle {
  submit: () => Promise<AccessModePremiumFormValues | null>;
  reset: (values?: Partial<AccessModePremiumFormValues>) => void;
}

interface Props {
  defaultValues?: Partial<AccessModePremiumFormValues>;
}

const AccessModePremiumFields = forwardRef<AccessModePremiumFieldsHandle, Props>(
  function AccessModePremiumFields({ defaultValues }, ref) {
    const { t, primaryAccount } = useComposeLoaderData();
    const { copy, isCopied } = useClipboard(1500);

    const resolvedDefaults: AccessModePremiumFormValues = {
      price: defaultValues?.price ?? '',
      token: defaultValues?.token ?? PayableToken.T_USDC,
      network: defaultValues?.network ?? Network.GIWA_SEPOLIA,
    };

    const { control, handleSubmit, reset } = useForm<AccessModePremiumFormValues>({
      defaultValues: resolvedDefaults,
      mode: 'onSubmit',
      reValidateMode: 'onChange',
    });

    useEffect(() => {
      reset(resolvedDefaults);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [defaultValues?.price, defaultValues?.token, defaultValues?.network, reset]);

    useImperativeHandle(ref, () => ({
      submit: () =>
        new Promise((resolve) => {
          void handleSubmit(
            (data) => resolve(data),
            () => resolve(null),
          )();
        }),
      reset: (values) => {
        reset({
          ...resolvedDefaults,
          ...values,
        });
      },
    }));

    return (
      <div>
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
          {/* Price */}
          <Controller
            name="price"
            control={control}
            rules={{ required: ValidityStatus.VALUE_MISSING }}
            render={({ field: rhfField, fieldState }) => (
              <Field
                className="max-w-full gap-1"
                validationMode="onBlur"
                validate={validatePrice as any}
                name={rhfField.name}
                invalid={fieldState.invalid}
                touched={fieldState.isTouched}
                dirty={fieldState.isDirty}
              >
                <FieldLabel className="text-sm" htmlFor="premium-price">
                  {t.words.price}
                </FieldLabel>
                <FieldNumberInput
                  id="premium-price"
                  name={rhfField.name}
                  ref={rhfField.ref}
                  value={rhfField.value}
                  onBlur={rhfField.onBlur}
                  onValueChange={({ floatValue }) =>
                    rhfField.onChange(
                      floatValue === undefined ? '' : floatValue.toString(),
                    )
                  }
                  decimalScale={3}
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
            name="token"
            control={control}
            rules={{ required: ValidityStatus.VALUE_MISSING }}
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
                  placeholder={t.sideBar.feed.paywall.selectToken}
                  renderValue={
                    <div className="flex items-center gap-2">
                      <CryptoIcon
                        symbol={rhfField.value}
                        className="size-5 rounded-full"
                      />
                      <span>{rhfField.value}</span>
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
                        <CryptoIcon symbol={token} className="size-5 rounded-full" />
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

          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground/90">{t.words.network}</p>
            <div className="flex items-center gap-1.5">
              <NetworkIcon
                network={Network.GIWA_SEPOLIA}
                className="size-3 text-muted-foreground"
              />
              <span className="text-sm text-muted-foreground">
                {t.networks[Network.GIWA_SEPOLIA]}
                <span className="ml-1 text-sm text-muted-foreground">
                  {t.networks.testnet}
                </span>
              </span>
            </div>
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground/90">
              {t.accessMode.payoutWallet}
            </p>
            <div className="flex items-center gap-1.5">
              <p className="text-sm text-muted-foreground">
                {primaryAccount?.address
                  ? truncateString(primaryAccount?.address, 18)
                  : ''}
              </p>
              {primaryAccount?.address && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => copy(primaryAccount?.address)}
                >
                  <CopyCheck className="text-foreground/70" isCopied={isCopied} />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  },
);

export default AccessModePremiumFields;
