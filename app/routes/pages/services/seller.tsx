import { Plus } from 'lucide-react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useSearchParams,
} from 'react-router';
import { cn } from 'tailwind-variants';
import { formatUnits } from 'viem';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  privateServiceMeta,
  serviceContentClassName,
  serviceFullWidthClassName,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { LinkIcon, SellerCenterIcon, WalletIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import { serviceCopy } from '~/lib/paid-services/copy';
import { sellerWorkspaceCopy } from '~/lib/paid-services/seller-workspace';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type { ServiceDto } from '~/lib/paid-services/types';
import {
  outletProductGridClassName,
  OutletSellerServiceCard,
} from '~/routes/pages/outlet/outlet-card';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'seller');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

const statuses = [
  '',
  'APPROVED',
  'IN_REVIEW',
  'DRAFT',
  'REJECTED',
  'PAUSED',
  'RETIRED',
] as const;

export default function SellerServices() {
  const { payload, language } = useLoaderData<typeof loader>();
  const { items, cursor } = payload as { items: ServiceDto[]; cursor: string | null };
  const [query] = useSearchParams();
  const filter = query.get('status') || '';
  const copy = sellerWorkspaceCopy(language);
  const guide = [
    { Icon: WalletIcon, title: copy.wallet, text: copy.walletHint },
    { Icon: LinkIcon, title: copy.api, text: copy.apiHint },
  ];
  const hasCursor = query.has('cursor');
  function pageLink(status: string, next?: string) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (next) params.set('cursor', next);
    return '/services/seller' + (params.size ? '?' + params : '');
  }
  return (
    <ServiceShell fullWidthBody>
      <header
        className={
          serviceContentClassName + ' flex flex-wrap items-center justify-between gap-4'
        }
      >
        <div>
          <h1 className="text-2xl font-bold">{outletCopy(language).sellerCenter}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger type="button" appearance="outline" tone="neutral">
              {copy.prepare}
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{copy.prepare}</DialogTitle>
              </DialogHeader>
              <DialogBody className="divide-y divide-border-subtle">
                {guide.map(({ Icon, title, text }) => (
                  <section key={title} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                    <Icon
                      aria-hidden="true"
                      className="mt-1 size-4 shrink-0 text-muted-foreground"
                    />
                    <div className="space-y-1">
                      <h3 className="font-semibold">{title}</h3>
                      <p className="text-muted-foreground">{text}</p>
                    </div>
                  </section>
                ))}
              </DialogBody>
            </DialogContent>
          </Dialog>
          <Button nativeButton={false} render={<Link to="/services/seller/new" />}>
            <Plus aria-hidden="true" className="size-4" />
            {copy.register}
          </Button>
        </div>
      </header>
      <section
        className={cn(
          serviceFullWidthClassName,
          '@container min-w-0 space-y-4 border-t border-border-subtle pt-6',
        )}
      >
        <h2 className="text-lg font-semibold">{copy.services}</h2>
        <nav
          aria-label={serviceCopy(language).status}
          className="flex [scrollbar-width:thin] gap-2 overflow-x-auto py-1 @min-[600px]:flex-wrap"
        >
          {statuses.map((status) => (
            <Button
              key={status}
              size="sm"
              tone="neutral"
              appearance={filter === status ? 'solid' : 'outline'}
              nativeButton={false}
              className="h-10 shrink-0 rounded-full px-4 shadow-none @min-[600px]:h-8"
              render={
                <Link
                  aria-current={filter === status ? 'page' : undefined}
                  to={pageLink(status)}
                  preventScrollReset
                />
              }
            >
              {status ? copy.statuses[status] : copy.all}
            </Button>
          ))}
        </nav>
        {items.length ? (
          <ul className={outletProductGridClassName}>
            {items.map((service) => {
              const plan = service.plans[0];
              return (
                <li key={service.id} className="min-w-0">
                  <OutletSellerServiceCard
                    id={service.id}
                    href={'/services/seller/' + encodeURIComponent(service.id)}
                    title={serviceText(service.title, language)}
                    description={serviceText(service.description, language)}
                    thumbnailUrl={parseServiceThumbnail(service.thumbnail)?.url ?? null}
                    priceDisplay={
                      plan
                        ? formatUnits(BigInt(plan.priceAtomic), plan.tokenDecimals)
                        : null
                    }
                    tokenSymbol={plan?.tokenSymbol ?? null}
                    statusLabel={copy.statuses[service.status] ?? service.status}
                    language={language}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
            <SellerCenterIcon
              aria-hidden="true"
              className="mb-1 size-7 text-muted-foreground"
            />
            <p className="font-semibold">
              {filter || hasCursor ? copy.noMatches : copy.first}
            </p>
            {!filter && !hasCursor && (
              <p className="text-sm text-muted-foreground">{copy.firstHint}</p>
            )}
          </div>
        )}
        {(cursor || hasCursor) && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
            {hasCursor && (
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
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
