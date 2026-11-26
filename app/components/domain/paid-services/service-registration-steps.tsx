import { ExternalLink } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Link } from 'react-router';

import { PostCodeBlock } from '~/components/domain/post/renderer/components/post-code-block';
import { InfoIcon } from '~/components/icons';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import { Input } from '~/components/ui/primitives/input';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '~/components/ui/primitives/number-field';
import {
  Popover,
  PopoverBody,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { TextArea } from '~/components/ui/primitives/text-area';
import { useUiTranslation } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  deliveryDeadlineDuration,
  deliveryDeadlineUnits,
  deliveryText,
  inferDeliveryDeadlineUnit,
  isDeliveryDeadlineUnit,
  isValidDeliveryDeadline,
  maxDeliveryDeadlineSeconds,
} from '~/lib/paid-services/delivery';
import {
  exampleSchema,
  isRegistrationPriceInput,
  previewSchema,
  type ProductFields,
  type ProviderFields,
  registrationAssetId,
  type RegistrationChoices,
  registrationTextLimits,
} from '~/lib/paid-services/registration';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import type { SellerExecutionAuth, ServiceLocale } from '~/lib/paid-services/types';

import { ServiceInput } from './service-input';
import { ExecutionAuthCard } from './service-registration-execution-auth';
import { ServiceSchemaEditor } from './service-schema-editor';
import { ServiceSelect } from './service-ui';

const panel =
  'grid min-w-0 content-start gap-6 rounded-2xl border border-border-subtle bg-surface p-4 t:p-6';
const columns = 'grid items-start gap-4 t:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]';
const hint = 'text-sm leading-relaxed text-muted-foreground';
const shortWalletAddress = (address: string) =>
  `${address.slice(0, 8)}…${address.slice(-6)}`;

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="flex items-center gap-1">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      <Popover>
        <PopoverTrigger
          type="button"
          appearance="ghost"
          size="xs"
          tone="neutral"
          className="text-muted-foreground"
          iconOnly
          aria-label={title}
        >
          <InfoIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" className="max-w-[min(23rem,90vw)]">
          <PopoverHeader>
            <PopoverTitle>{title}</PopoverTitle>
            <PopoverCloseButton />
          </PopoverHeader>
          <PopoverBody className={hint}>{children}</PopoverBody>
        </PopoverContent>
      </Popover>
    </header>
  );
}

function FieldDescriptions({ items }: { items: [string, string][] }) {
  return (
    <dl className="space-y-3">
      {items.map(([label, description]) => (
        <div key={label}>
          <dt className="font-semibold text-foreground">{label}</dt>
          <dd className={hint}>{description}</dd>
        </div>
      ))}
    </dl>
  );
}

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      {title}
      {children}
    </label>
  );
}

function CountedTextField({
  title,
  value,
  rows,
  maxLength,
  placeholder,
  onChange,
}: {
  title: string;
  value: string;
  rows: number;
  maxLength: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const countId = id + '-count';
  const tooLong = value.length > maxLength;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {title}
        </label>
        <span
          id={countId}
          className={`shrink-0 text-right text-xs tabular-nums ${tooLong ? 'text-danger-text' : 'text-muted-foreground'}`}
        >
          ({value.length}/{maxLength})
        </span>
      </div>
      <TextArea
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        aria-describedby={countId}
        aria-invalid={tooLong || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ProductStep({
  locale,
  data,
  set,
  choices,
  walletPath,
  lockedWallet,
  thumbnailField,
}: {
  locale: ServiceLocale;
  data: ProductFields;
  set: (values: Partial<ProductFields>) => void;
  choices: RegistrationChoices;
  walletPath: string;
  lockedWallet?: string;
  thumbnailField?: ReactNode;
}) {
  const copy = serviceCopy(locale),
    c = registrationCopy(locale);
  const delivery = deliveryText(locale);
  const deadlineSeconds = data.deliveryDeadlineSeconds ?? 0;
  const deadlineUnit =
    data.deliveryDeadlineUnit ?? inferDeliveryDeadlineUnit(deadlineSeconds);
  const deadlineScale = deliveryDeadlineUnits[deadlineUnit];
  const id = useId();
  const ui = useUiTranslation();
  const walletOptions = choices.wallets.map(({ value, label, isPrimary }) => {
    const shortAddress = shortWalletAddress(value);
    return {
      value,
      label: label ? `${label} ${shortAddress}` : shortAddress,
      content: (
        <span className="flex min-w-0 items-center gap-1.5" title={value}>
          {label && <span className="truncate">{label}</span>}
          <span className={label ? 'shrink-0 text-xs text-muted-foreground' : undefined}>
            {shortAddress}
          </span>
          {isPrimary && (
            <span className="shrink-0 rounded-full bg-brand-soft px-1.5 py-0.5 text-[0.625rem] text-brand-text">
              {ui('profile.walletPrimary')}
            </span>
          )}
        </span>
      ),
    };
  });
  const matchWallet = walletOptions.find(
    (wallet) => wallet.value.toLowerCase() === data.wallet.toLowerCase(),
  );
  const showWalletManagement = lockedWallet ? !matchWallet : !walletOptions.length;
  const assets = choices.paymentAssets.map((asset) => ({
    ...asset,
    id: registrationAssetId(asset),
  }));
  const unusedAsset = assets.find((asset) =>
    data.prices.every((price) => price.assetId !== asset.id),
  );
  return (
    <div className="grid items-start gap-4 d:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-4">
        <section className={panel}>
          <header>
            <h2 className="text-lg font-bold">{c.product}</h2>
            <p className={hint}>{c.intro}</p>
          </header>
          <Field title={copy.titleField}>
            <Input
              value={data.title}
              maxLength={160}
              placeholder={c.namePlaceholder}
              onChange={(e) => set({ title: e.target.value })}
            />
          </Field>
          <CountedTextField
            title={c.shortDescription}
            rows={3}
            maxLength={registrationTextLimits.description}
            value={data.description}
            placeholder={c.descriptionPlaceholder}
            onChange={(description) => set({ description })}
          />
          <CountedTextField
            title={c.deliverablesField}
            rows={4}
            maxLength={registrationTextLimits.deliverables}
            value={data.deliverables}
            placeholder={c.deliverablesPlaceholder}
            onChange={(deliverables) => set({ deliverables })}
          />
          <div role="group" aria-labelledby={id + '-deadline'} className="grid gap-2">
            <p id={id + '-deadline'} className="text-sm font-medium">
              {delivery('deadline')}
            </p>
            <div className="grid grid-cols-2 items-start gap-3">
              <ServiceSelect
                label={delivery('deadlineUnit')}
                hideLabel
                value={deadlineUnit}
                options={Object.keys(deliveryDeadlineUnits)
                  .filter(isDeliveryDeadlineUnit)
                  .map((unit) => ({ value: unit, label: delivery(unit) }))}
                onChange={(unit) => {
                  if (!isDeliveryDeadlineUnit(unit)) return;
                  set({
                    deliveryDeadlineUnit: unit,
                    deliveryDeadlineSeconds:
                      deadlineSeconds % deliveryDeadlineUnits[unit] === 0
                        ? deadlineSeconds
                        : 0,
                  });
                }}
              />
              <div className="grid min-w-0 gap-2 text-sm font-medium">
                <label htmlFor={id + '-deadline-amount'} className="sr-only">
                  {delivery('deadlineAmount')}
                </label>
                <NumberField
                  variant="plain"
                  id={id + '-deadline-amount'}
                  value={deadlineSeconds ? deadlineSeconds / deadlineScale : null}
                  min={1}
                  max={maxDeliveryDeadlineSeconds / deadlineScale}
                  step={1}
                  format={{ useGrouping: false, maximumFractionDigits: 0 }}
                  onValueChange={(value) => {
                    if (value === null || Number.isInteger(value))
                      set({
                        deliveryDeadlineUnit: deadlineUnit,
                        deliveryDeadlineSeconds: (value ?? 0) * deadlineScale,
                      });
                  }}
                >
                  <NumberFieldGroup>
                    <NumberFieldInput
                      inputMode="numeric"
                      aria-describedby={id + '-deadline-help'}
                    />
                  </NumberFieldGroup>
                </NumberField>
              </div>
            </div>
            {isValidDeliveryDeadline(deadlineSeconds) && (
              <p className="text-sm font-medium">
                {delivery('deadlinePreview').replace(
                  '{duration}',
                  deliveryDeadlineDuration(deadlineSeconds, locale),
                )}
              </p>
            )}
            <p id={id + '-deadline-help'} className="text-xs text-muted-foreground">
              {delivery('deadlineHelp')}
            </p>
          </div>
          <CountedTextField
            title={c.refundPolicyField}
            rows={3}
            maxLength={registrationTextLimits.refundPolicy}
            value={data.postCompletionRefundPolicy ?? ''}
            placeholder={c.refundPolicyPlaceholder}
            onChange={(postCompletionRefundPolicy) => set({ postCompletionRefundPolicy })}
          />
          {thumbnailField}
        </section>
        <section className={panel} aria-labelledby={id + '-permissions'}>
          <SectionHeading id={id + '-permissions'} title={c.permissions}>
            <FieldDescriptions
              items={[
                [copy.visibility, c.visibilityHelp],
                [copy.embed, c.embedHelp],
              ]}
            />
          </SectionHeading>
          <div className="grid items-end gap-4 t:grid-cols-2">
            <ServiceSelect
              label={copy.visibility}
              value={data.visibility}
              options={[
                { value: 'PUBLIC', label: copy.public },
                { value: 'UNLISTED', label: copy.unlisted },
                { value: 'PRIVATE', label: copy.private },
              ]}
              onChange={(v) => set({ visibility: v as ProductFields['visibility'] })}
            />
            <ServiceSelect
              label={copy.embed}
              value={data.embed}
              options={[
                { value: 'OWNER_ONLY', label: copy.owner },
                { value: 'PUBLIC', label: copy.anyone },
                { value: 'DISABLED', label: copy.none },
              ]}
              onChange={(v) => set({ embed: v as ProductFields['embed'] })}
            />
          </div>
        </section>
      </div>
      <div className="grid min-w-0 gap-4">
        <section className={panel} aria-labelledby={id + '-payment'}>
          <h2 id={id + '-payment'} className="text-lg font-bold">
            {c.paymentMethods}
          </h2>
          {data.prices.map((price, index) => {
            const asset = assets.find((item) => item.id === price.assetId);
            const update = (change: Partial<typeof price>) =>
              set({
                prices: data.prices.map((item, i) =>
                  i === index ? { ...item, ...change } : item,
                ),
              });
            const options = assets.map((item) => ({
              value: item.id,
              label: `${item.tokenSymbol} ${item.networkName}`,
              disabled: data.prices.some((p, i) => i !== index && p.assetId === item.id),
              content: (
                <span className="flex min-w-0 items-center gap-2">
                  <span>{item.tokenSymbol}</span>
                  <span className="ml-auto truncate text-xs text-muted-foreground">
                    {item.networkName}
                  </span>
                </span>
              ),
            }));
            return (
              <div key={index} className="grid gap-3">
                <div className="grid gap-3 t:grid-cols-2">
                  <ServiceSelect
                    label={
                      data.prices.length > 1 && index === 0
                        ? c.defaultAsset
                        : c.paymentAsset
                    }
                    value={asset?.id ?? ''}
                    options={options}
                    onChange={(assetId) => {
                      if (assetId !== price.assetId) update({ assetId, amount: '' });
                    }}
                  />
                  <Field title={c.paymentPrice}>
                    <span className="relative">
                      <Input
                        inputMode="decimal"
                        value={price.amount}
                        placeholder="0.000"
                        className="pr-16 text-lg font-semibold tabular-nums"
                        onValueChange={(amount) => {
                          if (isRegistrationPriceInput(amount)) update({ amount });
                        }}
                      />
                      {asset && (
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                          {asset.tokenSymbol}
                        </span>
                      )}
                    </span>
                  </Field>
                </div>
                {data.prices.length > 1 && (
                  <Button
                    type="button"
                    appearance="ghost"
                    tone="neutral"
                    size="xs"
                    className="justify-self-start"
                    onClick={() =>
                      set({ prices: data.prices.filter((_, i) => i !== index) })
                    }
                  >
                    {c.removePaymentAsset}
                    <span className="sr-only"> {index + 1}</span>
                  </Button>
                )}
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground">
            {assets.length ? c.precision : c.noPaymentAssets}
          </p>
          {unusedAsset && (assets.length > 1 || !data.prices.length) && (
            <Button
              type="button"
              appearance="outline"
              tone="neutral"
              size="sm"
              onClick={() =>
                set({ prices: [...data.prices, { assetId: unusedAsset.id, amount: '' }] })
              }
            >
              {c.addPaymentAsset}
            </Button>
          )}
        </section>
        <section className={panel} aria-labelledby={id + '-payout'}>
          <SectionHeading id={id + '-payout'} title={c.payout}>
            <div className="space-y-2">
              <p>{c.settlementFlow}</p>
              <p>{copy.revenuePolicy}</p>
            </div>
          </SectionHeading>
          {lockedWallet ? (
            <div className="grid gap-2 text-sm font-medium">
              <span>{c.wallet}</span>
              <p className="flex min-h-9 items-center rounded-[0.6875rem] border border-border bg-surface-raised px-3.5">
                {matchWallet?.content ?? (
                  <span title={lockedWallet}>{shortWalletAddress(lockedWallet)}</span>
                )}
              </p>
            </div>
          ) : walletOptions.length ? (
            <ServiceSelect
              label={c.wallet}
              value={matchWallet?.value ?? ''}
              options={walletOptions}
              onChange={(wallet) => set({ wallet })}
            />
          ) : null}
          {showWalletManagement && (
            <div className="space-y-2">
              {!lockedWallet && <p className="text-sm font-medium">{c.wallet}</p>}
              <p className={hint}>
                {lockedWallet ? c.unverifiedLockedWallet : c.noWallet}
              </p>
              <Button
                nativeButton={false}
                render={<Link to={walletPath} />}
                appearance="outline"
                tone="neutral"
                size="sm"
              >
                {c.manageWallets}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">{c.poolHint}</p>
        </section>
        <section className={panel} aria-labelledby={id + '-trial'}>
          <SectionHeading id={id + '-trial'} title={c.trials}>
            <FieldDescriptions
              items={[
                [copy.trialUser, copy.trialUserHelp],
                [copy.trialDaily, copy.trialDailyHelp],
              ]}
            />
          </SectionHeading>
          <div className="grid gap-3 t:grid-cols-2">
            {(
              [
                {
                  key: 'trialUser',
                  label: copy.trialUser,
                  max: 100,
                },
                {
                  key: 'trialDaily',
                  label: copy.trialDaily,
                  max: 1000,
                },
              ] as const
            ).map(({ key, label, max }) => (
              <div key={key} className="grid gap-2 text-sm font-medium">
                <label htmlFor={id + key}>{label}</label>
                <NumberField
                  className="max-w-48"
                  min={0}
                  max={max}
                  step={1}
                  value={data[key]}
                  onValueChange={(value) => set({ [key]: value ?? 0 })}
                >
                  <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput id={id + key} inputMode="numeric" />
                    <NumberFieldIncrement />
                  </NumberFieldGroup>
                </NumberField>
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {copy.trialHint}
          </p>
        </section>
      </div>
    </div>
  );
}

function SchemaHelpDialog({ locale }: { locale: ServiceLocale }) {
  const { schemaHelp, schemaGuide: guide } = registrationCopy(locale);
  const [introStart, introEnd] = guide.intro.split('{schema}');
  const [termOpen, setTermOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const types = [
    ['string', guide.text],
    ['string + enum', guide.choices],
    ['integer / number', guide.numbers],
    ['boolean', guide.checkbox],
  ];

  return (
    <Dialog
      onOpenChange={(open, details) => {
        if (open) return;
        if (termOpen && details.reason === 'escape-key') details.cancel();
        setTermOpen(false);
      }}
    >
      <DialogTrigger
        type="button"
        appearance="ghost"
        size="xs"
        tone="neutral"
        className="text-muted-foreground"
        iconOnly
        aria-label={schemaHelp}
      >
        <InfoIcon aria-hidden="true" />
      </DialogTrigger>
      <DialogContent
        size="lg"
        initialFocus={titleRef}
        className="max-h-[calc(100dvh-2rem)] gap-4 t:max-h-[calc(100dvh-3rem)]"
      >
        <DialogHeader>
          <DialogTitle ref={titleRef} tabIndex={-1}>
            {schemaHelp}
          </DialogTitle>
          <DialogDescription>
            {introStart}
            <Popover open={termOpen} onOpenChange={setTermOpen}>
              <PopoverTrigger
                type="button"
                appearance="ghost"
                tone="neutral"
                openOnHover
                delay={250}
                closeDelay={180}
                className="inline h-auto cursor-pointer rounded-sm border-0 p-0 align-baseline leading-[inherit] font-normal tracking-normal text-inherit underline decoration-dotted underline-offset-3"
              >
                JSON Schema
              </PopoverTrigger>
              <PopoverContent
                side="bottom"
                sideOffset={6}
                aria-label="JSON Schema"
                className="gap-2 p-3"
              >
                <PopoverDescription>{guide.schemaDefinition}</PopoverDescription>
                <a
                  href="https://json-schema.org/learn/getting-started-step-by-step"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-brand-text underline underline-offset-2"
                >
                  {guide.reference}
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                </a>
              </PopoverContent>
            </Popover>
            {introEnd}
          </DialogDescription>
        </DialogHeader>
        <DialogBody
          role="region"
          aria-label={schemaHelp}
          tabIndex={0}
          className="-mx-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-1"
        >
          <section className="space-y-1.5">
            <h3 className="font-semibold">{guide.structureTitle}</h3>
            <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
              {guide.structure.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </section>
          <section className="space-y-1.5">
            <h3 className="font-semibold">{guide.typesTitle}</h3>
            <dl className="space-y-2">
              {types.map(([type, description]) => (
                <div key={type}>
                  <dt className="font-medium">
                    <code>{type}</code>
                  </dt>
                  <dd className="text-muted-foreground">{description}</dd>
                </div>
              ))}
            </dl>
          </section>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function SchemaStep({
  locale,
  text,
  set,
}: {
  locale: ServiceLocale;
  text: string;
  set: (v: string) => void;
}) {
  const copy = serviceCopy(locale),
    c = registrationCopy(locale);
  const ui = useUiTranslation();
  const errorId = useId();
  const { schema, issue } = previewSchema(text);
  const example = exampleSchema(locale);
  const isExample = schema && JSON.stringify(schema, null, 2) === example;
  const [values, setValues] = useState<Record<string, string | boolean>>({});

  function resetToExample() {
    if (text !== example) set(example);
    setValues({});
  }

  return (
    <div className={columns}>
      <section className={panel}>
        <header>
          <h2 className="flex items-center gap-1 text-lg font-bold">
            {copy.inputSchema}
            <SchemaHelpDialog locale={locale} />
          </h2>
          <p className={hint}>{c.schemaIntro}</p>
        </header>
        <ServiceSchemaEditor
          label={copy.inputSchema}
          errorId={issue ? errorId : undefined}
          value={text}
          onChange={(value) => {
            set(value);
            setValues({});
          }}
        />
        {issue && (
          <p id={errorId} role="alert" className="text-sm text-danger-text">
            {c[issue]}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <AlertDialog
            onOpenChange={(open, details) => {
              if (open && isExample) {
                details.cancel();
                resetToExample();
              }
            }}
          >
            <AlertDialogTrigger type="button" appearance="outline" size="sm">
              {c.resetToExample}
            </AlertDialogTrigger>
            <AlertDialogContent size="sm">
              <AlertDialogTitle>{c.resetSchemaTitle}</AlertDialogTitle>
              <AlertDialogDescription>{c.resetSchemaDescription}</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogClose type="button" appearance="outline" tone="neutral">
                  {ui('editor.cancel_19b2d')}
                </AlertDialogClose>
                <AlertDialogClose type="button" tone="danger" onClick={resetToExample}>
                  {c.resetSchemaConfirm}
                </AlertDialogClose>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            type="button"
            appearance="ghost"
            size="sm"
            disabled={!schema}
            onClick={() => set(JSON.stringify(schema, null, 2))}
          >
            {c.format}
          </Button>
        </div>
      </section>
      <section className={panel}>
        <header>
          <h2 className="text-lg font-bold">{c.buyerPreview}</h2>
          <p className={hint}>{c.previewHint}</p>
        </header>
        {issue && <p className={hint}>{c.invalidSchemaPreview}</p>}
        {schema &&
          (Object.keys(schema.properties as object).length ? (
            <ServiceInput
              schema={schema}
              source="authored"
              values={values}
              onChange={setValues}
            />
          ) : (
            <p>{c.noFields}</p>
          ))}
      </section>
    </div>
  );
}

function ProviderHelpDialog({ locale }: { locale: ServiceLocale }) {
  const c = registrationCopy(locale);
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog>
      <DialogTrigger
        type="button"
        appearance="ghost"
        size="xs"
        tone="neutral"
        className="text-muted-foreground"
        iconOnly
        aria-label={c.apiHelp}
      >
        <InfoIcon aria-hidden="true" />
      </DialogTrigger>
      <DialogContent
        size="lg"
        initialFocus={titleRef}
        className="max-h-[calc(100dvh-2rem)] gap-4 t:max-h-[calc(100dvh-3rem)]"
      >
        <DialogHeader>
          <DialogTitle ref={titleRef} tabIndex={-1}>
            {c.apiHelp}
          </DialogTitle>
          <DialogDescription>{c.apiIntro}</DialogDescription>
        </DialogHeader>
        <DialogBody
          role="region"
          aria-label={c.apiHelp}
          tabIndex={0}
          className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1"
        >
          <FieldDescriptions
            items={[
              [c.origin, c.originHelp],
              [c.execute, c.executeHelp],
              [c.status, c.statusHelp],
              [c.audience, c.audienceHelp],
            ]}
          />
          <ol className="mt-4 list-decimal space-y-4 pl-5">
            {c.apiGuide.map(({ title, body }) => (
              <li key={title} className="space-y-1">
                <h3 className="font-semibold">{title}</h3>
                <p className={hint}>{body}</p>
              </li>
            ))}
          </ol>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function ProviderStep({
  locale,
  fields,
  executionAuth,
  set,
  needsLegacyReview,
}: {
  locale: ServiceLocale;
  fields: ProviderFields;
  executionAuth?: SellerExecutionAuth | null;
  set: (v: Partial<ProviderFields>) => void;
  needsLegacyReview?: boolean;
}) {
  const c = registrationCopy(locale),
    copy = serviceCopy(locale);
  const id = useId();
  return (
    <div className={columns}>
      <div className="grid min-w-0 gap-4">
        <section className={panel}>
          <header>
            <h2 className="flex items-center gap-1 text-lg font-bold">
              {copy.provider}
              <ProviderHelpDialog locale={locale} />
            </h2>
            <p className={hint}>{c.apiIntro}</p>
          </header>
          {needsLegacyReview && <p className={hint}>{c.legacyProviderNotice}</p>}
          {(
            [
              ['origin', c.origin, 'https://api.example.com'],
              ['execute', c.execute, '/runs'],
              ['status', c.status, '/runs/{runId}'],
              ['audience', c.audience, 'seller:market-brief'],
            ] as const
          ).map(([key, label, placeholder]) => (
            <div key={key} className="grid min-w-0 gap-2 text-sm font-medium">
              <label htmlFor={id + key}>{label}</label>
              <Input
                id={id + key}
                dir="ltr"
                value={fields[key]}
                spellCheck={false}
                autoComplete="off"
                placeholder={placeholder}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </div>
          ))}
        </section>
        <ExecutionAuthCard
          locale={locale}
          executionAuth={executionAuth}
          className={panel}
        />
      </div>
      <aside className={panel}>
        <h2 className="text-lg font-bold">{c.apiExample}</h2>
        <code className="text-sm font-bold break-all">
          POST {fields.execute || '/runs'}
        </code>
        <p className={hint}>{c.executeNote}</p>
        <code className="text-sm font-bold break-all">
          GET {fields.status || '/runs/{runId}'}
        </code>
        <p className={hint}>{deliveryText(locale)('statusHelp')}</p>
        <section className="min-w-0 space-y-3 border-t border-border-subtle pt-4">
          <h3 className="text-sm font-semibold">
            {deliveryText(locale)('draftExample')}
          </h3>
          <PostCodeBlock
            className="my-0 [&_pre]:min-w-0 [&_pre]:break-all [&_pre]:whitespace-pre-wrap"
            block={{
              id: 'workspace-draft-example',
              type: 'code',
              language: 'json',
              code: JSON.stringify(
                {
                  title: c.exampleName,
                  language: locale,
                  markdown: c.draftExampleMarkdown,
                  artifacts: [],
                },
                null,
                2,
              ),
            }}
          />
        </section>
      </aside>
    </div>
  );
}
