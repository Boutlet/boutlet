import { ChevronRight } from 'lucide-react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  BuyerEmpty,
  type ServicePage,
  useBuyerPages,
} from '~/components/domain/paid-services/buyer-history';
import {
  privateServiceMeta,
  ServiceError,
  serviceReadingColumnClassName,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { ServiceOrderIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { buyerCopy, orderLabel, orderPrice } from '~/lib/paid-services/buyer';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { OrderDto } from '~/lib/paid-services/types';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'orders');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

function ServiceOrdersList({
  initial,
  language,
}: {
  initial: ServicePage<OrderDto>;
  language: string;
}) {
  const copy = serviceCopy(language);
  const buyer = buyerCopy(language);
  const list = useBuyerPages('service-orders', initial);
  const { timeZone } = useClientDateTime(language);
  const monthFormat = new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'long',
    timeZone,
  });
  const dateFormat = new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    timeZone,
  });
  const byMonth = new Map<string, OrderDto[]>();
  for (const order of list.items) {
    const month = monthFormat.format(new Date(order.createdAt));
    const group = byMonth.get(month);
    if (group) group.push(order);
    else byMonth.set(month, [order]);
  }
  return (
    <ServiceShell title={buyer.orders} columnClassName={serviceReadingColumnClassName}>
      <p className="text-sm text-muted-foreground">{buyer.ordersIntro}</p>
      {[...byMonth].map(([month, orders], index) => (
        <section
          key={month}
          className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
        >
          <header className="flex items-center justify-between gap-4 border-b border-border-subtle px-4 py-3 sm:px-6">
            <h2 className="font-semibold">{month}</h2>
            {(!list.cursor || index < byMonth.size - 1) && (
              <span className="text-xs text-muted-foreground">
                {buyer.ordersCount(orders.length)}
              </span>
            )}
          </header>
          <ul className="divide-y divide-border-subtle">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  to={`/services/orders/${order.id}`}
                  className="hover:bg-surface-hover flex items-center gap-3 px-4 py-4 sm:gap-5 sm:px-6"
                >
                  <time
                    className="hidden w-16 shrink-0 text-sm text-muted-foreground sm:block"
                    dateTime={order.createdAt}
                  >
                    {dateFormat.format(new Date(order.createdAt))}
                  </time>
                  <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text sm:inline-flex">
                    <ServiceOrderIcon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="line-clamp-2">
                      {serviceText(order.serviceTitle ?? {}, language) || copy.service}
                    </strong>
                    <time
                      className="text-xs text-muted-foreground sm:hidden"
                      dateTime={order.createdAt}
                    >
                      {dateFormat.format(new Date(order.createdAt))}
                    </time>
                  </span>
                  <span className="grid shrink-0 justify-items-end gap-1">
                    <strong className="tabular-nums">{orderPrice(order)}</strong>
                    <span className="text-xs text-muted-foreground">
                      {orderLabel(order, language)}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!list.items.length && (
        <BuyerEmpty
          icon={ServiceOrderIcon}
          message={buyer.noOrders}
          linkLabel={buyer.browse}
        />
      )}
      {list.error && <ServiceError message={copy.failed} />}
      {list.cursor && (
        <Button
          appearance="outline"
          disabled={list.loading}
          onClick={() => void list.more()}
        >
          {list.loading ? copy.loading : buyer.more}
        </Button>
      )}
    </ServiceShell>
  );
}
export default function ServiceOrders() {
  const data = useLoaderData<typeof loader>();
  return (
    <ServiceOrdersList
      key={data.viewerId}
      initial={data.payload as ServicePage<OrderDto>}
      language={data.language}
    />
  );
}
export { ServiceWorkspaceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
