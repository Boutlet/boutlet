import { type ReactNode, useId, useState } from 'react';

import { InfoIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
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
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { TextArea } from '~/components/ui/primitives/text-area';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  exampleSchema,
  previewSchema,
  type ProductFields,
  type ProviderFields,
  type RegistrationChoices,
} from '~/lib/paid-services/registration';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import type { ServiceLocale } from '~/lib/paid-services/types';

import { ServiceInput } from './service-input';
import { ServiceError, ServiceSelect } from './service-ui';

const panel =
  'grid min-w-0 content-start gap-4 rounded-2xl border border-border-subtle bg-surface p-4 t:p-6';
const columns = 'grid items-start gap-4 t:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]';
const hint = 'text-sm leading-relaxed text-muted-foreground';

function Help({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        appearance="ghost"
        size="xs"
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

export function ProductStep({
  locale,
  data,
  set,
  choices,
  lockedWallet,
  slug,
}: {
  locale: ServiceLocale;
  data: ProductFields;
  set: (values: Partial<ProductFields>) => void;
  choices?: RegistrationChoices;
  lockedWallet?: string;
  slug?: string;
}) {
  const copy = serviceCopy(locale),
    c = registrationCopy(locale);
  const id = useId();
  const walletOptions = choices?.wallets ?? [];
  const matchWallet = walletOptions.find(
    (w) => w.value.toLowerCase() === data.wallet.toLowerCase(),
  );
  return (
    <div className={columns}>
      <section className={panel}>
        <header>
          <h2 className="text-lg font-bold">{c.product}</h2>
          <p className={hint}>{c.intro}</p>
        </header>
        <Field title={copy.titleField}>
          <Input
            value={data.title}
            maxLength={160}
            placeholder={c.exampleName}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
        <Field title={copy.description}>
          <TextArea
            rows={3}
            maxLength={2000}
            value={data.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>

        <div className="grid gap-4 t:grid-cols-2">
          <Field title={copy.price}>
            <Input
              inputMode="decimal"
              value={data.price}
              onChange={(e) => set({ price: e.target.value })}
            />
          </Field>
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
        </div>
        <ServiceSelect
          label={copy.embed}
          value={data.embed}
          options={[
            { value: 'OWNER_ONLY', label: copy.owner },
            { value: 'ALLOWLIST', label: copy.allowedUsers },
            { value: 'PUBLIC', label: copy.anyone },
            { value: 'DISABLED', label: copy.none },
          ]}
          onChange={(v) => set({ embed: v as ProductFields['embed'] })}
        />
        <details
          className="rounded-xl border border-border-subtle p-3"
          open={data.trialUser > 0 || data.trialDaily > 0 || undefined}
        >
          <summary className="cursor-pointer text-sm font-semibold">{c.trials}</summary>
          <div className="mt-3 grid gap-3 t:grid-cols-2">
            {' '}
            {(
              [
                { k: 'trialUser', label: copy.trialUser, max: 100 },
                { k: 'trialDaily', label: copy.trialDaily, max: 1000 },
              ] as const
            ).map(({ k, label, max }) => (
              <div key={k} className="grid gap-2 text-sm font-medium">
                <label htmlFor={id + k}>{label}</label>
                <NumberField
                  min={0}
                  max={max}
                  step={1}
                  value={data[k]}
                  onValueChange={(v) => set({ [k]: v ?? 0 })}
                >
                  <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput id={id + k} />
                    <NumberFieldIncrement />
                  </NumberFieldGroup>
                </NumberField>
              </div>
            ))}
            <p className={hint}>{copy.trialHint}</p>
          </div>
        </details>
      </section>
      <aside className={panel}>
        <h2 className="flex items-center gap-1 text-lg font-bold">
          {c.payout}
          <Help title={c.payout}>{copy.revenuePolicy}</Help>
        </h2>
        {lockedWallet ? (
          <Field title={c.wallet}>
            <Input readOnly value={lockedWallet} />
          </Field>
        ) : choices ? (
          <ServiceSelect
            label={c.wallet}
            value={matchWallet?.value ?? ''}
            disabled={walletOptions.length === 0}
            options={[{ value: '', label: c.choose }, ...walletOptions]}
            onChange={(wallet) => set({ wallet })}
          />
        ) : (
          <Field title={c.wallet}>
            <Input
              autoComplete="off"
              placeholder="0x…"
              value={data.wallet}
              onChange={(e) => set({ wallet: e.target.value.trim() })}
            />
          </Field>
        )}
        {!lockedWallet && (
          <p className={hint}>
            {choices && !walletOptions.length ? c.noWallet : c.walletHint}
          </p>
        )}
        <p className={hint}>{c.poolHint}</p>
        <div className="grid gap-2 border-t border-border-subtle pt-4 text-sm">
          <strong>{c.identifier}</strong>
          <p className={hint}>{slug ? <code>{slug}</code> : c.slug}</p>
        </div>
        <p className={hint}>{copy.refundWindow}</p>
      </aside>
    </div>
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
  const { schema, issue } = previewSchema(text);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  return (
    <div className={columns}>
      <section className={panel}>
        <header>
          <h2 className="flex items-center gap-1 text-lg font-bold">
            {copy.inputSchema}
            <Help title={c.schemaHelp}>{c.schemaGuide}</Help>
          </h2>
          <p className={hint}>{c.schemaIntro}</p>
        </header>
        <TextArea
          aria-label={copy.inputSchema}
          value={text}
          rows={14}
          spellCheck={false}
          className="font-mono text-xs"
          onChange={(e) => {
            set(e.target.value);
            setValues({});
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            appearance="outline"
            size="sm"
            onClick={() => {
              set(exampleSchema(locale));
              setValues({});
            }}
          >
            {c.example}
          </Button>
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
        <h2 className="text-lg font-bold">{c.buyerPreview}</h2>
        {issue && <ServiceError message={c[issue]} />}
        {schema &&
          (Object.keys(schema.properties as object).length ? (
            <ServiceInput schema={schema} values={values} onChange={setValues} />
          ) : (
            <p>{c.noFields}</p>
          ))}
        <p className={hint}>{c.previewHint}</p>
      </section>
    </div>
  );
}

export function ProviderStep({
  locale,
  fields,
  set,
  advanced,
  advancedText,
  setAdvanced,
  applyAdvanced,
}: {
  locale: ServiceLocale;
  fields: ProviderFields;
  set: (v: Partial<ProviderFields>) => void;
  advanced: boolean;
  advancedText: string;
  setAdvanced: (v: string) => void;
  applyAdvanced: (open: boolean) => void;
}) {
  const c = registrationCopy(locale),
    copy = serviceCopy(locale);
  return (
    <div className={columns}>
      <section className={panel}>
        <header>
          <h2 className="flex items-center gap-1 text-lg font-bold">
            {copy.provider}
            <Help title={c.apiHelp}>{c.apiGuide}</Help>
          </h2>
          <p className={hint}>{c.apiIntro}</p>
        </header>
        {advanced ? (
          <Field title={c.advanced}>
            <TextArea
              spellCheck={false}
              rows={16}
              className="font-mono text-xs"
              value={advancedText}
              onChange={(e) => setAdvanced(e.target.value)}
            />
          </Field>
        ) : (
          (
            [
              ['origin', c.origin, 'https://api.example.com'],
              ['execute', c.execute, '/reports'],
              ['status', c.status, '/reports/{runId}'],
              ['audience', c.audience, 'seller:market-brief'],
            ] as const
          ).map(([key, label, placeholder]) => (
            <Field key={key} title={label}>
              <Input
                dir="ltr"
                value={fields[key]}
                spellCheck={false}
                autoComplete="off"
                placeholder={placeholder}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </Field>
          ))
        )}
        <div className="grid justify-items-start gap-1">
          <Button
            type="button"
            appearance="ghost"
            size="sm"
            aria-pressed={advanced}
            onClick={() => applyAdvanced(!advanced)}
          >
            {advanced ? c.api : c.advanced}
          </Button>
          <p className={hint}>{c.advancedHint}</p>
        </div>
      </section>
      <aside className={panel}>
        <h2 className="text-lg font-bold">{c.apiExample}</h2>
        <code className="text-sm font-bold break-all">
          POST {fields.execute || '/runs'}
        </code>
        <p className={hint}>{c.executeNote}</p>
        <code className="text-sm font-bold break-all">
          GET {fields.status || '/runs/{runId}'}
        </code>
        <p className={hint}>{c.statusNote}</p>
        <details className="border-t border-border-subtle pt-4">
          <summary className="cursor-pointer text-sm font-semibold">
            {c.resultExample}
          </summary>
          <pre dir="ltr" className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 text-xs">
            {JSON.stringify(
              {
                result: {
                  profile: 'boutlet-service-result/v1',
                  resultVersion: 1,
                  title: c.exampleName,
                  language: locale,
                  markdown: '# ' + c.exampleName,
                  artifacts: [],
                  generatedAt: '2026-11-20T09:00:00Z',
                },
              },
              null,
              2,
            )}
          </pre>
        </details>
      </aside>
    </div>
  );
}
