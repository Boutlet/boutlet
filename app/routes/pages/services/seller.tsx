import { Braces, ChevronRight, Layers, Plus, Wallet } from 'lucide-react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useSearchParams,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import {
  servicePrice,
  serviceText,
} from '~/components/domain/paid-services/service-widget';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';
import { Button } from '~/components/ui/primitives/button';
import { serviceCopy } from '~/lib/paid-services/copy';
import { sellerWorkspaceCopy } from '~/lib/paid-services/seller-workspace';
import type { ServiceDto } from '~/lib/paid-services/types';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'seller');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

export default function SellerServices() {
  const { payload, language } = useLoaderData<typeof loader>();
  const { items, cursor } = payload as { items: ServiceDto[]; cursor: string | null };
  const [query] = useSearchParams();
  const filter = query.get('status') || '';
  const copy = sellerWorkspaceCopy(language);
  const guide = [
    { id: 'wallet', Icon: Wallet, title: copy.wallet, text: copy.walletHint },
    { id: 'api', Icon: Braces, title: copy.api, text: copy.apiHint },
  ];
  function pageLink(status: string, next?: string) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (next) params.set('cursor', next);
    return '/services/seller' + (params.size ? '?' + params : '');
  }
  return (
    <ServiceShell>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{outletCopy(language).sellerCenter}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        </div>
        <Button nativeButton={false} render={<Link to="/services/seller/new" />}>
          <Plus aria-hidden="true" className="size-4" />
          {copy.register}
        </Button>
      </header>
      <div className="grid items-start gap-5 d:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface">
          <div className="space-y-3 p-5">
            <h2 className="text-lg font-semibold">{copy.services}</h2>
            <nav
              aria-label={serviceCopy(language).status}
              className="flex flex-wrap gap-2"
            >
              {[
                '',
                'APPROVED',
                'IN_REVIEW',
                'DRAFT',
                'REJECTED',
                'PAUSED',
                'RETIRED',
              ].map((s) => (
                <Button
                  key={s}
                  size="sm"
                  tone={filter === s ? 'brand' : 'neutral'}
                  appearance={filter === s ? 'soft' : 'ghost'}
                  nativeButton={false}
                  render={
                    <Link
                      aria-current={filter === s ? 'page' : undefined}
                      to={pageLink(s)}
                    />
                  }
                >
                  {s ? copy.statuses[s] : copy.all}
                </Button>
              ))}
            </nav>
          </div>
          {items.length ? (
            <ul className="divide-y divide-border-subtle border-t border-border-subtle">
              {items.map((service) => (
                <li key={service.id}>
                  <Link
                    className="hover:bg-surface-subtle flex min-h-20 items-center gap-3 px-5 py-3"
                    to={'/services/seller/' + service.id}
                  >
                    <Layers
                      aria-hidden="true"
                      className="size-5 shrink-0 text-brand-text"
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">
                        {serviceText(service.title, language)}
                      </strong>
                      {service.plans[0] && (
                        <small className="text-muted-foreground">
                          {serviceCopy(language).perRun} ·{' '}
                          {servicePrice(service.plans[0])}
                        </small>
                      )}
                    </span>
                    <span className="bg-surface-subtle rounded-full px-2.5 py-1 text-xs font-medium">
                      {copy.statuses[service.status] ?? service.status}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="border-t border-border-subtle px-5 py-10 text-center">
              <p className="font-semibold">
                {filter || query.has('cursor') ? copy.noMatches : copy.first}
              </p>
              {!filter && !query.has('cursor') && (
                <p className="mt-2 text-sm text-muted-foreground">{copy.firstHint}</p>
              )}
            </div>
          )}
          {(cursor || query.has('cursor')) && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle p-3">
              {query.has('cursor') && (
                <Button
                  size="sm"
                  nativeButton={false}
                  appearance="ghost"
                  render={<Link to={pageLink(filter)} />}
                >
                  {copy.firstPage}
                </Button>
              )}
              {cursor && (
                <Button
                  size="sm"
                  nativeButton={false}
                  appearance="outline"
                  render={<Link to={pageLink(filter, cursor)} />}
                >
                  {copy.more}
                </Button>
              )}
            </div>
          )}
        </section>
        <aside className="rounded-2xl border border-border-subtle bg-surface p-5">
          <h2 className="mb-2 font-semibold">{copy.prepare}</h2>
          <Accordion multiple>
            {guide.map(({ id, Icon, title, text }) => (
              <AccordionItem key={id} value={id} className="data-open:bg-transparent">
                <AccordionHeader>
                  <AccordionTrigger className="data-panel-open:text-foreground">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                      {title}
                    </span>
                  </AccordionTrigger>
                </AccordionHeader>
                <AccordionPanel>
                  <AccordionContent>{text}</AccordionContent>
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </aside>
      </div>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
