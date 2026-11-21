import { useEffect, useRef, useState } from 'react';
import { formatUnits, parseUnits } from 'viem';

import { Button } from '~/components/ui/primitives/button';
import { uiLanguage, useUiLanguage } from '~/lib/i18n';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  buildProvider,
  exampleSchema,
  previewSchema,
  type ProductFields,
  type ProviderFields,
  readProvider,
  type RegistrationChoices,
  type SellerConfiguration,
  validateProduct,
  validateProvider,
} from '~/lib/paid-services/registration';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import type { RegisterServiceInput, ServiceDto } from '~/lib/paid-services/types';

import { ProductStep, ProviderStep, SchemaStep } from './service-registration-steps';
import { ServiceError } from './service-ui';
import { serviceText } from './service-widget';

function parseBinding(text: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function ServiceRegistration({
  existing,
  configuration,
  choices,
  draftOwnerId,
  onSaved,
}: {
  existing?: ServiceDto;
  configuration?: SellerConfiguration;
  choices?: RegistrationChoices;
  draftOwnerId?: string;
  onSaved: (service: ServiceDto, outcome: 'draft' | 'review') => void;
}) {
  const locale = uiLanguage(useUiLanguage()),
    copy = serviceCopy(locale),
    c = registrationCopy(locale);
  const [step, setStep] = useState(0);
  const [data, setData] = useState<ProductFields>(() => ({
    title: existing ? serviceText(existing.title, locale) : '',
    description: existing ? serviceText(existing.description, locale) : '',
    price: existing?.plans[0]
      ? formatUnits(
          BigInt(existing.plans[0].priceAtomic),
          existing.plans[0].tokenDecimals,
        )
      : '1',
    wallet:
      existing?.curationCreatorAddress ??
      configuration?.sellerAddress ??
      choices?.wallets[0]?.value ??
      '',
    visibility: existing?.visibility ?? 'PUBLIC',
    embed: existing?.embedPolicy ?? 'OWNER_ONLY',
    trialUser: existing?.trial.perAccountLifetimeSuccessLimit ?? 0,
    trialDaily: existing?.trial.globalServiceDailySuccessLimit ?? 0,
  }));
  const [schemaText, setSchema] = useState(() =>
    existing ? JSON.stringify(existing.inputSchema, null, 2) : exampleSchema(locale),
  );
  const [base, setBase] = useState(configuration?.providerBinding ?? {});
  const [provider, setProvider] = useState(() => readProvider(base));
  const [advanced, setAdvanced] = useState(false),
    [advancedText, setAdvancedText] = useState('');
  const [busy, setBusy] = useState(false),
    dispatching = useRef(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const [savedDraft, setSavedDraft] = useState<ServiceDto | null>(null);
  const key =
    !existing && draftOwnerId
      ? `boutlet.service-registration.v1.${draftOwnerId}.${locale}`
      : null;
  const recoveryKey = draftOwnerId
    ? `boutlet.service-registration.review.v1.${draftOwnerId}.${existing?.id ?? 'new'}`
    : null;
  // Remember an already-created version if a review request is interrupted by a reload.
  useEffect(() => {
    if (!recoveryKey) return;
    try {
      const serialized = sessionStorage.getItem(recoveryKey);
      if (!serialized) return;
      const saved = JSON.parse(serialized);
      if (
        saved.sellerId !== draftOwnerId ||
        typeof saved.id !== 'string' ||
        typeof saved.versionId !== 'string'
      )
        return;
      setSavedDraft(saved);
      setStep(2);
    } catch {
      /* Browser storage is optional. */
    }
  }, [recoveryKey, draftOwnerId]);
  // A partial draft is private to this signed-in account and browser tab.
  useEffect(() => {
    if (!key) return;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft || draft.version !== 1 || !draft.data || !draft.provider) return;
      if (
        !['title', 'description', 'price', 'wallet'].every(
          (k) => typeof draft.data[k] === 'string',
        ) ||
        !['PUBLIC', 'UNLISTED', 'PRIVATE'].includes(draft.data.visibility) ||
        !['OWNER_ONLY', 'ALLOWLIST', 'PUBLIC', 'DISABLED'].includes(draft.data.embed) ||
        !Number.isSafeInteger(draft.data.trialUser) ||
        !Number.isSafeInteger(draft.data.trialDaily) ||
        !['origin', 'execute', 'status', 'audience'].every(
          (k) => typeof draft.provider[k] === 'string',
        ) ||
        typeof draft.schema !== 'string' ||
        typeof draft.advancedText !== 'string'
      )
        return;
      setData((p) => ({
        ...p,
        ...draft.data,
        wallet: existing?.curationCreatorAddress ?? draft.data.wallet,
      }));
      setProvider((p) => ({ ...p, ...draft.provider }));
      setSchema(draft.schema);
      setAdvancedText(draft.advancedText);
      setAdvanced(draft.advanced === true);
      setBase(draft.base ?? {});
      setStep(
        Number.isInteger(draft.step) && draft.step >= 0 && draft.step <= 2
          ? draft.step
          : 0,
      );
      setMessage(c.restored);
    } catch {
      /* Storage may be unavailable or contain an obsolete draft. */
    }
  }, [key, c.restored, existing?.curationCreatorAddress]);
  function clearFeedback() {
    setError('');
    setMessage('');
  }
  function move(next: number) {
    clearFeedback();
    setStep(next);
  }
  function localSave() {
    if (!key) return;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          data,
          provider,
          base,
          schema: schemaText,
          advanced,
          advancedText,
          step,
        }),
      );
      setError('');
      setMessage(c.localSaved);
    } catch {
      setError(c.localError);
    }
  }
  function forgetLocal() {
    if (key)
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* Optional browser storage. */
      }
  }
  function showFieldError(index: number, reason: keyof typeof c) {
    setStep(index);
    setError(c[reason]);
    setMessage('');
  }
  function next() {
    const issue = step === 0 ? validateProduct(data) : previewSchema(schemaText).issue;
    if (issue) {
      showFieldError(step, issue);
      return;
    }
    move(step + 1);
  }
  function advancedMode(open: boolean) {
    clearFeedback();
    if (open) setAdvancedText(JSON.stringify(buildProvider(provider, base), null, 2));
    else {
      const parsed = parseBinding(advancedText);
      if (!parsed) {
        setError(c.invalidJson);
        return;
      }
      setBase(parsed);
      setProvider(readProvider(parsed));
    }
    setAdvanced(open);
  }
  function finish(service: ServiceDto, outcome: 'draft' | 'review') {
    if (recoveryKey)
      try {
        sessionStorage.removeItem(recoveryKey);
      } catch {
        /* Optional browser storage. */
      }
    onSaved(service, outcome);
  }
  async function persist(review: boolean) {
    if (dispatching.current) return;
    let service = savedDraft;
    dispatching.current = true;
    setBusy(true);
    clearFeedback();
    try {
      if (!service) {
        const productIssue = validateProduct(data),
          { schema, issue } = previewSchema(schemaText);
        const binding = advanced
          ? parseBinding(advancedText)
          : buildProvider(provider, base);
        if (productIssue) {
          showFieldError(0, productIssue);
          return;
        }
        if (!schema) {
          showFieldError(1, issue ?? 'schemaFields');
          return;
        }
        if (!binding) {
          showFieldError(2, 'invalidJson');
          return;
        }
        const apiIssue = validateProvider(binding);
        if (apiIssue) {
          showFieldError(2, apiIssue);
          return;
        }
        const payload: RegisterServiceInput = {
          title: { ...existing?.title, [locale]: data.title.trim() },
          description: { ...existing?.description, [locale]: data.description.trim() },
          visibility: data.visibility,
          embedPolicy: data.embed,
          sellerAddress: data.wallet,
          inputSchema: schema,
          providerBinding: binding,
          priceAtomic: parseUnits(data.price, 18).toString(),
          refundWindowSeconds: existing?.plans[0]?.refundWindowSeconds ?? 604800,
          trial: {
            enabled: data.trialUser > 0 && data.trialDaily > 0,
            perAccountLifetimeSuccessLimit: data.trialUser,
            globalServiceDailySuccessLimit: data.trialDaily,
          },
        };
        const result = await serviceRequest<{ service: ServiceDto }>(
          existing ? `seller/services/${existing.id}/versions` : 'seller/services',
          { body: payload },
        );
        service = result.service;
        setSavedDraft(service);
        if (review && recoveryKey) {
          try {
            sessionStorage.setItem(recoveryKey, JSON.stringify(service));
          } catch {
            /* In-memory retry remains available. */
          }
        }
        forgetLocal();
      }
      if (review) {
        await serviceRequest(`seller/services/${service.id}/submit`, {
          body: { versionId: service.versionId },
        });
      }
      finish(service, review ? 'review' : 'draft');
    } catch (err) {
      if (service) {
        setError(c.reviewFailed);
      } else if (err instanceof ServiceApiError) {
        if (err.code === 'SERVICE_POOL_WALLET_LOCKED') showFieldError(0, 'lockedWallet');
        else if (err.code === 'VERIFIED_SELLER_WALLET_REQUIRED')
          showFieldError(0, 'missingPayout');
        else if (err.code.includes('SCHEMA') || err.code.includes('INPUT_'))
          showFieldError(1, 'schemaFields');
        else if (
          err.code.includes('PROVIDER') ||
          err.code === 'STATUS_RUN_BINDING_REQUIRED'
        )
          showFieldError(2, 'badBinding');
        else
          setError(
            err.status === 401
              ? copy.signIn
              : err.code === 'PAID_SERVICES_DISABLED'
                ? copy.disabled
                : copy.failed,
          );
      } else setError(copy.failed);
    } finally {
      dispatching.current = false;
      setBusy(false);
    }
  }
  const steps = [c.product, c.inputs, c.api];
  const stepHeader = useRef<HTMLOListElement>(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current !== step) {
      lastStep.current = step;
      stepHeader.current?.focus();
    }
  }, [step]);
  return (
    <div className="grid min-w-0 gap-5">
      <ol
        ref={stepHeader}
        tabIndex={-1}
        aria-label={copy.register}
        className="grid grid-cols-3 gap-2"
      >
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? 'step' : undefined}
            className={`flex min-w-0 items-center gap-2 border-b-2 pb-3 text-xs font-semibold t:text-sm ${i === step ? 'border-brand text-brand' : 'border-border-subtle text-muted-foreground'}`}
          >
            <span aria-hidden="true" className="tabular-nums">
              {i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      {savedDraft ? (
        <section className="rounded-2xl border border-border-subtle p-5">
          <h2 className="font-bold">{serviceText(savedDraft.title, locale)}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {copy.saved} · {savedDraft.slug}
          </p>
        </section>
      ) : (
        <fieldset disabled={busy} className="min-w-0">
          {step === 0 && (
            <ProductStep
              locale={locale}
              data={data}
              set={(v) => {
                clearFeedback();
                setData((p) => ({ ...p, ...v }));
              }}
              choices={choices}
              lockedWallet={existing?.curationCreatorAddress ?? undefined}
              slug={existing?.slug}
            />
          )}
          {step === 1 && (
            <SchemaStep
              locale={locale}
              text={schemaText}
              set={(v) => {
                clearFeedback();
                setSchema(v);
              }}
            />
          )}
          {step === 2 && (
            <ProviderStep
              locale={locale}
              fields={provider}
              set={(v: Partial<ProviderFields>) => {
                clearFeedback();
                setProvider((p) => ({ ...p, ...v }));
              }}
              advanced={advanced}
              advancedText={advancedText}
              setAdvanced={(v) => {
                clearFeedback();
                setAdvancedText(v);
              }}
              applyAdvanced={advancedMode}
            />
          )}
        </fieldset>
      )}
      {error && <ServiceError message={error} />}
      {message && (
        <p role="status" className="text-sm text-brand">
          {message}
        </p>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        {key && !savedDraft && (
          <Button
            type="button"
            title={c.localHint}
            appearance="ghost"
            disabled={busy}
            onClick={localSave}
          >
            {c.local}
          </Button>
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {step > 0 && !savedDraft && (
            <Button
              type="button"
              appearance="outline"
              disabled={busy}
              onClick={() => move(step - 1)}
            >
              {c.previous}
            </Button>
          )}
          {step < 2 ? (
            <Button type="button" onClick={next}>
              {c.next}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                appearance="outline"
                disabled={busy}
                onClick={() =>
                  savedDraft ? finish(savedDraft, 'draft') : void persist(false)
                }
              >
                {savedDraft ? c.openDraft : existing ? copy.newVersion : copy.save}
              </Button>
              <Button type="button" disabled={busy} onClick={() => void persist(true)}>
                {copy.submit}
              </Button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
