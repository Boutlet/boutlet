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
import { Field, FieldLabel } from '~/components/ui/primitives/field';
import { Input } from '~/components/ui/primitives/input';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage } from '~/lib/i18n';

import { usePaywallCopy } from './paywall-copy';

export type PaywallSaleSettingsValue = {
  enabled: boolean;
  saleEndsAt: string;
  freeUnlockAfterSale: boolean;
  quantityLimited?: boolean;
  maxSupplyInput?: string;
};

/** One item in the shared settings Accordion. All fields belong to the local form;
 * neither expanding this panel
 * nor changing a clock writes to the document until the author applies it. */
export function PaywallSaleSettings({
  value,
  onChange,
  disabled,
  published,
  limitedSalesEnabled = false,
}: {
  value: PaywallSaleSettingsValue;
  onChange: (value: PaywallSaleSettingsValue) => void;
  disabled?: boolean;
  published: boolean;
  limitedSalesEnabled?: boolean;
}) {
  const copy = usePaywallCopy();
  const language = useUiLanguage();
  const dates = useClientDateTime(language);
  const id = useId();
  const locked = disabled || published;
  const quantityLocked = locked || !limitedSalesEnabled;
  const showQuantity = limitedSalesEnabled || value.quantityLimited;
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
            {value.quantityLimited && value.maxSupplyInput && (
              <span className="block text-xs font-normal text-muted-foreground">
                {copy.saleQuantitySummary.replace('{count}', value.maxSupplyInput)}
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
          {showQuantity && (
            <div className="space-y-3 border-t border-border-subtle pt-4">
              <Field disabled={quantityLocked}>
                <FieldLabel className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 font-medium">
                  <Checkbox
                    id={`${id}-limited`}
                    checked={value.quantityLimited === true}
                    disabled={quantityLocked}
                    onCheckedChange={(quantityLimited) =>
                      onChange({ ...value, quantityLimited })
                    }
                  />
                  <span>{copy.saleQuantityEnabled}</span>
                </FieldLabel>
              </Field>
              {value.quantityLimited && (
                <Field disabled={quantityLocked}>
                  <FieldLabel htmlFor={`${id}-max-supply`}>
                    {copy.saleQuantity}
                  </FieldLabel>
                  <Input
                    id={`${id}-max-supply`}
                    inputMode="numeric"
                    value={value.maxSupplyInput ?? ''}
                    disabled={quantityLocked}
                    onValueChange={(maxSupplyInput) =>
                      onChange({ ...value, maxSupplyInput })
                    }
                    maxLength={5}
                  />
                  <p className="text-xs text-muted-foreground">{copy.saleQuantityHint}</p>
                </Field>
              )}
            </div>
          )}
          {published && (
            <p className="text-xs text-muted-foreground">{copy.saleFrozen}</p>
          )}
        </AccordionContent>
      </AccordionPanel>
    </AccordionItem>
  );
}
