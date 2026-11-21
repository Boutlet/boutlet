import { Archive, ArrowRight, FileText } from 'lucide-react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useRevalidator,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { BuyerBack, BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { ServiceResultDocument } from '~/components/domain/paid-services/service-result';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { buyerCopy } from '~/lib/paid-services/buyer';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ResultDto } from '~/lib/paid-services/types';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'result');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function ServiceResultPage() {
  const data = useLoaderData<typeof loader>();
  const result = data.payload as ResultDto;
  const copy = serviceCopy(data.language);
  const buyer = buyerCopy(data.language);
  const revalidator = useRevalidator();
  return (
    <ServiceShell>
      <BuyerBack to="/services/results" label={buyer.history} />
      <article className="mx-auto max-w-3xl rounded-2xl border border-border-subtle bg-surface p-5 sm:p-8">
        <header className="mb-6 space-y-3 border-b border-border-subtle pb-5">
          <span className="inline-flex items-center gap-2 text-sm font-medium text-brand-text">
            <FileText className="size-4" aria-hidden="true" />
            {result.source === 'TRIAL' ? buyer.trial : copy.results}
          </span>
          <h1 className="text-2xl font-bold">{result.title || copy.results}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>
              {serviceText(result.serviceTitle ?? {}, data.language) || copy.service}
            </span>
            <BuyerTime value={result.createdAt} language={data.language} precise />
          </p>
        </header>
        <ServiceResultDocument
          result={result}
          onRefresh={() => void revalidator.revalidate()}
        />
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Archive className="size-4" aria-hidden="true" />
            {buyer.stored}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              appearance="ghost"
              disabled={revalidator.state !== 'idle'}
              onClick={() => void revalidator.revalidate()}
            >
              {copy.retry}
            </Button>
            {result.source === 'PAID' && result.orderId && (
              <Button
                size="sm"
                appearance="outline"
                nativeButton={false}
                render={<Link to={`/services/orders/${result.orderId}`} />}
              >
                {buyer.relatedOrder}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </footer>
      </article>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
