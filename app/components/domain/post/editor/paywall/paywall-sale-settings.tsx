import { useId } from 'react';

import {
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { DateTimePicker } from '~/components/ui/primitives/date-picker';
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '~/components/ui/primitives/number-field';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage } from '~/lib/i18n';

import { usePaywallCopy } from './paywall-copy';
import { isPaywallQuantity, MAX_PAYWALL_SUPPLY } from './paywall-sale-policy';

export type PaywallSaleSettingsValue = {
  enabled: boolean;
  saleEndsAt: string;
  freeUnlockAfterSale: boolean;
  quantityLimited?: boolean;
  maxSupply?: number | null;
};

type PaywallSaleSettingsProps = {
  value: PaywallSaleSettingsValue;
  onChange: (value: PaywallSaleSettingsValue) => void;
  disabled?: boolean;
  published: boolean;
};

export function PaywallSaleSettings({
  value,
  onChange,
  disabled,
  published,
}: PaywallSaleSettingsProps) {
  const copy = usePaywallCopy();
  const language = useUiLanguage();
  const dates = useClientDateTime(language);
  const id = useId();
  const locked = disabled || published;
  const summary = value.enabled
    ? value.saleEndsAt
      ? (value.freeUnlockAfterSale ? copy.saleSummaryFree : copy.saleSummaryEnds).replace(
          '{date}',
          dates.format(value.saleEndsAt),
        )
      : copy.saleInvalid
    : null;
  return (
    <AccordionItem value="sale-period" className="data-open:bg-transparent">
      <AccordionHeader>
        <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
          <span className="min-w-0 space-y-1">
            <span className="block">{copy.salePeriod}</span>
            {summary && (
              <span className="block text-xs font-normal wrap-anywhere text-muted-foreground">
                {summary}
              </span>
            )}
          </span>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel keepMounted>
        <AccordionContent className="space-y-4 pt-2 text-foreground">
          <Field disabled={locked}>
            <FieldLabel className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 font-medium text-foreground">
              <Checkbox
                id={`${id}-enable`}
                checked={value.enabled}
                disabled={locked}
                onCheckedChange={(enabled) => onChange({ ...value, enabled })}
              />
              <span>{copy.saleDeadlineEnabled}</span>
            </FieldLabel>
          </Field>
          {value.enabled && (
            <div className="space-y-2">
              <label htmlFor={`${id}-deadline`} className="text-sm font-medium">
                {copy.saleDeadline}
              </label>
              <DateTimePicker
                id={`${id}-deadline`}
                value={value.saleEndsAt}
                language={language}
                timeZone={dates.timeZone}
                required
                disabled={locked}
                aria-label={copy.saleDeadline}
                onValueChange={(saleEndsAt) => onChange({ ...value, saleEndsAt })}
              />
            </div>
          )}
          <div className="space-y-2 border-t border-border-subtle pt-4">
            <Field disabled={locked || !value.enabled || !value.saleEndsAt}>
              <FieldLabel className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 font-medium text-foreground">
                <Checkbox
                  id={`${id}-free`}
                  checked={value.enabled && value.freeUnlockAfterSale}
                  disabled={locked || !value.enabled || !value.saleEndsAt}
                  onCheckedChange={(freeUnlockAfterSale) =>
                    onChange({ ...value, freeUnlockAfterSale })
                  }
                />
                <span>{copy.saleFreeAfter}</span>
              </FieldLabel>
            </Field>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {value.enabled && value.freeUnlockAfterSale
                ? copy.saleFreeHint
                : copy.salePaidOnlyHint}
            </p>
          </div>
        </AccordionContent>
      </AccordionPanel>
    </AccordionItem>
  );
}

export function PaywallLimitedSaleSettings({
  value,
  onChange,
  disabled,
  published,
  available,
}: PaywallSaleSettingsProps & { available: boolean }) {
  const copy = usePaywallCopy();
  const id = useId();
  const locked = disabled || published || !available;

  return (
    <AccordionItem value="limited-sale" className="data-open:bg-transparent">
      <AccordionHeader>
        <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
          <span className="min-w-0 space-y-1">
            <span className="block">{copy.limitedSale}</span>
            {value.quantityLimited && isPaywallQuantity(value.maxSupply) && (
              <span className="block text-xs font-normal text-muted-foreground">
                {copy.saleQuantitySummary.replace('{count}', String(value.maxSupply))}
              </span>
            )}
          </span>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel keepMounted>
        <AccordionContent className="space-y-3 pt-2 text-foreground">
          <Field disabled={locked}>
            <FieldLabel className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 font-medium">
              <Checkbox
                id={`${id}-limited`}
                checked={value.quantityLimited === true}
                disabled={locked}
                onCheckedChange={(quantityLimited) =>
                  onChange({
                    ...value,
                    quantityLimited,
                    maxSupply: quantityLimited ? (value.maxSupply ?? 1) : value.maxSupply,
                  })
                }
              />
              <span>{copy.saleQuantityEnabled}</span>
            </FieldLabel>
          </Field>
          {value.quantityLimited && (
            <Field disabled={locked}>
              <FieldLabel>{copy.saleQuantity}</FieldLabel>
              <NumberField
                className="max-w-48"
                value={value.maxSupply ?? null}
                min={1}
                max={MAX_PAYWALL_SUPPLY}
                step={1}
                smallStep={1}
                allowOutOfRange
                disabled={locked}
                required
                onValueChange={(maxSupply) => onChange({ ...value, maxSupply })}
              >
                <NumberFieldGroup>
                  <NumberFieldDecrement />
                  <NumberFieldInput inputMode="numeric" />
                  <NumberFieldIncrement />
                </NumberFieldGroup>
              </NumberField>
              <FieldDescription>{copy.saleQuantityHint}</FieldDescription>
            </Field>
          )}
          {!available && !published && (
            <p className="text-xs text-muted-foreground">{copy.limitedSaleUnavailable}</p>
          )}
        </AccordionContent>
      </AccordionPanel>
    </AccordionItem>
  );
}
