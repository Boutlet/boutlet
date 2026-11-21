import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useLocation,
  useRevalidator,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServicePermissions } from '~/components/domain/paid-services/service-permissions';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import {
  servicePrice,
  serviceText,
} from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  type SellerServiceDetail,
  sellerWorkspaceCopy,
} from '~/lib/paid-services/seller-workspace';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'manage');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

export default function ManageService() {
  const { language, payload } = useLoaderData<typeof loader>();
  const { service, versions } = payload as SellerServiceDetail;
  return (
    <ManageServiceContent
      key={service.id}
      language={language}
      service={service}
      versions={versions}
    />
  );
}
function ManageServiceContent({
  language,
  service,
  versions,
}: SellerServiceDetail & { language: string }) {
  const copy = serviceCopy(language);
  const labels = sellerWorkspaceCopy(language);
  const latest = versions.find((version) => version.id === service.versionId);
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
  const visibility = latest?.settlementPolicy?.visibility ?? service.visibility;
  const facts = [
    [labels.price, service.plans[0] ? servicePrice(service.plans[0]) : '—'],
    [
      copy.visibility,
      { PUBLIC: copy.public, PRIVATE: copy.private, UNLISTED: copy.unlisted }[visibility],
    ],
    [labels.slug, service.slug],
  ];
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
            {serviceText(service.title, language)}
          </h1>
          <p className="mt-2 text-sm break-words whitespace-pre-line text-muted-foreground">
            {serviceText(service.description, language)}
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
        <section className="rounded-2xl border border-border-subtle bg-surface p-5">
          <h2 className="font-semibold">{labels.listing}</h2>
          <dl className="mt-3 divide-y divide-border-subtle">
            {facts.map(([label, value]) => (
              <div
                className="flex items-baseline justify-between gap-4 py-3 text-sm"
                key={label}
              >
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right font-medium break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-5">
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
      </div>
      <ServicePermissions serviceId={service.id} />
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
