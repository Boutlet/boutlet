import { Check } from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useBeforeUnload, useBlocker } from 'react-router';
import { cn } from 'tailwind-variants';

import type { RenderFilesById } from '~/components/domain/post/renderer/types/post-renderer.types';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import { ButtonSpinner } from '~/components/ui/primitives/button/button';
import { uiLanguage, useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  deliveryDeadlineUnits,
  deliveryText,
  isValidDeliveryDeadline,
} from '~/lib/paid-services/delivery';
import {
  buildProvider,
  buildRegistrationPaymentOptions,
  defaultRegistrationWallet,
  editableServiceSchema,
  exampleSchema,
  initialRegistrationPrices,
  previewSchema,
  type ProviderFields,
  readProvider,
  type RegistrationChoices,
  registrationEmbedPolicy,
  type SellerConfiguration,
  serviceRegistrationSource,
  serviceRegistrationText,
  validateProduct,
  validateProvider,
} from '~/lib/paid-services/registration';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import {
  readRegistrationDraft,
  RegistrationDraftController,
  type RegistrationDraftData,
  registrationDraftTransport,
  type ServiceRegistrationDraft,
} from '~/lib/paid-services/registration-draft';
import { readLegacyRegistrationDraft } from '~/lib/paid-services/registration-draft-legacy';
import { introductionIssue } from '~/lib/paid-services/registration-introduction';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type {
  RegisterServiceInput,
  SellerExecutionAuth,
  ServiceDto,
} from '~/lib/paid-services/types';

import { ProductStep, ProviderStep, SchemaStep } from './service-registration-steps';
import {
  invalidServiceThumbnailMessage,
  ServiceRegistrationThumbnail,
} from './service-registration-thumbnail';
import {
  serviceContentClassName,
  ServiceError,
  serviceFullWidthClassName,
} from './service-ui';
import { serviceText } from './service-widget';

const ServiceIntroductionEditor = lazy(() => import('./service-introduction-editor'));

type ReviewRequest = { title: string } & (
  | { payload: RegisterServiceInput }
  | { service: ServiceDto }
);

export function ServiceRegistration({
  existing,
  configuration,
  choices,
  executionAuth,
  walletPath,
  draftOwnerId,
  initialDraft,
  onDiscarded,
  onSaved,
}: {
  existing?: ServiceDto;
  configuration?: SellerConfiguration;
  choices: RegistrationChoices;
  executionAuth?: SellerExecutionAuth | null;
  walletPath: string;
  draftOwnerId?: string;
  initialDraft?: ServiceRegistrationDraft;
  onDiscarded?: () => void;
  onSaved: (service: ServiceDto, outcome: 'draft' | 'review') => void;
}) {
  const locale = uiLanguage(useUiLanguage()),
    copy = serviceCopy(locale),
    c = registrationCopy(locale);
  const ui = useUiTranslation();
  const [initial] = useState<RegistrationDraftData>(() => {
    const restored = readRegistrationDraft(initialDraft?.data);
    const source = serviceRegistrationSource(existing, locale);
    const base = configuration?.providerBinding ?? {};
    const product = restored?.product;
    const policy = configuration?.executionPolicy;
    const versionDeadline =
      policy?.deliveryProtocol === 'workspace-v2'
        ? policy.deliveryDeadlineSeconds
        : undefined;
    return {
      formatVersion: 2,
      ...(existing && { baseVersionId: restored?.baseVersionId ?? existing.versionId }),
      introduction: restored?.introduction ?? null,
      sourceLocale: restored?.sourceLocale ?? source.sourceLocale,
      product: {
        title: product?.title ?? source.title,
        description: product?.description ?? source.description,
        deliverables:
          product?.deliverables ??
          existing?.i18n?.deliverables?.[source.sourceLocale] ??
          '',
        deliveryDeadlineSeconds:
          product?.deliveryDeadlineSeconds ??
          versionDeadline ??
          existing?.deliveryDeadlineSeconds ??
          deliveryDeadlineUnits.day,
        deliveryDeadlineUnit: product?.deliveryDeadlineUnit,
        postCompletionRefundPolicy:
          product?.postCompletionRefundPolicy ??
          existing?.i18n?.postCompletionRefundPolicy?.[source.sourceLocale] ??
          '',
        prices:
          product?.prices ?? initialRegistrationPrices(choices.paymentAssets, existing),
        wallet:
          existing?.curationCreatorAddress ??
          defaultRegistrationWallet(
            choices.wallets,
            product?.wallet ?? configuration?.sellerAddress,
          ),
        visibility: product?.visibility ?? existing?.visibility ?? 'PUBLIC',
        embed: registrationEmbedPolicy(product?.embed ?? existing?.embedPolicy),
        trialUser:
          product?.trialUser ?? existing?.trial.perAccountLifetimeSuccessLimit ?? 0,
        trialDaily:
          product?.trialDaily ?? existing?.trial.globalServiceDailySuccessLimit ?? 0,
      },
      thumbnail: restored
        ? restored.thumbnail
        : parseServiceThumbnail(existing?.thumbnail),
      provider: {
        ...(restored?.provider ?? readProvider(base)),
        workspaceDelivery: true,
      },
      schema:
        restored?.schema ??
        (existing ? editableServiceSchema(existing.inputSchema) : exampleSchema(locale)),
      base: restored?.base ?? base,
      advanced: restored?.advanced ?? false,
      advancedText: restored?.advancedText ?? '',
      step: restored?.step ?? 0,
    };
  });
  const [step, setStep] = useState(initial.step);
  const [sourceLocale, setSourceLocale] = useState(initial.sourceLocale);
  const [data, setData] = useState(initial.product);
  const [thumbnail, setThumbnail] = useState(initial.thumbnail);
  const [uploadPending, setUploadPending] = useState(false);
  const [introduction, setIntroduction] = useState(initial.introduction);
  const [filesById, setFilesById] = useState<RenderFilesById>(() => ({
    ...existing?.introduction?.assets?.filesById,
    ...initialDraft?.filesById,
  }));
  const [schemaText, setSchema] = useState(initial.schema);
  const [base, setBase] = useState(initial.base);
  const [provider, setProvider] = useState(initial.provider);
  const [advanced, setAdvanced] = useState(initial.advanced);
  const [advancedText, setAdvancedText] = useState(initial.advancedText);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [review, setReview] = useState<ReviewRequest | null>(null);
  const dispatching = useRef(false);
  const allowNavigation = useRef(false);
  const [error, setError] = useState('');
  const [savedDraft, setSavedDraft] = useState<ServiceDto | null>(null);
  const [draft] = useState(
    () =>
      new RegistrationDraftController(
        initial,
        initialDraft,
        registrationDraftTransport(existing?.id),
      ),
  );
  const draftState = useSyncExternalStore(
    draft.subscribe,
    draft.getSnapshot,
    draft.getSnapshot,
  );
  const snapshot = useMemo<RegistrationDraftData>(
    () => ({
      formatVersion: 2,
      ...(initial.baseVersionId && { baseVersionId: initial.baseVersionId }),
      introduction,
      sourceLocale,
      product: data,
      thumbnail,
      provider,
      schema: schemaText,
      base,
      advanced,
      advancedText,
      step,
    }),
    [
      initial.baseVersionId,
      introduction,
      sourceLocale,
      data,
      thumbnail,
      provider,
      schemaText,
      base,
      advanced,
      advancedText,
      step,
    ],
  );

  useLayoutEffect(() => {
    draft.activate();
    return draft.deactivate;
  }, [draft]);
  useLayoutEffect(() => {
    if (!savedDraft) draft.update(snapshot);
  }, [draft, savedDraft, snapshot]);
  const shouldBlock =
    !savedDraft &&
    (draftState.dirty || draftState.status === 'saving' || uploadPending || busy);
  const blocker = useBlocker(() => !allowNavigation.current && shouldBlock);
  useBeforeUnload((event) => {
    if (!allowNavigation.current && shouldBlock) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  const recoveryKey = draftOwnerId
    ? `boutlet.service-registration.review.v1.${draftOwnerId}.${existing?.id ?? 'new'}`
    : null;
  const legacyKey = useRef<string | null>(null);
  const checkedLegacyDraft = useRef(false);
  // Remember an already-created version if a review request is interrupted by a reload.
  useEffect(() => {
    if (!recoveryKey || initialDraft?.data != null) return;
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
      draft.deactivate();
      setSavedDraft(saved);
      setStep(3);
    } catch {
      /* Browser storage is optional. */
    }
  }, [draft, recoveryKey, draftOwnerId, initialDraft?.data]);
  useEffect(() => {
    if (checkedLegacyDraft.current || !draftOwnerId || existing || initialDraft?.revision)
      return;
    checkedLegacyDraft.current = true;
    try {
      const locales = new Set([locale, 'en' as const, 'ko' as const, 'ja' as const]);
      for (const draftLocale of locales) {
        const key = `boutlet.service-registration.v1.${draftOwnerId}.${draftLocale}`;
        const raw = sessionStorage.getItem(key);
        if (!raw) continue;
        const restored = readLegacyRegistrationDraft(
          JSON.parse(raw),
          draftLocale,
          initial,
        );
        if (!restored) continue;
        legacyKey.current = key;
        setSourceLocale(restored.sourceLocale);
        setData({ ...initial.product, ...restored.product });
        setIntroduction(restored.introduction);
        setThumbnail(restored.thumbnail);
        setProvider({ ...restored.provider, workspaceDelivery: true });
        setSchema(restored.schema);
        setBase(restored.base);
        setAdvanced(restored.advanced);
        setAdvancedText(restored.advancedText);
        setStep(restored.step);
        break;
      }
    } catch {
      /* Optional browser storage. */
    }
  }, [draftOwnerId, existing, initialDraft?.revision, initial, locale]);
  function forgetLegacyDraft() {
    if (!legacyKey.current) return;
    try {
      sessionStorage.removeItem(legacyKey.current);
      legacyKey.current = null;
    } catch {
      /* Optional browser storage. */
    }
  }
  useEffect(() => {
    if (draftState.status === 'saved') forgetLegacyDraft();
  }, [draftState.status]);
  function clearFeedback() {
    setError('');
  }
  function move(next: number) {
    clearFeedback();
    setStep(next);
  }
  async function discard() {
    setDeleting(true);
    clearFeedback();
    try {
      await draft.discard();
      forgetLegacyDraft();
      draft.deactivate();
      allowNavigation.current = true;
      setDiscardOpen(false);
      onDiscarded?.();
    } catch {
      setError(
        draft.getSnapshot().status === 'conflict' ? c.draftConflict : c.draftDeleteFailed,
      );
    } finally {
      setDeleting(false);
    }
  }
  async function leaveAfterSave() {
    if (blocker.state !== 'blocked' || uploadPending) return;
    setLeaving(true);
    clearFeedback();
    try {
      draft.update(snapshot);
      await draft.flush();
      allowNavigation.current = true;
      blocker.proceed();
    } catch {
      setError(
        draft.getSnapshot().status === 'conflict' ? c.draftConflict : c.draftSaveFailed,
      );
    } finally {
      setLeaving(false);
    }
  }
  function showFieldError(index: number, message: string) {
    setStep(index);
    setError(message);
  }
  function validDeliveryDeadline() {
    if (!isValidDeliveryDeadline(data.deliveryDeadlineSeconds ?? 0)) {
      showFieldError(0, deliveryText(locale)('invalidDeadline'));
      return false;
    }
    return true;
  }
  function next() {
    if (step === 0 && !validDeliveryDeadline()) return;
    if (uploadPending) return;
    if (step === 1) {
      const message = introductionIssue(introduction, !!existing?.introduction, locale);
      if (message) {
        showFieldError(1, message);
        return;
      }
    }
    const issue =
      step === 0
        ? validateProduct(data, choices)
        : step === 2
          ? previewSchema(schemaText).issue
          : null;
    if (issue) {
      showFieldError(step, c[issue]);
      return;
    }
    move(step + 1);
  }
  function finish(service: ServiceDto, outcome: 'draft' | 'review') {
    if (recoveryKey)
      try {
        sessionStorage.removeItem(recoveryKey);
      } catch {
        /* Optional browser storage. */
      }
    allowNavigation.current = true;
    onSaved(service, outcome);
  }
  function prepareReview() {
    clearFeedback();
    if (savedDraft) {
      setReview({ title: serviceText(savedDraft.title, locale), service: savedDraft });
      return;
    }
    if (!validDeliveryDeadline()) return;
    const productIssue = validateProduct(data, choices);
    if (productIssue) {
      showFieldError(0, c[productIssue]);
      return;
    }
    const introIssue = introductionIssue(introduction, !!existing?.introduction, locale);
    if (introIssue) {
      showFieldError(1, introIssue);
      return;
    }
    const { schema, issue } = previewSchema(schemaText);
    if (!schema) {
      showFieldError(2, c[issue ?? 'schemaFields']);
      return;
    }
    const binding = buildProvider(provider, base);
    const apiIssue = validateProvider(binding);
    if (apiIssue) {
      showFieldError(3, c[apiIssue]);
      return;
    }
    const paymentOptions = buildRegistrationPaymentOptions(
      data.prices,
      choices.paymentAssets,
    );
    if (!paymentOptions) {
      showFieldError(0, c.badPrice);
      return;
    }
    setReview({
      title: data.title.trim(),
      payload: {
        i18n: serviceRegistrationText(
          data.title,
          data.description,
          sourceLocale,
          existing,
          data.deliverables,
          data.postCompletionRefundPolicy,
        ),
        deliveryDeadlineSeconds: data.deliveryDeadlineSeconds,
        ...(initial.baseVersionId && { baseVersionId: initial.baseVersionId }),
        ...(introduction !== null && { introduction }),
        visibility: data.visibility,
        embedPolicy: data.embed,
        sellerAddress: data.wallet,
        thumbnailFileId: thumbnail?.fileId ?? null,
        inputSchema: schema,
        providerBinding: binding,
        paymentOptions,
        refundWindowSeconds: existing?.plans[0]?.refundWindowSeconds ?? 604800,
        trial: {
          enabled: data.trialUser > 0 && data.trialDaily > 0,
          perAccountLifetimeSuccessLimit: data.trialUser,
          globalServiceDailySuccessLimit: data.trialDaily,
        },
      },
    });
  }
  async function requestReview() {
    if (
      !review ||
      dispatching.current ||
      uploadPending ||
      deleting ||
      draft.getSnapshot().status === 'conflict'
    )
      return;
    let service: ServiceDto | undefined;
    dispatching.current = true;
    setBusy(true);
    clearFeedback();
    try {
      if ('service' in review) {
        service = review.service;
      } else {
        draft.update(snapshot);
        const draftRevision = await draft.flush();
        const payload: RegisterServiceInput = {
          ...review.payload,
          ...(draft.getSnapshot().hasDraft ? { draftRevision } : {}),
        };
        const result = await serviceRequest<{ service: ServiceDto }>(
          existing ? `seller/services/${existing.id}/versions` : 'seller/services',
          { body: payload },
        );
        service = result.service;
        draft.deactivate();
        setSavedDraft(service);
        if (recoveryKey) {
          try {
            sessionStorage.setItem(recoveryKey, JSON.stringify(service));
          } catch {
            /* In-memory retry remains available. */
          }
        }
      }
      await serviceRequest(`seller/services/${service.id}/submit`, {
        body: { versionId: service.versionId },
      });
      finish(service, 'review');
    } catch (err) {
      if (service) {
        setError(
          err instanceof ServiceApiError && err.code === 'WORKSPACE_DELIVERY_REQUIRED'
            ? deliveryText(locale)('legacyDraft')
            : c.reviewFailed,
        );
      } else if (
        err instanceof ServiceApiError &&
        err.code === 'SERVICE_DRAFT_CONFLICT'
      ) {
        draft.markConflict();
        setError(c.draftConflict);
      } else if (draft.getSnapshot().status === 'conflict') {
        setError(c.draftConflict);
      } else if (draft.getSnapshot().status === 'error') {
        setError(c.draftSaveFailed);
      } else if (err instanceof ServiceApiError) {
        if (err.code === 'SERVICE_POOL_WALLET_LOCKED') showFieldError(0, c.lockedWallet);
        else if (err.code === 'INVALID_DELIVERY_DEADLINE')
          showFieldError(0, deliveryText(locale)('invalidDeadline'));
        else if (err.code === 'SERVICE_DESCRIPTION_TOO_LONG')
          showFieldError(0, c.descriptionTooLong);
        else if (err.code === 'SERVICE_DELIVERABLES_TOO_LONG')
          showFieldError(0, c.deliverablesTooLong);
        else if (err.code === 'SERVICE_REFUND_POLICY_TOO_LONG')
          showFieldError(0, c.refundPolicyTooLong);
        else if (err.code === 'WORKSPACE_DELIVERY_REQUIRED')
          showFieldError(3, c.badBinding);
        else if (err.code === 'VERIFIED_SELLER_WALLET_REQUIRED')
          showFieldError(0, c.missingPayout);
        else if (err.code === 'INVALID_SERVICE_THUMBNAIL') {
          setStep(0);
          setError(invalidServiceThumbnailMessage(locale));
        } else if (
          err.code === 'LOCALIZED_TEXT_REQUIRED' ||
          err.code === 'INVALID_LOCALIZED_TEXT'
        )
          showFieldError(0, c.missingInfo);
        else if (
          err.code.includes('INTRODUCTION') ||
          err.code === 'INVALID_SERVICE_DOCUMENT_MEDIA'
        )
          showFieldError(1, c.invalidIntroduction);
        else if (err.code.includes('DELIVERABLE'))
          showFieldError(0, c.missingDeliverables);
        else if (err.code.includes('SCHEMA') || err.code.includes('INPUT_'))
          showFieldError(2, c.schemaFields);
        else if (
          err.code.includes('PROVIDER') ||
          err.code === 'STATUS_RUN_BINDING_REQUIRED'
        )
          showFieldError(3, c.badBinding);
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
      setReview(null);
    }
  }
  const steps = [c.product, c.introduction, c.inputs, c.api];
  const locked = busy || deleting || leaving;
  const conflict = draftState.status === 'conflict';
  const saving = draftState.status === 'saving';
  const statusLabel = uploadPending
    ? ui('editor.uploadingFile_f65b0')
    : deleting || saving || draftState.status === 'pending'
      ? ui('editor.saving_075d5')
      : conflict
        ? c.draftConflict
        : draftState.status === 'error'
          ? c.draftSaveFailed
          : draftState.status === 'saved'
            ? ui('editor.draftSaved_bfa1e')
            : ui('editor.changesSaveAutomatically_64cb4');
  const stepHeader = useRef<HTMLOListElement>(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current !== step) {
      lastStep.current = step;
      stepHeader.current?.focus();
    }
  }, [step]);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5">
      <div className={cn(serviceContentClassName, 'flex flex-col gap-5')}>
        <ol
          ref={stepHeader}
          tabIndex={-1}
          aria-label={copy.register}
          className="grid grid-cols-4 gap-2"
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
            <p className="mt-2 text-sm text-muted-foreground">{copy.saved}</p>
          </section>
        ) : (
          <fieldset disabled={locked} className="min-w-0">
            {step === 0 && (
              <ProductStep
                locale={locale}
                data={data}
                set={(v) => {
                  clearFeedback();
                  setData((p) => ({ ...p, ...v }));
                }}
                choices={choices}
                walletPath={walletPath}
                lockedWallet={existing?.curationCreatorAddress ?? undefined}
                thumbnailField={
                  <ServiceRegistrationThumbnail
                    locale={locale}
                    thumbnail={thumbnail}
                    onChange={(image) => {
                      clearFeedback();
                      setThumbnail(image);
                    }}
                    onPendingChange={setUploadPending}
                  />
                }
              />
            )}
            {step === 1 && (
              <Suspense
                fallback={
                  <div
                    role="status"
                    aria-label={ui('editor.loading_c7865')}
                    className="grid min-h-48 place-items-center text-muted-foreground"
                  >
                    <ButtonSpinner className="size-6 animate-spin motion-reduce:animate-none" />
                  </div>
                }
              >
                <ServiceIntroductionEditor
                  locale={locale}
                  viewerId={draftOwnerId}
                  sourceLocale={
                    serviceRegistrationText(
                      data.title,
                      data.description,
                      sourceLocale,
                      existing,
                    ).sourceLocale
                  }
                  source={existing?.introduction}
                  value={introduction}
                  disabled={locked}
                  filesById={filesById}
                  onUpload={(file) =>
                    setFilesById((current) => ({ ...current, [file.id]: file }))
                  }
                  onPendingChange={setUploadPending}
                  onChange={(blocks) => {
                    clearFeedback();
                    setIntroduction(blocks);
                  }}
                />
              </Suspense>
            )}
            {step === 2 && (
              <SchemaStep
                locale={locale}
                text={schemaText}
                set={(v) => {
                  clearFeedback();
                  setSchema(v);
                }}
              />
            )}
            {step === 3 && (
              <ProviderStep
                locale={locale}
                fields={provider}
                executionAuth={executionAuth}
                set={(v: Partial<ProviderFields>) => {
                  clearFeedback();
                  setProvider((p) => ({ ...p, ...v }));
                }}
                needsLegacyReview={advanced}
              />
            )}
          </fieldset>
        )}
        {error && <ServiceError message={error} />}
      </div>
      <footer
        className={cn(
          serviceFullWidthClassName,
          'mt-auto shrink-0 border-t border-border-subtle pt-4 pb-4 t:pb-6',
        )}
      >
        <div
          className={cn(
            serviceContentClassName,
            'flex flex-wrap items-center justify-between gap-3',
          )}
        >
          {!savedDraft && (
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <span
                role="status"
                className="flex items-center gap-2 text-xs text-muted-foreground"
              >
                {uploadPending || saving || deleting ? (
                  <ButtonSpinner className="size-4 animate-spin" />
                ) : draftState.status === 'saved' ? (
                  <Check className="size-4 text-brand-text" aria-hidden="true" />
                ) : null}
                {statusLabel}
              </span>
              {draftState.status === 'error' && (
                <Button
                  type="button"
                  appearance="ghost"
                  tone="neutral"
                  size="xs"
                  disabled={locked || uploadPending}
                  onClick={() => {
                    clearFeedback();
                    void draft.flush().catch(() => {});
                  }}
                >
                  {c.draftRetry}
                </Button>
              )}
              {(draftState.hasDraft || draftState.dirty) && !conflict && (
                <Button
                  type="button"
                  appearance="ghost"
                  tone="danger"
                  size="xs"
                  aria-label={ui('editor.deleteDraft_5d07a')}
                  disabled={locked || uploadPending}
                  onClick={() => {
                    clearFeedback();
                    setDiscardOpen(true);
                  }}
                >
                  {ui('editor.delete_fc81e')}
                </Button>
              )}
            </div>
          )}
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {step > 0 && !savedDraft && (
              <Button
                type="button"
                appearance="outline"
                disabled={locked || uploadPending}
                onClick={() => move(step - 1)}
              >
                {c.previous}
              </Button>
            )}
            {step < 3 ? (
              <Button type="button" disabled={locked || uploadPending} onClick={next}>
                {c.next}
              </Button>
            ) : (
              <>
                {savedDraft && (
                  <Button
                    type="button"
                    appearance="outline"
                    disabled={locked}
                    onClick={() => finish(savedDraft, 'draft')}
                  >
                    {c.openDraft}
                  </Button>
                )}
                <AlertDialog
                  open={review !== null}
                  onOpenChange={(open) => {
                    if (dispatching.current) return;
                    if (open) prepareReview();
                    else setReview(null);
                  }}
                >
                  <AlertDialogTrigger
                    type="button"
                    disabled={locked || conflict || uploadPending}
                  >
                    {copy.submit}
                  </AlertDialogTrigger>
                  <AlertDialogContent size="sm">
                    <AlertDialogTitle>{c.reviewConfirmTitle}</AlertDialogTitle>
                    <AlertDialogDescription>
                      <strong className="mb-2 block wrap-anywhere text-foreground">
                        {review?.title}
                      </strong>
                      {c.reviewConfirmDescription}
                    </AlertDialogDescription>
                    <AlertDialogFooter>
                      <Button
                        type="button"
                        appearance="outline"
                        tone="neutral"
                        disabled={busy}
                        onClick={() => setReview(null)}
                      >
                        {ui('editor.cancel_19b2d')}
                      </Button>
                      <Button
                        type="button"
                        loading={busy}
                        disabled={locked || conflict}
                        onClick={() => void requestReview()}
                      >
                        {copy.submit}
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        </div>
      </footer>
      <AlertDialog
        open={discardOpen}
        onOpenChange={(open) => {
          if (!deleting) setDiscardOpen(open);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogTitle>{ui('editor.deleteThisDraft_6511f')}</AlertDialogTitle>
          <AlertDialogDescription>{c.draftDeleteConfirm}</AlertDialogDescription>
          {error && <ServiceError message={error} />}
          <AlertDialogFooter>
            <Button
              type="button"
              appearance="outline"
              tone="neutral"
              disabled={deleting}
              onClick={() => setDiscardOpen(false)}
            >
              {ui('editor.cancel_19b2d')}
            </Button>
            <Button
              type="button"
              tone="danger"
              loading={deleting}
              disabled={deleting}
              onClick={() => void discard()}
            >
              {ui('editor.delete_fc81e')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked' && !leaving && !busy) blocker.reset();
        }}
      >
        <AlertDialogContent size="md">
          <AlertDialogTitle>{ui('editor.leaveThisDraft_4066a')}</AlertDialogTitle>
          <AlertDialogDescription>
            {uploadPending
              ? ui('editor.anUploadIsInProgressLeavingWillCancelIt_102f1')
              : ui('editor.youHaveChangesThatHavenTBeenSavedYet_61b12')}
          </AlertDialogDescription>
          {error && <ServiceError message={error} />}
          <AlertDialogFooter className="flex-wrap">
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              disabled={leaving || busy}
              onClick={() => blocker.state === 'blocked' && blocker.reset()}
            >
              {ui('editor.keepWriting_5ee3e')}
            </Button>
            <Button
              type="button"
              appearance="outline"
              tone="neutral"
              disabled={leaving || busy}
              onClick={() => {
                if (blocker.state !== 'blocked') return;
                draft.deactivate();
                allowNavigation.current = true;
                blocker.proceed();
              }}
            >
              {ui('editor.leaveWithoutSaving_6c825')}
            </Button>
            <Button
              type="button"
              loading={leaving}
              disabled={
                leaving || busy || uploadPending || draftState.status === 'conflict'
              }
              onClick={() => void leaveAfterSave()}
            >
              {ui('editor.saveAndLeave_205fd')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
