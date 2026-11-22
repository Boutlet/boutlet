import { ArrowLeft } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useLocation,
  useRevalidator,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceThumbnailImage } from '~/components/domain/paid-services/service-thumbnail-image';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import {
  servicePrice,
  serviceText,
} from '~/components/domain/paid-services/service-widget';
import CopyCheck from '~/components/icons/animated/copy-check';
import { Button } from '~/components/ui/primitives/button';
import useClipboard from '~/hooks/use-clipboard';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceInputFields } from '~/lib/paid-services/input';
import { readProvider } from '~/lib/paid-services/registration';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import {
  type SellerServiceDetail,
  sellerWorkspaceCopy,
} from '~/lib/paid-services/seller-workspace';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'manage');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

const card = 'min-w-0 space-y-3 rounded-2xl border border-border-subtle bg-surface p-5';

function DetailRows({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="divide-y divide-border-subtle">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-3 text-sm d:grid-cols-2 d:gap-3">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 font-medium wrap-anywhere d:text-right">
            {value ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PayoutWallet({ address, copyLabel }: { address: string; copyLabel: string }) {
  const ui = useUiTranslation();
  const { copy, isCopied } = useClipboard(1500);
  const actionLabel = isCopied ? ui('profile.walletAddressCopied') : copyLabel;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <code>{`${address.slice(0, 8)}...${address.slice(-6)}`}</code>
      <Button
        type="button"
        appearance="ghost"
        tone="neutral"
        size="xs"
        iconOnly
        aria-label={actionLabel}
        title={actionLabel}
        onClick={() => void copy(address)}
      >
        <CopyCheck isCopied={isCopied} />
      </Button>
    </span>
  );
}

function BuyerInputDetails({
  schema,
  language,
}: {
  schema?: Record<string, unknown>;
  language: string;
}) {
  const copy = serviceCopy(language);
  const labels = sellerWorkspaceCopy(language);
  const c = registrationCopy(uiLanguage(language));
  let fields: ReturnType<typeof serviceInputFields> | undefined;
  if (schema) {
    try {
      fields = serviceInputFields(schema);
    } catch {
      // Keep the stored schema readable even if it uses an unsupported format.
    }
  }
  return (
    <section className={card}>
      <h2 className="font-semibold">{labels.buyerInputInfo}</h2>
      {fields?.length ? (
        <ul className="divide-y divide-border-subtle">
          {fields.map(({ name, field, required }) => (
            <li
              key={name}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm"
            >
              <span className="min-w-0 font-medium wrap-anywhere">
                {typeof field.title === 'string' && field.title ? field.title : name}
              </span>
              <span className="text-xs text-muted-foreground">
                <code>{field.type}</code> ·{' '}
                {required ? labels.fieldRequired : labels.fieldOptional}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {fields ? c.noFields : schema ? c.invalidSchemaPreview : copy.empty}
        </p>
      )}
      {schema && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{copy.inputSchema}</h3>
          {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Allow keyboard scrolling of the stored schema. */}
          <pre
            role="region"
            tabIndex={0}
            aria-label={copy.inputSchema}
            dir="ltr"
            className="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs"
          >
            <code>{JSON.stringify(schema, null, 2)}</code>
          </pre>
          {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
        </div>
      )}
    </section>
  );
}

export default function ManageService() {
  const { language, payload } = useLoaderData<typeof loader>();
  const detail = payload as SellerServiceDetail;
  return <ManageServiceContent key={detail.service.id} language={language} {...detail} />;
}
function ManageServiceContent({
  language,
  service,
  currentService,
  versions,
}: SellerServiceDetail & { language: string }) {
  const copy = serviceCopy(language);
  const labels = sellerWorkspaceCopy(language);
  const c = registrationCopy(uiLanguage(language));
  const latest = versions.find((version) => version.id === service.versionId);
  const displayed = currentService ?? service;
  const displayedVersion = versions.find((version) => version.id === displayed.versionId);
  const location = useLocation();
  const revalidator = useRevalidator();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  const [submittedId, setSubmittedId] = useState('');
  const saved = location.state?.savedVersionId === latest?.id && latest;
  const reviewSent =
    submittedId === latest?.id || (saved && location.state?.outcome === 'review');
  const canSubmit = latest?.reviewStatus === 'DRAFT' && !reviewSent;
  async function submit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(false);
    try {
      await serviceRequest('seller/services/' + service.id + '/submit', {
        body: { versionId: latest.id },
      });
      setSubmittedId(latest.id);
      void revalidator.revalidate();
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }
  const visibility =
    displayedVersion?.settlementPolicy?.visibility ?? displayed.visibility;
  const embedPolicy =
    displayedVersion?.settlementPolicy?.embedPolicy ?? displayed.embedPolicy;
  const trial = displayedVersion?.settlementPolicy?.trialPolicy ?? displayed.trial;
  const embedLabels = {
    OWNER_ONLY: copy.owner,
    ALLOWLIST: copy.allowedUsers,
    PUBLIC: copy.anyone,
    DISABLED: copy.none,
  };
  const visibilityLabels = {
    PUBLIC: copy.public,
    PRIVATE: copy.private,
    UNLISTED: copy.unlisted,
  };
  const thumbnail = parseServiceThumbnail(displayed.thumbnail);
  const wallet = displayedVersion?.sellerAddress || displayed.curationCreatorAddress;
  const provider = readProvider(displayedVersion?.providerBinding, {
    defaultPaths: false,
  });
  const numberFormat = new Intl.NumberFormat(uiLanguage(language));
  return (
    <ServiceShell>
      <Link
        to="/services/seller"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {outletCopy(language).sellerCenter}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold break-words">
            {serviceText(displayed.title, language)}
          </h1>
          <p className="mt-2 text-sm break-words whitespace-pre-line text-muted-foreground">
            {serviceText(displayed.description, language)}
          </p>
        </div>
        <Button
          nativeButton={false}
          appearance="outline"
          render={<Link to={'/services/seller/' + service.id + '/edit'} />}
        >
          {canSubmit ? labels.edit : copy.newVersion}
        </Button>
      </header>
      {error && <ServiceError message={copy.failed} />}
      {(reviewSent || saved) && (
        <p role="status" className="text-sm text-brand-text">
          {reviewSent ? labels.submitted : copy.saved}
        </p>
      )}
      <div className="grid items-start gap-4 t:grid-cols-2">
        <section className={`${card} t:row-span-3`}>
          <h2 className="font-semibold">{c.product}</h2>
          <div className="space-y-2">
            <h3 className="text-sm text-muted-foreground">{labels.thumbnail}</h3>
            {thumbnail ? (
              <ServiceThumbnailImage
                thumbnail={thumbnail}
                className="aspect-video w-full max-w-xs rounded-lg bg-muted object-cover"
              />
            ) : (
              <p className="text-sm">—</p>
            )}
          </div>
          <DetailRows
            rows={[
              [
                labels.price,
                displayed.plans.length ? (
                  <ul className="space-y-1">
                    {displayed.plans.map((plan) => (
                      <li key={plan.id}>
                        {servicePrice(plan)}
                        {plan.networkName && (
                          <span className="text-xs text-muted-foreground">
                            {' '}
                            · {plan.networkName}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null,
              ],
              [copy.visibility, visibilityLabels[visibility]],
              [copy.embed, embedLabels[embedPolicy]],
              [
                c.wallet,
                wallet ? (
                  <PayoutWallet
                    key={wallet}
                    address={wallet}
                    copyLabel={labels.copyWallet}
                  />
                ) : null,
              ],
              [labels.slug, displayed.slug],
              [c.trials, trial?.enabled ? labels.trialEnabled : copy.none],
              [
                copy.trialUser,
                numberFormat.format(trial?.perAccountLifetimeSuccessLimit ?? 0),
              ],
              [
                copy.trialDaily,
                numberFormat.format(trial?.globalServiceDailySuccessLimit ?? 0),
              ],
            ]}
          />
        </section>
        <section className={card}>
          <h2 className="font-semibold">{labels.review}</h2>
          <ul className="divide-y divide-border-subtle">
            {versions.map((version) => (
              <li key={version.id} className="flex justify-between gap-3 py-2 text-sm">
                <strong>
                  {copy.version} {version.version}
                </strong>
                <span className="text-muted-foreground">
                  {labels.statuses[version.reviewStatus] ?? version.reviewStatus}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {latest?.reviewStatus === 'IN_REVIEW' ? labels.reviewHint : copy.sellerNotice}
          </p>
          {canSubmit && (
            <Button size="sm" disabled={submitting} onClick={() => void submit()}>
              {copy.submit}
            </Button>
          )}
        </section>
        <BuyerInputDetails language={language} schema={displayed.inputSchema} />
        <section className={card}>
          <h2 className="font-semibold">{c.api}</h2>
          <DetailRows
            rows={[
              [c.origin, provider.origin ? <code>{provider.origin}</code> : null],
              [c.execute, provider.execute ? <code>{provider.execute}</code> : null],
              [c.status, provider.status ? <code>{provider.status}</code> : null],
              [c.audience, provider.audience ? <code>{provider.audience}</code> : null],
            ]}
          />
        </section>
      </div>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
